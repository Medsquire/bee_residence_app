/**
 * Resident Portal API Client
 * Integrates with REST APIs (`rest_apis`) and Property/Upload Web APIs (`web_apis`).
 */

const REST_API_BASE = (
  import.meta.env.rest_apis ||
  import.meta.env.VITE_REST_APIS ||
  import.meta.env.VITE_API_URL ||
  ''
).replace(/\/+$/, '');

const WEB_API_BASE = (
  import.meta.env.web_apis ||
  import.meta.env.VITE_WEB_APIS ||
  ''
).replace(/\/+$/, '');

export const ACCESS_TOKEN_KEY = 'bee_residence_access_token';
export const REFRESH_TOKEN_KEY = 'bee_residence_refresh_token';
const RESIDENCE_CLIENT_ID = 'residence-api-client';

let inFlightRefresh = null;

export function getAccessToken() {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function getRefreshToken() {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setTokens({ accessToken, refreshToken } = {}) {
  try {
    if (accessToken) {
      localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    }
    if (refreshToken) {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  } catch (err) {
    console.error('Failed to persist auth tokens:', err);
  }
}

export function clearTokens() {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch (err) {
    console.error('Failed to clear auth tokens:', err);
  }
}

export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return '';
  if (/^(https?:)?\/\//i.test(url) || url.startsWith('blob:')) {
    return url;
  }
  if (url.startsWith('/') && WEB_API_BASE) {
    return `${WEB_API_BASE}${url}`;
  }
  return url;
}

function buildError(message, status = 0, data = null) {
  const err = new Error(message || 'Request failed');
  err.status = status;
  err.data = data;
  return err;
}

function extractErrorMessage(payload, fallback) {
  if (!payload) return fallback;
  if (typeof payload === 'string') return payload;
  if (payload.error?.message) return payload.error.message;
  if (typeof payload.error === 'string') return payload.error;
  if (payload.message) return payload.message;
  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    return payload.errors.map((item) => item?.message || String(item)).join(', ');
  }
  return fallback;
}

async function parseJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

function emitAuthExpired() {
  clearTokens();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('bee:auth-expired'));
  }
}

/**
 * Refresh the JWT access token using the stored refresh token.
 * Deduplicates concurrent refresh attempts across simultaneous 401 responses.
 */
export async function refreshAccessToken() {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    emitAuthExpired();
    throw buildError('Session expired. Please sign in again.', 401);
  }

  if (!REST_API_BASE) {
    throw buildError('REST API base URL is not configured.', 0);
  }

  inFlightRefresh = (async () => {
    try {
      const response = await fetch(`${REST_API_BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ refreshToken })
      });

      const payload = await parseJsonSafe(response);
      if (!response.ok || payload?.success === false) {
        throw buildError(
          extractErrorMessage(payload, 'Session expired. Please sign in again.'),
          response.status,
          payload
        );
      }

      const data = payload?.data ?? payload ?? {};
      const newAccessToken = data.accessToken || data.token;
      const newRefreshToken = data.refreshToken;

      if (!newAccessToken) {
        throw buildError('Refresh response did not include an access token.', 401, payload);
      }

      setTokens({
        accessToken: newAccessToken,
        ...(newRefreshToken ? { refreshToken: newRefreshToken } : {})
      });

      return newAccessToken;
    } catch (err) {
      emitAuthExpired();
      throw err;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

const inFlightGetRequests = new Map();
let activeApiRequests = 0;

function emitApiActivity() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('bee:api-activity', {
      detail: { activeCount: activeApiRequests }
    })
  );
}

function trackApiActivity(promise) {
  activeApiRequests += 1;
  emitApiActivity();
  return promise.finally(() => {
    activeApiRequests = Math.max(0, activeApiRequests - 1);
    emitApiActivity();
  });
}

function deriveCreatedMessage(url, payload) {
  const rawMsg =
    payload?.message ||
    payload?.data?.message ||
    payload?.data?.title ||
    '';
  if (rawMsg && typeof rawMsg === 'string' && rawMsg.trim() && rawMsg.trim().toLowerCase() !== 'success') {
    return rawMsg.trim();
  }
  const cleanPath = String(url || '').split('?')[0].toLowerCase();
  if (cleanPath.includes('/gate-pass')) return 'Gate pass created successfully.';
  if (cleanPath.includes('/access-requests')) return 'Access request created successfully.';
  if (cleanPath.includes('/service-requests') || cleanPath.includes('/maintenance')) return 'Service request created successfully.';
  if (cleanPath.includes('/bookings')) return 'Booking created successfully.';
  if (cleanPath.includes('/members')) return 'Member added successfully.';
  if (cleanPath.includes('/vehicles')) return 'Vehicle added successfully.';
  if (cleanPath.includes('/pets')) return 'Pet added successfully.';
  return 'Created successfully (201).';
}

function notifyCreated201(response, payload, url) {
  if (typeof window === 'undefined') return;
  if (response?.status !== 201 && Number(payload?.statusCode) !== 201) return;
  const message = deriveCreatedMessage(url, payload);
  window.dispatchEvent(
    new CustomEvent('bee:created-201', {
      detail: { message, status: response?.status || 201, url }
    })
  );
}

async function restRequest(path, options = {}) {
  if (!REST_API_BASE) {
    throw buildError('REST API base URL is not configured.', 0);
  }

  const {
    method = 'GET',
    body,
    headers = {},
    auth = true,
    skipRefresh = false,
    _retried = false
  } = options;
  const upperMethod = String(method || 'GET').toUpperCase();

  const requestHeaders = {
    ...headers
  };

  let requestBody = body;
  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    if (!requestHeaders['Content-Type']) {
      requestHeaders['Content-Type'] = 'application/json';
    }
    requestBody = typeof body === 'string' ? body : JSON.stringify(body);
  }

  let token = '';
  if (auth) {
    token = getAccessToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const url = `${REST_API_BASE}${path}`;
  const dedupeKey = upperMethod === 'GET' && !_retried ? `REST:${url}:${token || 'anon'}` : '';
  if (dedupeKey && inFlightGetRequests.has(dedupeKey)) {
    return inFlightGetRequests.get(dedupeKey);
  }

  const exec = (async () => {
    const response = await fetch(url, {
      method: upperMethod,
      headers: requestHeaders,
      ...(requestBody !== undefined ? { body: requestBody } : {})
    });

    if (response.status === 401) {
      if (auth && !skipRefresh && !_retried && getRefreshToken()) {
        await refreshAccessToken();
        return restRequest(path, { ...options, _retried: true });
      }
      if (auth && !skipRefresh) {
        emitAuthExpired();
      }
    }

    const payload = await parseJsonSafe(response);

    if (!response.ok || payload?.success === false) {
      throw buildError(
        extractErrorMessage(payload, `Request failed with status ${response.status}`),
        response.status,
        payload
      );
    }

    notifyCreated201(response, payload, url);
    return payload;
  })();

  const trackedExec = _retried ? exec : trackApiActivity(exec);

  if (dedupeKey) {
    inFlightGetRequests.set(dedupeKey, trackedExec);
    trackedExec.finally(() => inFlightGetRequests.delete(dedupeKey));
  }

  return trackedExec;
}

async function webRequest(path, options = {}) {
  if (!WEB_API_BASE) {
    throw buildError('Web API base URL is not configured.', 0);
  }

  const { method = 'GET', body, headers = {}, auth = true } = options;
  const upperMethod = String(method || 'GET').toUpperCase();
  const requestHeaders = { ...headers };

  let token = '';
  if (auth) {
    token = getAccessToken();
    if (token && !requestHeaders.Authorization) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let requestBody = body;
  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    if (!requestHeaders['Content-Type']) {
      requestHeaders['Content-Type'] = 'application/json';
    }
    requestBody = typeof body === 'string' ? body : JSON.stringify(body);
  }

  const url = `${WEB_API_BASE}${path}`;
  const dedupeKey = upperMethod === 'GET' ? `WEB:${url}:${token || 'anon'}` : '';
  if (dedupeKey && inFlightGetRequests.has(dedupeKey)) {
    return inFlightGetRequests.get(dedupeKey);
  }

  const exec = (async () => {
    const response = await fetch(url, {
      method: upperMethod,
      headers: requestHeaders,
      ...(requestBody !== undefined ? { body: requestBody } : {})
    });

    const payload = await parseJsonSafe(response);

    if (!response.ok || payload?.success === false) {
      throw buildError(
        extractErrorMessage(payload, `Web API request failed with status ${response.status}`),
        response.status,
        payload
      );
    }

    notifyCreated201(response, payload, url);
    return payload;
  })();

  const trackedExec = trackApiActivity(exec);

  if (dedupeKey) {
    inFlightGetRequests.set(dedupeKey, trackedExec);
    trackedExec.finally(() => inFlightGetRequests.delete(dedupeKey));
  }

  return trackedExec;
}

function generateIdempotencyKey(prefix = 'idemp') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export const residentApi = {
  REST_API_BASE,
  WEB_API_BASE,
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
  resolveMediaUrl,

  // -------------------------------------------------------------
  // Authentication (SQL Web API /api/Auth/*)
  // -------------------------------------------------------------
  async login(email, password) {
    const payload = await webRequest('/api/Auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false
    });

    const data = payload?.data ?? payload ?? {};
    const accessToken = data.accessToken || data.token || data.user?.token;
    const refreshToken = data.refreshToken;

    if (!accessToken) {
      throw buildError('Login succeeded without an access token.', 500, payload);
    }

    setTokens({ accessToken, refreshToken });
    return data;
  },

  async otpLogin(phone, otp) {
    const payload = await webRequest('/api/Auth/otp-login', {
      method: 'POST',
      body: { phone, otp },
      auth: false
    });

    const data = payload?.data ?? payload ?? {};
    const accessToken = data.accessToken || data.token || data.user?.token;
    const refreshToken = data.refreshToken;

    if (!accessToken) {
      throw buildError('OTP login succeeded without an access token.', 500, payload);
    }

    setTokens({ accessToken, refreshToken });
    return data;
  },

  async getMe() {
    const payload = await webRequest('/api/Auth/me', {
      method: 'GET'
    });
    return payload?.data ?? payload;
  },

  async logout() {
    try {
      if (getAccessToken()) {
        await restRequest('/api/v1/auth/logout', {
          method: 'POST',
          skipRefresh: true
        });
      }
    } catch {
      // Clear local session even if server logout fails or token already expired
    } finally {
      clearTokens();
    }
  },

  // -------------------------------------------------------------
  // Gate Passes & Visitor Requests (/api/v1/gate-passes & /security)
  // -------------------------------------------------------------
  async getDashboardSummary(limit = 5) {
    return restRequest(`/api/v1/gate-passes/dashboard-summary?limit=${encodeURIComponent(limit)}`, {
      method: 'GET'
    });
  },

  async getRecentSecurityAccessRequests({ limit = 5, propertyId = '', flatNumber = '' } = {}) {
    const params = new URLSearchParams({
      page: '1',
      limit: String(limit)
    });
    if (propertyId) params.set('propertyId', String(propertyId));
    if (flatNumber) params.set('flatNumber', String(flatNumber));
    return restRequest(`/api/v1/security/access-requests?${params.toString()}`, {
      method: 'GET'
    });
  },

  async getGatePasses(limit = 100) {
    return restRequest(`/api/v1/gate-passes?limit=${encodeURIComponent(limit)}`, {
      method: 'GET'
    });
  },

  async getGatePassById(id) {
    return restRequest(`/api/v1/gate-passes/${encodeURIComponent(id)}`, {
      method: 'GET'
    });
  },

  async getGatePassRequests(limit = 100) {
    return restRequest(`/api/v1/gate-passes/requests?limit=${encodeURIComponent(limit)}`, {
      method: 'GET'
    });
  },

  async createGatePassRequest(body) {
    return restRequest('/api/v1/gate-passes/requests', {
      method: 'POST',
      body
    });
  },

  async revokeGatePass(id) {
    return restRequest(`/api/v1/gate-passes/${encodeURIComponent(id)}/revoke`, {
      method: 'POST',
      body: {}
    });
  },

  async approveGatePassRequest(id, body = {}) {
    return restRequest(`/api/v1/gate-passes/requests/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body
    });
  },

  async rejectGatePassRequest(id, body = {}) {
    return restRequest(`/api/v1/gate-passes/requests/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body
    });
  },

  async decideAccessRequest(id, decision) {
    return restRequest(`/api/v1/security/resident/access-requests/${encodeURIComponent(id)}/decision`, {
      method: 'POST',
      body: { decision }
    });
  },

  async getAccessRequestById(id) {
    return restRequest(`/api/v1/security/access-requests/${encodeURIComponent(id)}`, {
      method: 'GET'
    });
  },

  // -------------------------------------------------------------
  // Service Requests (/api/v1/service-requests & /integrations)
  // -------------------------------------------------------------
  async getServiceRequests(page = 1, limit = 10, filters = {}) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit)
    });
    if (filters?.status && filters.status !== 'all') {
      params.set('uiStatus', String(filters.status));
    }
    if (filters?.category && filters.category !== 'All Categories') {
      params.set('category', String(filters.category));
    }
    if (filters?.search && String(filters.search).trim()) {
      params.set('search', String(filters.search).trim());
    }
    return restRequest(`/api/v1/service-requests?${params.toString()}`, { method: 'GET' });
  },

  async getServiceRequestById(id) {
    return restRequest(`/api/v1/service-requests/${encodeURIComponent(id)}`, {
      method: 'GET'
    });
  },

  async createServiceRequest(body, idempotencyKey) {
    return restRequest('/api/v1/integrations/residence/service-requests', {
      method: 'POST',
      headers: {
        'x-client-id': RESIDENCE_CLIENT_ID,
        'Idempotency-Key': idempotencyKey || generateIdempotencyKey('sr')
      },
      body
    });
  },

  async closeServiceRequest(id, body = {}) {
    return restRequest(`/api/v1/service-requests/${encodeURIComponent(id)}/close`, {
      method: 'POST',
      body
    });
  },

  async reopenServiceRequest(id, body = {}) {
    return restRequest(`/api/v1/service-requests/${encodeURIComponent(id)}/reopen`, {
      method: 'POST',
      body
    });
  },

  async getMaintenanceRequests(params = {}) {
    const query = new URLSearchParams({ page: '1', pageSize: '100', ...params }).toString();
    return webRequest(`/api/Maintenance?${query}`, { method: 'GET', auth: false });
  },

  async updateMaintenanceStatus(id, status) {
    return webRequest(`/api/Maintenance/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { status }
    });
  },

  // -------------------------------------------------------------
  // Property Info & Media Upload (web_apis)
  // -------------------------------------------------------------
  async getProperties(params = {}) {
    const query = new URLSearchParams(params).toString();
    const path = query ? `/api/Property?${query}` : '/api/Property';
    return webRequest(path, { method: 'GET' });
  },

  async getPropertyById(id) {
    return webRequest(`/api/Property/${encodeURIComponent(id)}`, {
      method: 'GET'
    });
  },

  async getPropertyBlocks(propertyId) {
    return webRequest(`/api/Property/${encodeURIComponent(propertyId)}/blocks`, {
      method: 'GET'
    });
  },

  async getServiceCategories(status = 'Active') {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    return webRequest(`/api/Settings/categories${q}`, { method: 'GET', auth: false });
  },

  async getIssueCategories(status = 'Active') {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    return webRequest(`/api/Settings/issue-categories${q}`, { method: 'GET', auth: false });
  },

  async getAmenities(communityId, propertyId) {
    const params = new URLSearchParams();
    if (communityId) params.set('communityId', communityId);
    if (propertyId) params.set('propertyId', propertyId);
    const q = params.toString() ? `?${params.toString()}` : '';
    return webRequest(`/api/Community/amenities${q}`, { method: 'GET' });
  },

  async getAmenityBookings(propertyId) {
    const q = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : '';
    return webRequest(`/api/Community/bookings${q}`, { method: 'GET' });
  },

  async createAmenityBooking(body) {
    return webRequest('/api/Community/bookings', { method: 'POST', body });
  },

  async updateAmenityBooking(id, body) {
    return webRequest(`/api/Community/bookings/${encodeURIComponent(id)}`, { method: 'PATCH', body });
  },

  async createResident(propertyId, body) {
    const path = propertyId
      ? `/api/Property/${encodeURIComponent(propertyId)}/residents`
      : '/api/Property/residents';
    return webRequest(path, { method: 'POST', body });
  },

  async deleteResident(residentId) {
    return webRequest(`/api/Property/residents/${encodeURIComponent(residentId)}`, { method: 'DELETE' });
  },

  async getFlatTenancies(propertyId, flatId, status) {
    const params = new URLSearchParams();
    if (flatId) params.set('flatId', flatId);
    if (status) params.set('status', status);
    const q = params.toString() ? `?${params.toString()}` : '';
    const path = propertyId
      ? `/api/Property/${encodeURIComponent(propertyId)}/tenancies${q}`
      : `/api/Property/tenancies${q}`;
    return webRequest(path, { method: 'GET' });
  },

  async requestFlatTenancy(propertyId, body) {
    const path = propertyId
      ? `/api/Property/${encodeURIComponent(propertyId)}/tenancies`
      : '/api/Property/tenancies';
    return webRequest(path, { method: 'POST', body });
  },

  async getAnnouncements(propertyId) {
    const q = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : '';
    return webRequest(`/api/Community/announcements${q}`, { method: 'GET' });
  },

  async getNotifications(propertyId) {
    const q = propertyId ? `&propertyId=${encodeURIComponent(propertyId)}` : '';
    return webRequest(`/api/Auth/notifications?targetPortal=Resident${q}`, { method: 'GET' });
  },

  async markNotificationRead(id) {
    return webRequest(`/api/Auth/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
  },

  async getResidents(propertyId, flatId) {
    const q = flatId ? `?flatId=${encodeURIComponent(flatId)}` : '';
    const path = propertyId
      ? `/api/Property/${encodeURIComponent(propertyId)}/residents${q}`
      : `/api/Property/residents${q}`;
    return webRequest(path, { method: 'GET' });
  },

  async getVehicles(propertyId, flatNumber) {
    const params = new URLSearchParams();
    if (flatNumber) params.set('flatNumber', flatNumber);
    const q = params.toString() ? `?${params.toString()}` : '';
    const path = propertyId
      ? `/api/Property/${encodeURIComponent(propertyId)}/vehicles${q}`
      : `/api/Property/vehicles${q}`;
    return webRequest(path, { method: 'GET' });
  },

  async createVehicle(propertyId, body) {
    const path = propertyId
      ? `/api/Property/${encodeURIComponent(propertyId)}/vehicles`
      : '/api/Property/vehicles';
    return webRequest(path, { method: 'POST', body });
  },

  async deleteVehicle(vehicleId) {
    return webRequest(`/api/Property/vehicles/${encodeURIComponent(vehicleId)}`, { method: 'DELETE' });
  },

  async getPets(propertyId, flatNumber) {
    const params = new URLSearchParams();
    if (flatNumber) params.set('flatNumber', flatNumber);
    const q = params.toString() ? `?${params.toString()}` : '';
    const path = propertyId
      ? `/api/Property/${encodeURIComponent(propertyId)}/pets${q}`
      : `/api/Property/pets${q}`;
    return webRequest(path, { method: 'GET' });
  },

  async createPet(propertyId, body) {
    const path = propertyId
      ? `/api/Property/${encodeURIComponent(propertyId)}/pets`
      : '/api/Property/pets';
    return webRequest(path, { method: 'POST', body });
  },

  async deletePet(petId) {
    return webRequest(`/api/Property/pets/${encodeURIComponent(petId)}`, { method: 'DELETE' });
  },

  async uploadMedia(file) {
    const formData = new FormData();
    formData.append('file', file);
    const payload = await webRequest('/api/Upload', {
      method: 'POST',
      body: formData
    });
    const data = payload?.data ?? payload ?? {};
    return {
      ...data,
      rawUrl: data.url || '',
      url: resolveMediaUrl(data.url || '')
    };
  }
};

export default residentApi;
