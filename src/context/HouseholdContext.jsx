import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import residentApi from '../services/residentApi';
import { useAuth } from './AuthContext';
import { loadFromStorage, saveToStorage } from '../utils/storage';
import { generateTicketId, generateId, generateOtp } from '../utils/formatters';

// Storage key for local-only state (service requests, visitors, gate passes backed by API are always fresh)
const STORAGE_KEY = 'bee_residence_household_store_v2';

const HouseholdContext = createContext(null);

export function HouseholdProvider({ children }) {
  const { currentUser } = useAuth();
  // Backend-backed states (hydrated from API)
  const [serviceRequests, setServiceRequests] = useState([]);
  const [preApprovedPasses, setPreApprovedPasses] = useState([]);
  const [isLoadingBackend, setIsLoadingBackend] = useState(false);

  // Local-only states (no backend endpoint available yet)
  // These persist in localStorage until APIs are built
  const [data, setData] = useState(() => {
    const saved = loadFromStorage(STORAGE_KEY, null);
    const base = saved || {
      household: { apartmentName: 'Bee Property', tower: 'Tower A', flatNumber: 'A-101' },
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
    if (!base.household) {
      base.household = { apartmentName: 'Bee Property', tower: 'Tower A', flatNumber: 'A-101' };
    }
    return base;
  });

  useEffect(() => {
    if (currentUser) {
      setData((prev) => ({
        ...prev,
        household: {
          apartmentName: currentUser.propertyName || currentUser.apartmentName || prev.household?.apartmentName || 'Bee Property',
          tower: currentUser.tower || currentUser.blockName || prev.household?.tower || 'Tower A',
          flatNumber: currentUser.flatNumber || prev.household?.flatNumber || 'A-101',
          householdId: currentUser.householdId || prev.household?.householdId || ''
        }
      }));
    }
  }, [currentUser]);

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
        const rawItems = Array.isArray(payload?.data?.items)
          ? payload.data.items
          : Array.isArray(payload?.data)
            ? payload.data
            : Array.isArray(payload)
              ? payload
              : [];
        const statusMap = {
          PENDING: 'Submitted',
          PENDING_APPROVAL: 'Submitted',
          APPROVED: 'Assigned',
          ASSIGNED: 'Assigned',
          IN_PROGRESS: 'In Progress',
          ON_HOLD: 'On Hold',
          RESOLVED: 'Completed',
          CLOSED: 'Closed',
          CANCELLED: 'Cancelled',
          REJECTED: 'Cancelled'
        };
        const normalizedItems = rawItems.map((sr) => {
          const scope = sr.property?.complaintScope || sr.complaintScope || 'INDIVIDUAL_UNIT';
          const isCommon = String(scope).toLowerCase().includes('common');
          const rawStatus = sr.status || 'PENDING';
          const mappedStatus = isCommon && rawStatus !== 'CLOSED'
            ? 'Submitted'
            : (statusMap[rawStatus] || rawStatus);
          return {
            ...sr,
            id: sr.publicId || sr.id || sr._id,
            category: sr.classification?.category || sr.category || 'Other Maintenance',
            complaintScope: isCommon ? 'Common Area' : 'INDIVIDUAL_UNIT',
            placeName: sr.property?.placeName || sr.placeName || '',
            urgency: sr.priority === 'URGENT' ? 'Urgent' : sr.priority === 'HIGH' ? 'High' : (sr.urgency || 'Normal'),
            preferredDate: sr.preferredSchedule?.date || sr.preferredDate || '',
            preferredTimeSlot: sr.preferredSchedule?.timeSlot || sr.preferredTimeSlot || '',
            status: mappedStatus,
            thankYouMessage: sr.thankYouMessage || (isCommon && mappedStatus === 'Closed' ? 'Thank you! Your common area request has been completed.' : '')
          };
        });
        setServiceRequests(normalizedItems);

        // Ensure Resident gets a clean "Thank you" notification for closed Common Area requests
        const closedCommonNotifs = normalizedItems
          .filter((item) => item.complaintScope === 'Common Area' && item.status === 'Closed')
          .map((item) => ({
            id: `thankyou-${item.id}`,
            title: 'Thank You! Common Area Request Completed',
            message: item.thankYouMessage || `Thank you! Your common area request (${item.id}: ${item.title}) has been completed.`,
            category: 'Services',
            timestamp: item.updatedAt || new Date().toISOString(),
            isRead: false,
            relatedId: item.id,
            relatedType: 'service_thank_you'
          }));
        if (closedCommonNotifs.length > 0) {
          setData((prev) => {
            const existingIds = new Set((prev.notifications || []).map((n) => n.id));
            const additions = closedCommonNotifs.filter((n) => !existingIds.has(n.id));
            return additions.length > 0
              ? { ...prev, notifications: [...additions, ...(prev.notifications || [])] }
              : prev;
          });
        }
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

      const normalizedVehicles = vh ? vh.map((v) => ({
        ...v,
        type: v.vehicleType || v.type || 'Car',
        registrationNumber: v.vehicleNumber || v.registrationNumber || '',
        makeModel: v.makeModel || '',
        color: v.color || '',
        ownerName: v.ownerName || 'Resident',
        parkingSlot: v.parkingSlot || ''
      })) : null;

      const normalizedPets = pt ? pt.map((p) => ({
        ...p,
        name: p.petName || p.name || '',
        species: p.species || 'Dog',
        breed: p.breed || '',
        age: String(p.ageYears ?? p.age ?? ''),
        vaccinated: (p.vaccinationStatus || '').toLowerCase().includes('up') || Boolean(p.vaccinated)
      })) : null;

      const normalizedBookings = bk ? bk.map((b) => ({
        ...b,
        bookingRef: b.bookingRef || `BKG-${b.id}`,
        date: b.bookingDate || b.date || '',
        slot: b.timeSlot || b.slot || '',
        status: b.status === 'Approved' ? 'Confirmed' : (b.status || 'Pending')
      })) : null;

      const normalizedNotifications = nt ? nt.map((n) => ({
        ...n,
        category: n.notificationType === 'maintenance' ? 'Services'
          : n.notificationType === 'visitor' ? 'Visitors'
          : 'Community'
      })) : null;

      if (am || normalizedBookings || an || normalizedNotifications || normalizedVehicles || normalizedPets) {
        setData((prev) => ({
          ...prev,
          ...(am ? { amenities: am } : {}),
          ...(normalizedBookings ? { amenityBookings: normalizedBookings } : {}),
          ...(an ? { announcements: an } : {}),
          ...(normalizedNotifications ? { notifications: normalizedNotifications } : {}),
          ...(normalizedVehicles ? { vehicles: normalizedVehicles } : {}),
          ...(normalizedPets ? { pets: normalizedPets } : {})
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
      const isCommonArea = requestData.complaintScope === 'Common Area';
      const userObj = currentUser || JSON.parse(localStorage.getItem('user') || 'null') || {};
      const result = await residentApi.createServiceRequest({
        sourceRequestId: `RES-SR-${Date.now()}`,
        householdId: userObj.householdId || 'HH-DEFAULT',
        requesterId: userObj.userId || userObj.id || 'RES-USER',
        requesterName: userObj.name || 'Resident',
        location: {
          propertyId: userObj.propertyId || 'PROP-RESIDENCE-01',
          apartmentName: userObj.apartmentName || 'Bee Hive Residency',
          flatNumber: userObj.flatNumber || 'A-101',
          placeName: requestData.placeName || ''
        },
        complaintScope: isCommonArea ? 'Common Area' : 'INDIVIDUAL_UNIT',
        requiresApproval: isCommonArea,
        title: requestData.title || requestData.category,
        description: requestData.description,
        category: requestData.category,
        urgency: requestData.urgency || requestData.priority || 'Normal',
        priority: requestData.priority || requestData.urgency || 'Normal',
        preferredDate: requestData.preferredDate,
        preferredTimeSlot: requestData.preferredTimeSlot
      });
      await refreshBackendData();
      logActivity(
        userObj.name || 'Resident',
        'RESIDENT',
        isCommonArea
          ? `Submitted Common Area request for RWA approval: ${requestData.title || requestData.category}`
          : `Submitted service request: ${requestData.title || requestData.category}`,
        'wrench'
      );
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

  // ── SQL-backed Vehicle, Pet, Family Member, Amenity & Notification actions ──
  const addVehicle = useCallback(async (vehicleData) => {
    try {
      const payload = await residentApi.createVehicle(dataRef.current.household?.propertyId || '1', {
        flatNumber: dataRef.current.household?.flatNumber || '101',
        vehicleNumber: vehicleData.registrationNumber,
        vehicleType: vehicleData.type || 'Car',
        makeModel: vehicleData.makeModel,
        color: vehicleData.color,
        parkingSlot: vehicleData.parkingSlot
      });
      const v = payload?.data ?? payload;
      const normalized = {
        ...vehicleData,
        ...v,
        id: v?.id || generateId('VEH'),
        type: v?.vehicleType || vehicleData.type || 'Car',
        registrationNumber: v?.vehicleNumber || vehicleData.registrationNumber,
        ownerName: vehicleData.ownerName || 'Resident'
      };
      setData((prev) => ({ ...prev, vehicles: [normalized, ...prev.vehicles] }));
      return { success: true, vehicle: normalized };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, []);

  const updateVehicle = useCallback((id, updates) => {
    setData((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === id ? { ...v, ...updates } : v))
    }));
    return { success: true };
  }, []);

  const deleteVehicle = useCallback(async (id) => {
    try {
      await residentApi.deleteVehicle(id);
    } catch { /* ignore if non-numeric */ }
    setData((prev) => ({ ...prev, vehicles: prev.vehicles.filter((v) => v.id !== id) }));
    return { success: true };
  }, []);

  const addPet = useCallback(async (petData) => {
    try {
      const payload = await residentApi.createPet(dataRef.current.household?.propertyId || '1', {
        flatNumber: dataRef.current.household?.flatNumber || '101',
        petName: petData.name,
        species: petData.species || 'Dog',
        breed: petData.breed,
        ageYears: parseInt(petData.age, 10) || 1,
        vaccinationStatus: petData.vaccinated ? 'Up to date' : 'Pending'
      });
      const p = payload?.data ?? payload;
      const normalized = {
        ...petData,
        ...p,
        id: p?.id || generateId('PET'),
        name: p?.petName || petData.name,
        age: String(p?.ageYears ?? petData.age ?? 1),
        vaccinated: Boolean(petData.vaccinated)
      };
      setData((prev) => ({ ...prev, pets: [normalized, ...prev.pets] }));
      return { success: true, pet: normalized };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, []);

  const updatePet = useCallback((id, updates) => {
    setData((prev) => ({
      ...prev,
      pets: prev.pets.map((p) => (p.id === id ? { ...p, ...updates } : p))
    }));
    return { success: true };
  }, []);

  const deletePet = useCallback(async (id) => {
    try {
      await residentApi.deletePet(id);
    } catch { /* ignore */ }
    setData((prev) => ({ ...prev, pets: prev.pets.filter((p) => p.id !== id) }));
    return { success: true };
  }, []);

  const addFamilyMember = useCallback(async (memberData) => {
    try {
      const payload = await residentApi.createResident(dataRef.current.household?.propertyId || '1', {
        flatNumber: dataRef.current.household?.flatNumber || '101',
        residentType: memberData.relationship || 'Member',
        fullName: memberData.name,
        phone: memberData.phone || '',
        email: memberData.email || null
      });
      const r = payload?.data ?? payload;
      const normalized = {
        ...memberData,
        id: r?.id || generateId('MEM'),
        name: r?.fullName || memberData.name
      };
      setData((prev) => ({ ...prev, members: [...prev.members, normalized] }));
      return { success: true, member: normalized };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, []);

  const updateFamilyMember = useCallback((id, updates) => {
    setData((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === id ? { ...m, ...updates } : m))
    }));
    return { success: true };
  }, []);

  const removeFamilyMember = useCallback(async (id) => {
    try {
      await residentApi.deleteResident(id);
    } catch { /* ignore */ }
    setData((prev) => ({ ...prev, members: prev.members.filter((m) => m.id !== id) }));
    return { success: true };
  }, []);

  const bookAmenity = useCallback(async (bookingData) => {
    try {
      const payload = await residentApi.createAmenityBooking({
        amenityId: bookingData.amenityId,
        propertyId: dataRef.current.household?.propertyId || '1',
        flatNumber: dataRef.current.household?.flatNumber || '101',
        residentName: bookingData.residentName || 'Resident',
        bookingDate: bookingData.date,
        timeSlot: bookingData.slot,
        purpose: bookingData.purpose,
        status: 'Pending'
      });
      const b = payload?.data ?? payload;
      const normalized = {
        ...bookingData,
        ...b,
        id: b?.id || generateId('BKG'),
        bookingRef: `BKG-${b?.id || Date.now()}`,
        date: b?.bookingDate || bookingData.date,
        slot: b?.timeSlot || bookingData.slot,
        status: b?.status || 'Pending'
      };
      setData((prev) => ({ ...prev, amenityBookings: [normalized, ...prev.amenityBookings] }));
      return { success: true, booking: normalized };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, []);

  const approveAmenityBooking = useCallback(async (id) => {
    try {
      await residentApi.updateAmenityBooking(id, { status: 'Confirmed', bookingDate: new Date().toISOString().slice(0, 10), timeSlot: '' });
    } catch { /* ignore */ }
    setData((prev) => ({
      ...prev,
      amenityBookings: prev.amenityBookings.map((b) => (b.id === id ? { ...b, status: 'Confirmed' } : b))
    }));
    return { success: true };
  }, []);

  const cancelAmenityBooking = useCallback(async (id) => {
    try {
      await residentApi.updateAmenityBooking(id, { status: 'Cancelled', bookingDate: new Date().toISOString().slice(0, 10), timeSlot: '' });
    } catch { /* ignore */ }
    setData((prev) => ({
      ...prev,
      amenityBookings: prev.amenityBookings.map((b) => (b.id === id ? { ...b, status: 'Cancelled' } : b))
    }));
    return { success: true };
  }, []);

  const markNotificationRead = useCallback(async (id) => {
    try {
      await residentApi.markNotificationRead(id);
    } catch { /* ignore */ }
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    }));
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = dataRef.current.notifications.filter((n) => !n.isRead);
    await Promise.allSettled(unread.map((n) => residentApi.markNotificationRead(n.id)));
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, isRead: true }))
    }));
  }, []);

  const deleteNotification = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => n.id !== id)
    }));
  }, []);

  const createPreApprovedPass = useCallback(async (passData) => {
    return createPassRequest(passData);
  }, [createPassRequest]);

  const markPassUsed = useCallback((passId) => {
    setPreApprovedPasses((prev) => prev.map((p) => (p.id === passId ? { ...p, status: 'USED' } : p)));
  }, []);

  const cancelPass = useCallback((passId) => {
    return revokePass(passId);
  }, [revokePass]);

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

    // Derived counters
    pendingVisitorsCount: data.visitors.filter((v) => v.status === 'Pending').length,
    activeServicesCount: serviceRequests.filter((s) => !['Closed', 'Resolved', 'CLOSED', 'RESOLVED'].includes(s.status)).length,
    activePassesCount: preApprovedPasses.filter((p) => !['REVOKED', 'EXPIRED', 'USED'].includes(p.status)).length,
    vehiclesCount: data.vehicles.length,
    unreadNotificationsCount: data.notifications.filter((n) => !n.isRead).length,

    // SQL/REST-backed actions
    household: data.household,
    setHousehold: setField('household'),
    members: data.members,
    setMembers: setField('members'),
    addFamilyMember,
    updateFamilyMember,
    removeFamilyMember,
    visitors: data.visitors,
    setVisitors: setField('visitors'),
    decideVisitor,
    vehicles: data.vehicles,
    setVehicles: setField('vehicles'),
    addVehicle,
    updateVehicle,
    deleteVehicle,
    notifications: data.notifications,
    setNotifications: setField('notifications'),
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    announcements: data.announcements,
    setAnnouncements: setField('announcements'),
    activityLogs: data.activityLogs,
    logActivity,
    addNotification,
    pets: data.pets,
    setPets: setField('pets'),
    addPet,
    updatePet,
    deletePet,
    amenities: data.amenities,
    setAmenities: setField('amenities'),
    amenityBookings: data.amenityBookings,
    setAmenityBookings: setField('amenityBookings'),
    bookAmenity,
    approveAmenityBooking,
    cancelAmenityBooking,
    createPreApprovedPass,
    markPassUsed,
    cancelPass,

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
