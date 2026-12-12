import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import residentApi from '../services/residentApi';
import { removeFromStorage } from '../utils/storage';

const LEGACY_AUTH_STORAGE_KEY = 'bee_residence_auth_user';
const LEGACY_REMEMBER_KEY = 'bee_residence_remember_me';

const AuthContext = createContext(null);

function normalizeUser(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.id || raw.userId || raw._id || '';
  const role = raw.role || 'RESIDENT';
  const isHead =
    raw.isHead === true ||
    role === 'HEAD' ||
    role === 'RESIDENT' ||
    role === 'RESIDENT_HEAD';

  const householdId = raw.householdId || '';
  const flatId = raw.flatId || (String(householdId).startsWith('flat-') ? String(householdId).slice(5) : '');

  return {
    ...raw,
    id,
    userId: raw.userId || id,
    name: raw.name || raw.fullName || raw.email || 'Resident',
    email: raw.email || '',
    phone: raw.phone || raw.contactNumber || '',
    role,
    isHead,
    propertyId: raw.propertyId || '',
    householdId,
    flatId,
    occupantType: raw.occupantType || 'OWNER',
    isTemporaryOwner: Boolean(raw.isTemporaryOwner),
    isOwnerPrivacyRestricted: Boolean(raw.isOwnerPrivacyRestricted),
    activeTenancyId: raw.activeTenancyId || null,
    activeTenantName: raw.activeTenantName || '',
    activeTenantPhone: raw.activeTenantPhone || '',
    canManageTenant: raw.canManageTenant !== undefined ? Boolean(raw.canManageTenant) : !Boolean(raw.isTemporaryOwner),
    avatar: raw.avatar || raw.avatarUrl || ''
  };
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(residentApi.getAccessToken() || residentApi.getRefreshToken()));

  // Validate stored token on mount via GET /api/v1/auth/me
  useEffect(() => {
    removeFromStorage(LEGACY_AUTH_STORAGE_KEY);
    removeFromStorage(LEGACY_REMEMBER_KEY);

    let active = true;
    const hasToken = Boolean(residentApi.getAccessToken() || residentApi.getRefreshToken());

    if (!hasToken) {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    (async () => {
      try {
        const profile = await residentApi.getMe();
        if (active) {
          setCurrentUser(normalizeUser(profile));
        }
      } catch {
        residentApi.clearTokens();
        if (active) {
          setCurrentUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Listen for token refresh failure / expiration events from residentApi
  useEffect(() => {
    const handleAuthExpired = () => {
      setCurrentUser(null);
      setLoading(false);
    };

    window.addEventListener('bee:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('bee:auth-expired', handleAuthExpired);
  }, []);

  const login = useCallback(async (email, password) => {
    try {
      const data = await residentApi.login(email, password);
      let userProfile = data?.user;

      if (!userProfile) {
        userProfile = await residentApi.getMe();
      }

      const normalized = normalizeUser(userProfile);
      setCurrentUser(normalized);
      return { success: true, user: normalized };
    } catch (err) {
      return {
        success: false,
        error: err?.message || 'Unable to sign in. Please check your credentials.'
      };
    }
  }, []);

  const loginWithOtp = useCallback(async (phone, otpCode) => {
    if (String(otpCode || '').trim() !== '123456') {
      return { success: false, error: 'Invalid OTP. Please enter default OTP 123456.' };
    }

    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      return { success: false, error: 'Please enter a valid 10-digit mobile number.' };
    }

    try {
      const data = await residentApi.otpLogin(cleanPhone, String(otpCode).trim());
      const apiUser = data?.user || null;

      if (!apiUser) {
        return { success: false, error: 'Phone number not registered in SQL directory.' };
      }

      const normalized = normalizeUser({
        ...apiUser,
        id: apiUser.id || apiUser.userId || `RES-${cleanPhone}`,
        userId: apiUser.userId || apiUser.id || `RES-${cleanPhone}`,
        name: apiUser.name || `Resident (${cleanPhone})`,
        email: apiUser.email || '',
        phone: apiUser.phone || `+91 ${cleanPhone}`,
        flatNumber: apiUser.flatNumber || '',
        propertyId: apiUser.propertyId || '1',
        propertyName: apiUser.apartmentName || 'Bee Property',
        role: apiUser.role || 'RESIDENT',
        isHead: true
      });
      setCurrentUser(normalized);
      return { success: true, user: normalized };
    } catch (err) {
      return {
        success: false,
        error: err?.message || 'Unable to verify OTP. Please try again.'
      };
    }
  }, []);

  const logout = useCallback(async () => {
    await residentApi.logout();
    setCurrentUser(null);
  }, []);

  const syncProfile = useCallback((freshRaw) => {
    if (!freshRaw) return;
    setCurrentUser((prev) => {
      const next = normalizeUser({ ...prev, ...freshRaw });
      if (
        prev &&
        prev.isOwnerPrivacyRestricted === next.isOwnerPrivacyRestricted &&
        prev.isTemporaryOwner === next.isTemporaryOwner &&
        prev.activeTenancyId === next.activeTenancyId &&
        prev.occupantType === next.occupantType &&
        prev.canManageTenant === next.canManageTenant
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const updateProfile = useCallback((updates) => {
    setCurrentUser((prev) => (prev ? normalizeUser({ ...prev, ...updates }) : prev));
  }, []);

  const isHead = currentUser?.isHead === true || currentUser?.role === 'HEAD' || currentUser?.role === 'RESIDENT';

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAuthenticated: !!currentUser,
        loading,
        isHead,
        login,
        loginWithOtp,
        logout,
        syncProfile,
        updateProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
