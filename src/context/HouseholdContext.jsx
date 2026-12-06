import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import residentApi from '../services/residentApi';
import { loadFromStorage, saveToStorage } from '../utils/storage';
import { generateTicketId, generateId, generateOtp } from '../utils/formatters';

// Storage key for local-only state (service requests, visitors, gate passes backed by API are always fresh)
const STORAGE_KEY = 'bee_residence_household_store_v2';

const HouseholdContext = createContext(null);

export function HouseholdProvider({ children }) {
  // Backend-backed states (hydrated from API)
  const [serviceRequests, setServiceRequests] = useState([]);
  const [preApprovedPasses, setPreApprovedPasses] = useState([]);
  const [isLoadingBackend, setIsLoadingBackend] = useState(false);

  // Local-only states (no backend endpoint available yet)
  // These persist in localStorage until APIs are built
  const [data, setData] = useState(() => {
    const saved = loadFromStorage(STORAGE_KEY, null);
    return saved || {
      household: null,
      members: [],
      visitors: [],
      vehicles: [],
      notifications: [],
      announcements: [],
      activityLogs: [],
      pets: [],
      amenities: [],
      amenityBookings: []
    };
  });

  const dataRef = useRef(data);

  useEffect(() => {
    dataRef.current = data;
    saveToStorage(STORAGE_KEY, data);
  }, [data]);

  // ── Helper to log local activity ────────────────────────────────────────
  const logActivity = useCallback((actorName, actorRole, action, icon = 'activity') => {
    const newLog = {
      id: generateId('LOG'),
      actorName,
      actorRole,
      action,
      timestamp: new Date().toISOString(),
      icon
    };
    setData((prev) => ({
      ...prev,
      activityLogs: [newLog, ...prev.activityLogs]
    }));
  }, []);

  const addNotification = useCallback((notif) => {
    const newNotif = {
      id: generateId('NOTIF'),
      timestamp: new Date().toISOString(),
      isRead: false,
      ...notif
    };
    setData((prev) => ({
      ...prev,
      notifications: [newNotif, ...prev.notifications]
    }));
  }, []);

  // ── Backend hydration ───────────────────────────────────────────────────
  const refreshBackendData = useCallback(async () => {
    setIsLoadingBackend(true);
    try {
      const hasToken = Boolean(residentApi.getAccessToken());
      const [srRes, gpRes, amenitiesRes, bookingsRes, announcementsRes, notificationsRes, vehiclesRes, petsRes] = await Promise.allSettled([
        hasToken ? residentApi.getServiceRequests() : Promise.resolve(null),
        hasToken ? residentApi.getGatePasses() : Promise.resolve(null),
        residentApi.getAmenities(),
        residentApi.getAmenityBookings(),
        residentApi.getAnnouncements(),
        residentApi.getNotifications(),
        residentApi.getVehicles(),
        residentApi.getPets()
      ]);

      if (srRes.status === 'fulfilled' && srRes.value) {
        const payload = srRes.value;
        const items = Array.isArray(payload?.data?.items)
          ? payload.data.items
          : Array.isArray(payload?.data)
            ? payload.data
            : Array.isArray(payload)
              ? payload
              : [];
        setServiceRequests(items);
      }

      if (gpRes.status === 'fulfilled' && gpRes.value) {
        const payload = gpRes.value;
        const passes = Array.isArray(payload?.data?.items)
          ? payload.data.items
          : Array.isArray(payload?.data)
            ? payload.data
            : Array.isArray(payload)
              ? payload
              : [];
        setPreApprovedPasses(passes);
      }

      const extractArr = (res) => {
        if (res.status !== 'fulfilled' || !res.value) return null;
        const p = res.value;
        if (Array.isArray(p?.data)) return p.data;
        if (Array.isArray(p)) return p;
        return null;
      };

      const am = extractArr(amenitiesRes);
      const bk = extractArr(bookingsRes);
      const an = extractArr(announcementsRes);
      const nt = extractArr(notificationsRes);
      const vh = extractArr(vehiclesRes);
      const pt = extractArr(petsRes);

      if (am || bk || an || nt || vh || pt) {
        setData((prev) => ({
          ...prev,
          ...(am ? { amenities: am } : {}),
          ...(bk ? { amenityBookings: bk } : {}),
          ...(an ? { announcements: an } : {}),
          ...(nt ? { notifications: nt } : {}),
          ...(vh ? { vehicles: vh } : {}),
          ...(pt ? { pets: pt } : {})
        }));
      }
    } catch { /* background refresh, fail silently */ }
    finally {
      setIsLoadingBackend(false);
    }
  }, []);

  useEffect(() => {
    refreshBackendData();
  }, [refreshBackendData]);

  // ── Visitor decisions (local queue until security-decision API exists) ──
  const decideVisitor = useCallback((visitorId, decision, note = '', user) => {
    const prev = dataRef.current;
    const visitor = prev.visitors.find((v) => v.id === visitorId);
    if (!visitor) return { success: false, message: 'Visitor record not found.' };
    if (visitor.status !== 'Pending') {
      return {
        success: false,
        alreadyDecided: true,
        message: `This request was already ${visitor.status.toLowerCase()} by ${visitor.decisionBy || 'another member'}.`
      };
    }

    const now = new Date().toISOString();
    const updatedVisitors = prev.visitors.map((v) =>
      v.id === visitorId
        ? { ...v, status: decision, decisionBy: user?.name || 'Resident', decidedAt: now, decisionNote: note }
        : v
    );
    const updatedNotifs = prev.notifications.map((n) =>
      n.relatedType === 'visitor' && n.relatedId === visitorId ? { ...n, isRead: true } : n
    );
    const logText = decision === 'Leave at Gate'
      ? `Instructed security: Leave parcels at gate for ${visitor.name}`
      : `${decision} visitor entry for ${visitor.name}`;
    const newLog = {
      id: generateId('LOG'),
      actorName: user?.name || 'Resident',
      actorRole: user?.role || 'MEMBER',
      action: logText,
      timestamp: now,
      icon: decision === 'Approved' ? 'user-check' : 'user-x'
    };

    const nextState = { ...prev, visitors: updatedVisitors, notifications: updatedNotifs, activityLogs: [newLog, ...prev.activityLogs] };
    dataRef.current = nextState;
    setData(nextState);

    // Also try the security resident decision API (best-effort)
    if (visitor.accessRequestId) {
      residentApi.decideAccessRequest(visitor.accessRequestId, decision).catch(() => { /* ignore */ });
    }

    return { success: true, message: `Visitor entry ${decision.toLowerCase()} successfully.` };
  }, []);

  // ── Service Requests (backed by API) ────────────────────────────────────
  const addServiceRequest = useCallback(async (requestData, currentUser) => {
    if (!residentApi.getAccessToken()) {
      // Offline fallback: local only
      const localRequest = {
        id: generateTicketId('SR'),
        ...requestData,
        status: 'Pending',
        submittedAt: new Date().toISOString(),
        submittedBy: currentUser?.name || 'Resident',
        isLocalOnly: true
      };
      setServiceRequests((prev) => [localRequest, ...prev]);
      return { success: true, ticket: localRequest };
    }

    try {
      const result = await residentApi.createServiceRequest({
        title: requestData.title || requestData.category,
        description: requestData.description,
        category: requestData.category,
        priority: requestData.priority || 'Normal',
        preferredDate: requestData.preferredDate,
        preferredTimeSlot: requestData.preferredTimeSlot
      });
      await refreshBackendData();
      logActivity(currentUser?.name || 'Resident', 'RESIDENT', `Submitted service request: ${requestData.title || requestData.category}`, 'wrench');
      return { success: true, ticket: result?.data ?? result };
    } catch (err) {
      return { success: false, error: err?.message || 'Failed to submit service request.' };
    }
  }, [refreshBackendData, logActivity]);

  const closeServiceRequest = useCallback(async (id) => {
    try {
      await residentApi.closeServiceRequest(id);
      await refreshBackendData();
      return { success: true };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, [refreshBackendData]);

  // ── Gate passes (backed by API) ─────────────────────────────────────────
  const createPassRequest = useCallback(async (passData) => {
    try {
      const result = await residentApi.createGatePassRequest(passData);
      await refreshBackendData();
      return { success: true, pass: result?.data ?? result };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, [refreshBackendData]);

  const revokePass = useCallback(async (passId) => {
    try {
      await residentApi.revokeGatePass(passId);
      await refreshBackendData();
      return { success: true };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, [refreshBackendData]);

  const approvePassRequest = useCallback(async (id, body = {}) => {
    try {
      await residentApi.approveGatePassRequest(id, body);
      await refreshBackendData();
      return { success: true };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, [refreshBackendData]);

  const rejectPassRequest = useCallback(async (id, body = {}) => {
    try {
      await residentApi.rejectGatePassRequest(id, body);
      await refreshBackendData();
      return { success: true };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, [refreshBackendData]);

  // ── Local-only CRUD helpers ─────────────────────────────────────────────
  const setField = useCallback((field) => (value) => {
    setData((prev) => ({ ...prev, [field]: typeof value === 'function' ? value(prev[field]) : value }));
  }, []);

  // ── Reset ───────────────────────────────────────────────────────────────
  const resetAllData = useCallback(() => {
    const fresh = {
      household: null, members: [], visitors: [], vehicles: [],
      notifications: [], announcements: [], activityLogs: [],
      pets: [], amenities: [], amenityBookings: []
    };
    setServiceRequests([]);
    setPreApprovedPasses([]);
    dataRef.current = fresh;
    setData(fresh);
    saveToStorage(STORAGE_KEY, fresh);
  }, []);

  const contextValue = {
    // Backend-backed
    serviceRequests,
    setServiceRequests,
    preApprovedPasses,
    setPreApprovedPasses,
    isLoadingBackend,
    refreshBackendData,
    addServiceRequest,
    closeServiceRequest,
    createPassRequest,
    revokePass,
    approvePassRequest,
    rejectPassRequest,

    // Local-only (no backend yet)
    household: data.household,
    setHousehold: setField('household'),
    members: data.members,
    setMembers: setField('members'),
    visitors: data.visitors,
    setVisitors: setField('visitors'),
    decideVisitor,
    vehicles: data.vehicles,
    setVehicles: setField('vehicles'),
    notifications: data.notifications,
    setNotifications: setField('notifications'),
    announcements: data.announcements,
    setAnnouncements: setField('announcements'),
    activityLogs: data.activityLogs,
    logActivity,
    addNotification,
    pets: data.pets,
    setPets: setField('pets'),
    amenities: data.amenities,
    setAmenities: setField('amenities'),
    amenityBookings: data.amenityBookings,
    setAmenityBookings: setField('amenityBookings'),

    // Helpers
    resetAllData,
    generateTicketId,
    generateId,
    generateOtp
  };

  return (
    <HouseholdContext.Provider value={contextValue}>
      {children}
    </HouseholdContext.Provider>
  );
}

export function useHousehold() {
  const context = useContext(HouseholdContext);
  if (!context) throw new Error('useHousehold must be used within HouseholdProvider');
  return context;
}

export default HouseholdContext;
