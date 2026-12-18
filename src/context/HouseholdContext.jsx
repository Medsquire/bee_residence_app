import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import residentApi from '../services/residentApi';
import { createResidentGateSocket } from '../services/gateSocket';
import { useAuth } from './AuthContext';
import { loadFromStorage, saveToStorage } from '../utils/storage';
import { generateTicketId, generateId, generateOtp } from '../utils/formatters';
import {
  initResidentAudioUnlock,
  playDoorbellChime,
  registerResidentPushServiceWorker,
  sendResidentPushNotification,
  subscribeResidentWebPush,
  syncResidentAuthToSw
} from '../utils/gateNotifications';

// Storage key for local-only state (service requests, visitors, gate passes backed by API are always fresh)
const STORAGE_KEY = 'bee_residence_household_store_v2';
const PASS_SECRET_CACHE_KEY = 'bee_residence_pass_secrets_v1';

const ROUTE_SCOPE_NEEDS = {
  dashboard: ['dashboard_fast'],
  visitors: ['visitors'],
  services: ['services', 'maintenance'],
  vehicles: ['vehicles'],
  family: ['members', 'pets'],
  club: ['club'],
  notifications: ['notifications', 'announcements'],
  profile: ['tenancies']
};

function resolveRouteScope(pathname = '') {
  if (!pathname || pathname === '/login') return null;
  if (pathname === '/' || pathname.startsWith('/dashboard')) return 'dashboard';
  if (pathname.startsWith('/visitors') || pathname.startsWith('/pre-approved')) return 'visitors';
  if (pathname.startsWith('/services')) return 'services';
  if (pathname.startsWith('/vehicles')) return 'vehicles';
  if (pathname.startsWith('/family')) return 'family';
  if (pathname.startsWith('/club-access')) return 'club';
  if (pathname.startsWith('/notifications')) return 'notifications';
  if (pathname.startsWith('/profile')) return 'profile';
  return null;
}

function readPassSecrets() {
  try {
    return JSON.parse(localStorage.getItem(PASS_SECRET_CACHE_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function savePassSecret(passId, secretObj) {
  if (!passId || !secretObj) return;
  try {
    const existing = readPassSecrets();
    existing[passId] = secretObj;
    localStorage.setItem(PASS_SECRET_CACHE_KEY, JSON.stringify(existing));
  } catch { /* ignore */ }
}

function isDisplayableVisitorRequest(r) {
  if (!r || typeof r !== 'object') return false;
  if (r.requestType === 'SECURITY_ARRIVAL' || r.source?.application === 'SECURITY') return true;
  const linkedPass = r.issuedPassId && typeof r.issuedPassId === 'object' ? r.issuedPassId : null;
  if (!linkedPass) return false;
  return Boolean(
    linkedPass.checkedInAt ||
    linkedPass.checkedOutAt ||
    String(linkedPass.status || '').toUpperCase() === 'USED'
  );
}

function normalizeAccessRequestToVisitor(r) {
  if (!r || typeof r !== 'object') return null;
  const linkedPass = r.issuedPassId && typeof r.issuedPassId === 'object' ? r.issuedPassId : null;
  const rawStatus = String(r.status || 'PENDING_APPROVAL').toUpperCase();
  let uiStatus = 'Pending';
  if (rawStatus === 'REJECTED') uiStatus = 'Rejected';
  else if (linkedPass?.checkedOutAt || linkedPass?.status === 'USED') uiStatus = 'Completed';
  else if (rawStatus === 'APPROVED' || rawStatus === 'ISSUED') uiStatus = 'Approved';
  return {
    id: r.publicId || r._id,
    accessRequestId: r.publicId || r._id,
    passPublicId: linkedPass?.publicId || '',
    name: r.visitor?.name || 'Visitor',
    phone: r.visitor?.phone || '',
    company: r.visitor?.organization || '',
    category: r.visitor?.category === 'DELIVERY' ? 'Courier' : 'Friends',
    purpose: r.visitor?.purpose || 'Visitor Arrival',
    vehicleNumber: r.visitor?.vehicleNumber || '',
    photo: r.visitor?.photoUrl || '',
    propertyId: r.propertyId,
    apartmentName: r.apartmentName || '',
    flatNumber: r.flatNumber || '',
    gate: r.accessGate || 'Main Gate',
    gateNumber: r.accessGate || 'Main Gate',
    arrivedAt: r.createdAt || linkedPass?.checkedInAt || new Date().toISOString(),
    checkedInAt: linkedPass?.checkedInAt || '',
    exitedAt: linkedPass?.checkedOutAt || '',
    status: uiStatus,
    decisionById: r.approval?.approverId ? String(r.approval.approverId) : '',
    decisionBy: r.approval?.approverName || r.approval?.approverId || '',
    decidedAt: r.approval?.decidedAt || '',
    residentName: r.residentName || '',
    ringCount: Number(r.ringCount || 0),
    lastRingAt: r.lastRingAt || null
  };
}

const SERVICE_STATUS_MAP = {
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

function serviceStatusRank(s = '') {
  const k = String(s || '').trim().toLowerCase();
  if (k === 'closed') return 5;
  if (k === 'completed' || k === 'resolved') return 4;
  if (k === 'in progress' || k === 'on hold') return 3;
  if (k === 'assigned') return 2;
  return 1;
}

function formatTrackingHistoryEntry(h) {
  if (!h || typeof h !== 'object') return null;
  const actionLabels = {
    CREATED_FROM_RESIDENCE: 'Submitted',
    CREATED_FROM_RWA: 'Submitted',
    CREATED_FROM_AGENCY: 'Assigned',
    APPROVE: 'Assigned',
    APPROVED: 'Assigned',
    DISPATCHED: 'Assigned',
    UPDATED: 'Updated',
    AUTO_RESOLVED: 'Completed',
    COMPLETED: 'Completed',
    CLOSED: 'Closed',
    REOPENED: 'In Progress',
    CANCELLED: 'Cancelled'
  };
  const statusLabel =
    SERVICE_STATUS_MAP[h.toStatus] ||
    h.status ||
    actionLabels[h.action] ||
    (h.action ? String(h.action).replace(/_/g, ' ') : 'Updated');
  const noteText =
    h.note ||
    h.reason ||
    (h.toStatus ? `Stage updated to ${SERVICE_STATUS_MAP[h.toStatus] || h.toStatus}` : 'Service request updated');
  return {
    status: statusLabel,
    note: noteText,
    timestamp: h.timestamp || h.createdAt || ''
  };
}

function normalizeServiceRequestRecord(sr, sqlByTicket = null, seenCaseIds = null) {
  const scope = sr.property?.complaintScope || sr.complaintScope || 'INDIVIDUAL_UNIT';
  const isCommon = String(scope).toLowerCase().includes('common');
  const workOrders = Array.isArray(sr.workOrderIds)
    ? sr.workOrderIds.filter((w) => w && typeof w === 'object')
    : [];
  const latestWo = workOrders.length > 0 ? workOrders[workOrders.length - 1] : null;
  const assignments = latestWo && Array.isArray(latestWo.assignmentIds)
    ? latestWo.assignmentIds.filter((a) => a && typeof a === 'object')
    : [];
  const latestAssignment = assignments.length > 0 ? assignments[assignments.length - 1] : null;

  const rawStatus = sr.status || 'PENDING';
  let mappedStatus =
    isCommon && rawStatus !== 'CLOSED'
      ? 'Submitted'
      : (SERVICE_STATUS_MAP[rawStatus] || rawStatus);

  if (!isCommon && latestWo?.status) {
    const woUi = SERVICE_STATUS_MAP[latestWo.status] || (latestWo.status === 'OPEN' ? 'Assigned' : latestWo.status);
    if (serviceStatusRank(woUi) > serviceStatusRank(mappedStatus)) {
      mappedStatus = woUi;
    }
  }
  if (!isCommon && latestAssignment?.status) {
    const asgRaw = String(latestAssignment.status).toUpperCase();
    const asgUi = asgRaw === 'COMPLETED' ? 'Completed' : (SERVICE_STATUS_MAP[asgRaw] || asgRaw);
    if (serviceStatusRank(asgUi) > serviceStatusRank(mappedStatus)) {
      mappedStatus = asgUi;
    }
  }

  const matchedSql =
    sr.caseOrderId && sqlByTicket ? sqlByTicket.get(String(sr.caseOrderId).toUpperCase()) : null;
  if (matchedSql) {
    if (seenCaseIds) seenCaseIds.add(String(matchedSql.ticketNumber || '').toUpperCase());
    if (!isCommon) {
      const sqlRaw = String(matchedSql.status || '').trim();
      const sqlUi =
        sqlRaw.toLowerCase() === 'reported'
          ? 'Submitted'
          : sqlRaw === 'Resolved'
            ? 'Completed'
            : sqlRaw;
      if (serviceStatusRank(sqlUi) > serviceStatusRank(mappedStatus)) {
        mappedStatus = sqlUi;
      }
    }
  }

  const aptName = sr.property?.apartmentName || sr.apartmentName || '';
  const towName =
    sr.property?.tower && sr.property.tower !== 'Common Area' ? sr.property.tower : '';
  const metaType = String(sr.metadata?.commonAreaType || '').toUpperCase();
  const commonAreaType = isCommon
    ? (metaType === 'APARTMENT'
        ? 'APARTMENT'
        : metaType === 'OUTSIDE' || aptName === 'Outside Area' || aptName === 'Common Area' || !aptName
          ? 'OUTSIDE'
          : 'APARTMENT')
    : '';

  const isDispatched =
    Boolean(latestWo || latestAssignment) ||
    ['Assigned', 'In Progress', 'Completed', 'Closed', 'On Hold'].includes(mappedStatus);
  const rawConfirmedDate =
    sr.confirmedDate ||
    sr.targetDate ||
    latestWo?.targetDate ||
    latestAssignment?.targetDate ||
    (isDispatched ? sr.preferredSchedule?.date : '') ||
    '';
  const confirmedDate = rawConfirmedDate ? String(rawConfirmedDate).slice(0, 10) : '';
  const confirmedTimeSlot = isDispatched
    ? (sr.confirmedTimeSlot || sr.preferredSchedule?.timeSlot || sr.preferredTimeSlot || 'Scheduled with estate agency')
    : '';

  const technician = latestAssignment && (latestAssignment.technicianName || latestAssignment.technicianId)
    ? {
        id: latestAssignment.technicianId || '',
        name: latestAssignment.technicianName || 'Assigned Technician',
        agency: sr.assignedAgency?.agencyName || 'Assigned Estate Agency',
        phone: sr.assignedAgency?.agencyPhone || '',
        skill: latestAssignment.skillSnapshot || '',
        role: latestAssignment.role || 'Technician',
        status: latestAssignment.status || '',
        rating: '4.9'
      }
    : sr.technician || null;

  const photos = [
    ...(Array.isArray(sr.images) ? sr.images : []),
    ...(Array.isArray(sr.attachments) ? sr.attachments.map((a) => a?.url) : []),
    ...(Array.isArray(latestAssignment?.beforePhotos) ? latestAssignment.beforePhotos : []),
    ...(Array.isArray(latestAssignment?.afterPhotos) ? latestAssignment.afterPhotos : [])
  ].filter(Boolean);

  const history = Array.isArray(sr.history)
    ? sr.history.map(formatTrackingHistoryEntry).filter(Boolean)
    : [];

  return {
    ...sr,
    id: sr.publicId || sr.id || sr._id,
    caseOrderId: sr.caseOrderId || matchedSql?.ticketNumber || '',
    category: sr.classification?.category || sr.category || 'Other Maintenance',
    complaintScope: isCommon ? 'Common Area' : 'INDIVIDUAL_UNIT',
    commonAreaType,
    apartmentName: aptName,
    tower: towName,
    placeName: sr.property?.placeName || sr.placeName || '',
    urgency:
      sr.priority === 'URGENT'
        ? 'Urgent'
        : sr.priority === 'HIGH'
          ? 'High'
          : (sr.urgency || 'Normal'),
    preferredDate: sr.preferredSchedule?.date || sr.preferredDate || '',
    preferredTimeSlot: sr.preferredSchedule?.timeSlot || sr.preferredTimeSlot || '',
    confirmedDate,
    confirmedTimeSlot,
    technician,
    photos,
    holdReason: sr.holdReason || sr.metadata?.holdReason || '',
    notDoneReason: sr.metadata?.notDoneReason || '',
    history,
    status: mappedStatus,
    thankYouMessage:
      sr.thankYouMessage ||
      (isCommon && mappedStatus === 'Closed'
        ? 'Thank you! Your common area request has been completed.'
        : '')
  };
}

const HouseholdContext = createContext(null);

export function HouseholdProvider({ children }) {
  const { currentUser, syncProfile } = useAuth();
  const location = useLocation();
  const routeScope = resolveRouteScope(location.pathname);
  // Backend-backed states (hydrated from API)
  const [serviceRequests, setServiceRequests] = useState([]);
  const [servicePagination, setServicePagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false
  });
  const [serviceStatusCounts, setServiceStatusCounts] = useState(null);
  const [dashboardCounts, setDashboardCounts] = useState({
    pendingVisitors: null,
    activePasses: null,
    activeServices: null
  });
  const [isDashboardCoreLoading, setIsDashboardCoreLoading] = useState(false);
  const [isDashboardSecondaryLoading, setIsDashboardSecondaryLoading] = useState(false);
  const summaryUnsupportedRef = useRef(false);
  const [serviceDataVersion, setServiceDataVersion] = useState(0);
  const sqlByTicketRef = useRef(new Map());
  const [preApprovedPasses, setPreApprovedPasses] = useState([]);
  const preApprovedPassesRef = useRef([]);
  preApprovedPassesRef.current = preApprovedPasses;
  const [flatTenancies, setFlatTenancies] = useState([]);
  const [isLoadingBackend, setIsLoadingBackend] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(() => Boolean(residentApi.getAccessToken()));
  const loadedScopesRef = useRef(new Set());
  const inFlightScopesRef = useRef(new Set());
  const activeRouteScopeRef = useRef(routeScope);
  activeRouteScopeRef.current = routeScope;
  const [activeGateAlert, setActiveGateAlert] = useState(null);
  const seenVisitorRingsRef = useRef({});
  const seenPendingIdsRef = useRef(null);

  useEffect(() => {
    initResidentAudioUnlock();
  }, []);

  // Hydrated strictly from live backend APIs
  const [data, setData] = useState({
    household: { apartmentName: '', tower: '', flatNumber: '' },
    members: [],
    visitors: [],
    vehicles: [],
    notifications: [],
    announcements: [],
    activityLogs: [],
    pets: [],
    amenities: [],
    amenityBookings: []
  });

  useEffect(() => {
    if (currentUser) {
      const hhId = currentUser.householdId || '';
      const resolvedFlatId =
        currentUser.flatId ||
        (String(hhId).startsWith('flat-') ? String(hhId).slice(5) : '') ||
        '';
      setData((prev) => ({
        ...prev,
        household: {
          propertyId: currentUser.propertyId || prev.household?.propertyId || '',
          apartmentName: currentUser.propertyName || currentUser.apartmentName || prev.household?.apartmentName || '',
          tower: currentUser.tower || currentUser.blockName || prev.household?.tower || '',
          flatNumber: currentUser.flatNumber || prev.household?.flatNumber || '',
          flatId: resolvedFlatId || prev.household?.flatId || '',
          householdId: hhId || prev.household?.householdId || ''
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
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const syncProfileRef = useRef(syncProfile);
  syncProfileRef.current = syncProfile;

  const refreshBackendData = useCallback(async (scopeOverride) => {
    const hasToken = Boolean(residentApi.getAccessToken());
    const targetScope =
      typeof scopeOverride === 'string' && ROUTE_SCOPE_NEEDS[scopeOverride]
        ? scopeOverride
        : activeRouteScopeRef.current;

    if (!hasToken || !targetScope) {
      setIsInitialLoading(false);
      setIsLoadingBackend(false);
      return;
    }

    if (inFlightScopesRef.current.has(targetScope)) {
      return;
    }

    const needs = new Set(ROUTE_SCOPE_NEEDS[targetScope] || []);
    inFlightScopesRef.current.add(targetScope);
    setIsLoadingBackend(true);
    try {
      const userSnapshot = currentUserRef.current;
      const liveMe = userSnapshot;
      const isPrivacyLocked = Boolean(liveMe?.isOwnerPrivacyRestricted);

      if (isPrivacyLocked && !needs.has('tenancies')) {
        setServiceRequests([]);
        setPreApprovedPasses([]);
        setData((prev) => ({
          ...prev,
          visitors: [],
          vehicles: [],
          pets: [],
          members: [],
          amenityBookings: []
        }));
        return;
      }

      const hhState = dataRef.current.household || {};
      const activePropertyId = userSnapshot?.propertyId || hhState.propertyId || '';
      const activeHouseholdId = userSnapshot?.householdId || hhState.householdId || '';
      const activeFlatId =
        userSnapshot?.flatId ||
        hhState.flatId ||
        (String(activeHouseholdId).startsWith('flat-') ? String(activeHouseholdId).slice(5) : '');
      const activeFlatNumber = userSnapshot?.flatNumber || hhState.flatNumber || '';

      if (targetScope === 'dashboard') {
        if (isPrivacyLocked) {
          setServiceRequests([]);
          setPreApprovedPasses([]);
          setDashboardCounts({ pendingVisitors: 0, activePasses: 0, activeServices: 0 });
          setData((prev) => ({
            ...prev,
            visitors: [],
            vehicles: [],
            pets: [],
            members: [],
            amenityBookings: []
          }));
          return;
        }

        // Stage 1: Hit lightweight Count + Top-5 Requests API first and render Dashboard UI immediately
        setIsDashboardCoreLoading(true);
        setIsInitialLoading(false);

        let handledBySummary = false;
        if (!summaryUnsupportedRef.current) {
          try {
            const sumPayload = await residentApi.getDashboardSummary(5);
            const sumData = sumPayload?.data ?? sumPayload;
            if (sumData && sumData.counts) {
              handledBySummary = true;
              setDashboardCounts({
                pendingVisitors: Number(sumData.counts.pendingVisitors ?? 0),
                activePasses: Number(sumData.counts.activePasses ?? 0),
                activeServices: Number(sumData.counts.activeServices ?? 0)
              });
              const rawTop5 = Array.isArray(sumData.recentRequests) ? sumData.recentRequests : [];
              const normalizedTop5 = rawTop5
                .filter(isDisplayableVisitorRequest)
                .map(normalizeAccessRequestToVisitor)
                .filter(Boolean);
              setData((prev) => ({ ...prev, visitors: normalizedTop5 }));
              applyGateRequestAlerts(normalizedTop5);
            }
          } catch (err) {
            if (err?.status === 404) {
              summaryUnsupportedRef.current = true;
            }
          }
        }

        if (!handledBySummary) {
          const [topReqsRes, svcCountRes, passCountRes] = await Promise.allSettled([
            activePropertyId && activeFlatNumber
              ? residentApi.getRecentSecurityAccessRequests({
                  limit: 5,
                  propertyId: activePropertyId,
                  flatNumber: activeFlatNumber
                })
              : residentApi.getGatePassRequests(5),
            residentApi.getServiceRequests(1, 1),
            residentApi.getGatePasses(1)
          ]);

          let nextPending = null;
          let nextServices = null;
          let nextPasses = null;

          if (topReqsRes.status === 'fulfilled' && topReqsRes.value) {
            const p = topReqsRes.value;
            const rawReqs = Array.isArray(p?.data?.items)
              ? p.data.items
              : Array.isArray(p?.data)
                ? p.data
                : Array.isArray(p)
                  ? p
                  : [];
            const normalizedTop5 = rawReqs
              .filter(isDisplayableVisitorRequest)
              .map(normalizeAccessRequestToVisitor)
              .filter(Boolean);
            nextPending = normalizedTop5.filter((v) => v.status === 'Pending').length;
            setData((prev) => ({ ...prev, visitors: normalizedTop5 }));
            applyGateRequestAlerts(normalizedTop5);
          }

          if (svcCountRes.status === 'fulfilled' && svcCountRes.value) {
            const counts = svcCountRes.value?.meta?.statusCounts;
            if (counts) {
              setServiceStatusCounts(counts);
              if (typeof counts.active === 'number') {
                nextServices = counts.active;
              }
            }
          }

          if (passCountRes.status === 'fulfilled' && passCountRes.value) {
            const gp = passCountRes.value;
            const passRows = Array.isArray(gp?.data) ? gp.data : [];
            const totalPasses = gp?.meta?.pagination?.total;
            nextPasses =
              typeof totalPasses === 'number'
                ? totalPasses
                : passRows.filter((p) => !['REVOKED', 'EXPIRED', 'USED'].includes(p.status)).length;
          }

          setDashboardCounts({
            pendingVisitors: nextPending,
            activePasses: nextPasses,
            activeServices: nextServices
          });
        }

        setIsDashboardCoreLoading(false);

        // Stage 2: Load remaining household counts (notifications, vehicles, family) in the background after Stage 1 binds
        setIsDashboardSecondaryLoading(true);
        Promise.allSettled([
          residentApi.getNotifications(),
          residentApi.getVehicles(),
          activePropertyId ? residentApi.getResidents(activePropertyId, activeFlatId || undefined) : Promise.resolve(null)
        ])
          .then(([ntRes, vhRes, rsRes]) => {
            const extractArr2 = (res) => {
              if (!res || res.status !== 'fulfilled' || !res.value) return null;
              const p = res.value;
              if (Array.isArray(p)) return p;
              if (Array.isArray(p.data)) return p.data;
              if (Array.isArray(p.data?.items)) return p.data.items;
              return [];
            };
            const nt = extractArr2(ntRes);
            const vh = extractArr2(vhRes);
            const rs = extractArr2(rsRes);

            const normalizedNotifications = nt
              ? nt.map((n) => ({
                  ...n,
                  category:
                    n.notificationType === 'maintenance'
                      ? 'Services'
                      : n.notificationType === 'visitor'
                        ? 'Visitors'
                        : 'Community'
                }))
              : null;
            const normalizedVehicles = vh
              ? vh.map((v) => ({
                  ...v,
                  type: v.vehicleType || v.type || 'Car',
                  registrationNumber: v.vehicleNumber || v.registrationNumber || '',
                  makeModel: v.makeModel || '',
                  color: v.color || '',
                  ownerName: v.ownerName || 'Resident',
                  parkingSlot: v.parkingSlot || ''
                }))
              : null;
            const normalizedMembers = rs
              ? rs
                  .filter((r) => {
                    if (activeFlatId && String(r.flatId || '') !== String(activeFlatId)) return false;
                    if (!activeFlatId && activeFlatNumber && String(r.flatNumber || '') !== String(activeFlatNumber)) {
                      return false;
                    }
                    if (liveMe?.isTemporaryOwner && liveMe?.activeTenancyId) {
                      return (
                        String(r.tenancyId || '') === String(liveMe.activeTenancyId) ||
                        String(r.residentType || '').toLowerCase() === 'tenant'
                      );
                    }
                    return !r.tenancyId && String(r.residentType || '').toLowerCase() !== 'tenant';
                  })
                  .map((r) => {
                    const rel = r.residentType || 'Member';
                    const isHeadMember =
                      String(rel).toLowerCase().includes('head') || String(rel).toLowerCase() === 'owner';
                    return {
                      id: r.id,
                      userId: r.userId || r.id,
                      name: r.fullName || 'Resident',
                      phone: r.phone || '',
                      email: r.email || '',
                      relationship: rel,
                      role: isHeadMember ? 'HEAD' : 'MEMBER',
                      isHead: isHeadMember,
                      flatId: r.flatId || activeFlatId,
                      flatNumber: r.flatNumber || activeFlatNumber,
                      propertyId: r.propertyId || activePropertyId,
                      blockName: r.blockName || '',
                      floorNumber: r.floorNumber
                    };
                  })
              : null;

            if (normalizedNotifications || normalizedVehicles || normalizedMembers) {
              setData((prev) => ({
                ...prev,
                ...(normalizedNotifications ? { notifications: normalizedNotifications } : {}),
                ...(normalizedVehicles ? { vehicles: normalizedVehicles } : {}),
                ...(normalizedMembers ? { members: normalizedMembers } : {})
              }));
            }
          })
          .finally(() => {
            setIsDashboardSecondaryLoading(false);
          });
        return;
      }

      const [srRes, maintRes, gpRes, gpReqRes, amenitiesRes, bookingsRes, announcementsRes, notificationsRes, vehiclesRes, petsRes, residentsRes, tenanciesRes] = await Promise.allSettled([
        needs.has('services') ? residentApi.getServiceRequests(1, 10) : Promise.resolve(null),
        needs.has('maintenance') ? residentApi.getMaintenanceRequests().catch(() => null) : Promise.resolve(null),
        needs.has('visitors') ? residentApi.getGatePasses() : Promise.resolve(null),
        needs.has('visitors') ? residentApi.getGatePassRequests() : Promise.resolve(null),
        needs.has('club') ? residentApi.getAmenities(undefined, activePropertyId || undefined) : Promise.resolve(null),
        needs.has('club') ? residentApi.getAmenityBookings(activePropertyId || undefined) : Promise.resolve(null),
        needs.has('announcements') ? residentApi.getAnnouncements() : Promise.resolve(null),
        needs.has('notifications') ? residentApi.getNotifications() : Promise.resolve(null),
        needs.has('vehicles') ? residentApi.getVehicles() : Promise.resolve(null),
        needs.has('pets') ? residentApi.getPets() : Promise.resolve(null),
        needs.has('members') && activePropertyId
          ? residentApi.getResidents(activePropertyId, activeFlatId || undefined)
          : Promise.resolve(null),
        needs.has('tenancies') && activePropertyId && activeFlatId
          ? residentApi.getFlatTenancies(activePropertyId, activeFlatId)
          : Promise.resolve(null)
      ]);

      if (tenanciesRes.status === 'fulfilled' && tenanciesRes.value) {
        const tRows = Array.isArray(tenanciesRes.value?.data)
          ? tenanciesRes.value.data
          : Array.isArray(tenanciesRes.value)
            ? tenanciesRes.value
            : [];
        setFlatTenancies(tRows);
      }

      if (isPrivacyLocked) {
        setServiceRequests([]);
        setPreApprovedPasses([]);
        setData((prev) => ({
          ...prev,
          visitors: [],
          vehicles: [],
          pets: [],
          members: [],
          amenityBookings: []
        }));
        return;
      }

      if (srRes.status === 'fulfilled' && srRes.value) {
        const payload = srRes.value;
        const rawItems = Array.isArray(payload?.data?.items)
          ? payload.data.items
          : Array.isArray(payload?.data)
            ? payload.data
            : Array.isArray(payload)
              ? payload
              : [];
        const sqlPayload = maintRes?.status === 'fulfilled' ? maintRes.value : null;
        const sqlRows = Array.isArray(sqlPayload?.data?.items)
          ? sqlPayload.data.items
          : Array.isArray(sqlPayload?.data)
            ? sqlPayload.data
            : [];
        const sqlByTicket = new Map();
        sqlRows.forEach((m) => {
          if (m?.ticketNumber) sqlByTicket.set(String(m.ticketNumber).toUpperCase(), m);
        });
        sqlByTicketRef.current = sqlByTicket;

        const seenCaseIds = new Set();
        const normalizedItems = rawItems.map((sr) =>
          normalizeServiceRequestRecord(sr, sqlByTicket, seenCaseIds)
        );

        // Include SQL Maintenance tickets matched to this resident's flat when not yet mirrored in Mongo
        const myFlat = String(activeFlatNumber || '').trim().toLowerCase();
        const myName = String(liveMe?.name || currentUser?.name || '').trim().toLowerCase();
        sqlRows.forEach((m) => {
          const tKey = String(m?.ticketNumber || '').toUpperCase();
          if (!tKey || seenCaseIds.has(tKey)) return;
          const mFlat = String(m?.flatNumber || '').trim().toLowerCase();
          const mReported = String(m?.reportedBy || '').trim().toLowerCase();
          const flatMatch = myFlat && mFlat && mFlat === myFlat;
          const nameMatch = myName && mReported && (mReported === myName || mReported.includes(myName));
          if (!flatMatch && !nameMatch) return;
          const mStatusRaw = String(m.status || 'Reported').trim();
          const mStatus = mStatusRaw.toLowerCase() === 'reported' ? 'Submitted' : (mStatusRaw === 'Resolved' ? 'Completed' : mStatusRaw);
          normalizedItems.push({
            id: m.ticketNumber || String(m.id),
            caseOrderId: m.ticketNumber || '',
            title: m.title || m.category || 'Service Request',
            description: m.description || '',
            category: m.category || 'Other Maintenance',
            complaintScope: 'INDIVIDUAL_UNIT',
            apartmentName: m.apartmentName || '',
            tower: m.blockName || '',
            placeName: m.locationDescription || '',
            urgency: m.priority === 'Urgent' ? 'Urgent' : 'Normal',
            preferredDate: m.scheduledDate || '',
            preferredTimeSlot: m.scheduledTime || '',
            createdAt: m.createdAt || m.reportedDate || '',
            status: mStatus,
          });
        });

        setServiceRequests(normalizedItems);
        const pag = payload?.meta?.pagination;
        if (pag) {
          setServicePagination({
            page: Number(pag.page || 1),
            limit: Number(pag.limit || 10),
            total: Number(pag.total ?? normalizedItems.length),
            totalPages: Number(pag.totalPages || 1),
            hasNext: Boolean(pag.hasNext),
            hasPrev: Boolean(pag.hasPrev)
          });
        } else {
          setServicePagination({
            page: 1,
            limit: 10,
            total: normalizedItems.length,
            totalPages: Math.max(1, Math.ceil(normalizedItems.length / 10)),
            hasNext: normalizedItems.length > 10,
            hasPrev: false
          });
        }
        if (payload?.meta?.statusCounts) {
          setServiceStatusCounts(payload.meta.statusCounts);
        }
        setServiceDataVersion((v) => v + 1);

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
        const rawPasses = Array.isArray(payload?.data?.items)
          ? payload.data.items
          : Array.isArray(payload?.data)
            ? payload.data
            : Array.isArray(payload)
              ? payload
              : [];
        const secretCache = readPassSecrets();
        const statusNorm = { ACTIVE: 'Active', USED: 'Used', REVOKED: 'Cancelled', EXPIRED: 'Expired' };
        const normalizedPasses = rawPasses.map((p) => {
          const id = p.publicId || p.id || p._id;
          const cached = secretCache[id] || {};
          const expectedDate = p.validFrom ? String(p.validFrom).slice(0, 10) : '';
          return {
            ...p,
            id,
            guestName: p.visitor?.name || p.guestName || 'Visitor',
            guestPhone: p.visitor?.phoneSnapshot || p.guestPhone || '',
            category: p.passType === 'DELIVERY' ? 'Courier / Delivery' : p.passType === 'CONTRACTOR' ? 'Contractor / Interior' : (p.visitor?.purpose || 'Guest / Family'),
            purpose: p.visitor?.purpose || '',
            vehicleNumber: p.visitor?.vehicleNumber || '',
            expectedDate,
            expectedTime: '',
            otp: cached.otp || p.otp || '—',
            token: cached.token || p.token || '',
            qrPayload: cached.qrPayload || p.qrPayload || cached.token || id,
            status: statusNorm[String(p.status || 'ACTIVE').toUpperCase()] || 'Active'
          };
        });
        setPreApprovedPasses(normalizedPasses);
      }

      let normalizedVisitors = null;
      if (gpReqRes.status === 'fulfilled' && gpReqRes.value) {
        const reqPayload = gpReqRes.value;
        const rawReqs = Array.isArray(reqPayload?.data?.items)
          ? reqPayload.data.items
          : Array.isArray(reqPayload?.data)
            ? reqPayload.data
            : Array.isArray(reqPayload)
              ? reqPayload
              : [];
        normalizedVisitors = rawReqs
          .filter(isDisplayableVisitorRequest)
          .map(normalizeAccessRequestToVisitor)
          .filter(Boolean);

        // Notify, ring doorbell, and send browser push notification on new gate arrival or security ring
        const alertNotifs = [];
        const hasRingBaseline = Object.keys(seenVisitorRingsRef.current).length > 0;
        const hadPendingBaseline = seenPendingIdsRef.current !== null;
        const nextPendingSet = new Set();
        let latestTriggeredAlert = null;

        normalizedVisitors.forEach((v) => {
          const prevCount = seenVisitorRingsRef.current[v.id] ?? 0;
          const isRing = v.status === 'Pending' && v.ringCount > prevCount && (hasRingBaseline || v.lastRingAt);
          const isNewArrival =
            v.status === 'Pending' && hadPendingBaseline && !seenPendingIdsRef.current.has(v.id);

          if (v.status === 'Pending') {
            nextPendingSet.add(v.id);
          }

          if (isRing || isNewArrival) {
            const title = isRing
              ? `Security Gate Ring — ${v.name}`
              : `Visitor at ${v.gate} — ${v.name}`;
            const message = `${v.name}${v.company ? ` (${v.company})` : ''} is waiting at ${v.gate} for Flat ${v.flatNumber || ''}. Allow or deny entry.`;
            alertNotifs.push({
              id: isRing ? `ring-${v.id}-${v.ringCount}` : `arrival-${v.id}`,
              title,
              message,
              category: 'Visitors',
              link: '/visitors',
              timestamp: v.lastRingAt || v.arrivedAt || new Date().toISOString(),
              isRead: false
            });
            latestTriggeredAlert = {
              visitor: v,
              isRing,
              ringCount: v.ringCount,
              triggeredAt: Date.now()
            };
            sendResidentPushNotification({
              title,
              body: message,
              tag: `bee-gate-${v.id}`,
              onClick: () => {
                if (window.location.pathname !== '/visitors') {
                  window.history.pushState({}, '', '/visitors');
                }
              }
            });
          }
          seenVisitorRingsRef.current[v.id] = v.ringCount;
        });

        seenPendingIdsRef.current = nextPendingSet;

        if (latestTriggeredAlert) {
          playDoorbellChime(latestTriggeredAlert.isRing ? 'ring' : 'arrival');
          setActiveGateAlert(latestTriggeredAlert);
        } else {
          setActiveGateAlert((prev) => {
            if (!prev?.visitor?.id) return null;
            const latest = normalizedVisitors.find((v) => v.id === prev.visitor.id);
            return latest && latest.status === 'Pending' ? { ...prev, visitor: latest } : null;
          });
        }

        if (alertNotifs.length > 0) {
          setData((prev) => {
            const existing = new Set((prev.notifications || []).map((n) => n.id));
            const fresh = alertNotifs.filter((n) => !existing.has(n.id));
            return fresh.length > 0
              ? { ...prev, notifications: [...fresh, ...(prev.notifications || [])] }
              : prev;
          });
        }
      }

      const extractArr = (res) => {
        if (res.status !== 'fulfilled' || !res.value) return null;
        const p = res.value;
        if (Array.isArray(p?.data)) return p.data;
        if (Array.isArray(p)) return p;
        return null;
      };

      const rawAm = extractArr(amenitiesRes);
      const effectivePropId = liveMe?.propertyId || activePropertyId || '';
      const propAm =
        needs.has('club') && effectivePropId && String(effectivePropId) !== String(activePropertyId || '')
          ? await residentApi.getAmenities(undefined, effectivePropId).then((p) => (Array.isArray(p?.data) ? p.data : Array.isArray(p) ? p : null)).catch(() => null)
          : null;
      const amSource = propAm || rawAm;
      const isEventVenue = (a) => {
        const text = `${a?.name || ''} ${a?.category || ''}`.toLowerCase();
        if (/\b(gym|fitness|swim|swimming|pool|badminton|squash)\b/.test(text)) return false;
        return /\b(function hall|banquet hall|event park|event ground|event other place|event)\b/.test(text) || true;
      };
      const am = amSource
        ? amSource.filter(isEventVenue).map((a) => {
            let parsedSlots = [];
            if (Array.isArray(a.slots) && a.slots.length > 0) {
              parsedSlots = a.slots;
            } else if (a.slotsJson) {
              try {
                const parsed = JSON.parse(a.slotsJson);
                if (Array.isArray(parsed)) parsedSlots = parsed;
              } catch { /* ignore invalid slots json */ }
            }
            if (parsedSlots.length === 0) {
              parsedSlots = ['07:00 AM - 09:00 AM', '05:00 PM - 07:00 PM'];
            }
            const aptFallback = liveMe?.apartmentName || currentUser?.apartmentName || 'Clubhouse';
            return {
              ...a,
              description: a.description || a.desc || `${a.name} facility available for residents.`,
              location: a.location || `${a.propertyName || aptFallback}`,
              capacity: a.capacity || 'Up to 25 guests',
              timings: a.timings || '06:00 AM - 10:00 PM',
              rate: a.rate || 'Complimentary',
              image: a.image || a.imageUrl || '',
              slots: parsedSlots,
              status: a.status || 'Available'
            };
          })
        : null;
      const bk = extractArr(bookingsRes);
      const an = extractArr(announcementsRes);
      const nt = extractArr(notificationsRes);
      const vh = extractArr(vehiclesRes);
      const pt = extractArr(petsRes);
      const rs = extractArr(residentsRes);

      const normalizedMembers = rs
        ? rs
            .filter((r) => {
              if (activeFlatId && String(r.flatId || '') !== String(activeFlatId)) return false;
              if (!activeFlatId && activeFlatNumber && String(r.flatNumber || '') !== String(activeFlatNumber)) return false;
              if (liveMe?.isTemporaryOwner && liveMe?.activeTenancyId) {
                return String(r.tenancyId || '') === String(liveMe.activeTenancyId) || String(r.residentType || '').toLowerCase() === 'tenant';
              }
              return !r.tenancyId && String(r.residentType || '').toLowerCase() !== 'tenant';
            })
            .map((r) => {
              const rel = r.residentType || 'Member';
              const isHeadMember =
                String(rel).toLowerCase().includes('head') ||
                String(rel).toLowerCase() === 'owner';
              return {
                id: r.id,
                userId: r.userId || r.id,
                name: r.fullName || 'Resident',
                phone: r.phone || '',
                email: r.email || '',
                relationship: rel,
                role: isHeadMember ? 'HEAD' : 'MEMBER',
                isHead: isHeadMember,
                flatId: r.flatId || activeFlatId,
                flatNumber: r.flatNumber || activeFlatNumber,
                propertyId: r.propertyId || activePropertyId,
                blockName: r.blockName || '',
                floorNumber: r.floorNumber
              };
            })
        : null;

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

      if (normalizedVisitors || am || normalizedBookings || an || normalizedNotifications || normalizedVehicles || normalizedPets || normalizedMembers) {
        setData((prev) => ({
          ...prev,
          ...(normalizedVisitors ? { visitors: normalizedVisitors } : {}),
          ...(am ? { amenities: am } : {}),
          ...(normalizedBookings ? { amenityBookings: normalizedBookings } : {}),
          ...(an ? { announcements: an } : {}),
          ...(normalizedNotifications ? { notifications: normalizedNotifications } : {}),
          ...(normalizedVehicles ? { vehicles: normalizedVehicles } : {}),
          ...(normalizedPets ? { pets: normalizedPets } : {}),
          ...(normalizedMembers ? { members: normalizedMembers } : {})
        }));
      }
    } catch { /* background refresh, fail silently */ }
    finally {
      inFlightScopesRef.current.delete(targetScope);
      loadedScopesRef.current.add(targetScope);
      if (targetScope === activeRouteScopeRef.current || inFlightScopesRef.current.size === 0) {
        setIsInitialLoading(false);
      }
      setIsLoadingBackend(inFlightScopesRef.current.size > 0);
    }
  }, []);

  const activeUserKey = currentUser?.userId || currentUser?.id || '';

  const applyGateRequestAlerts = useCallback((normalizedList = []) => {
    const alertNotifs = [];
    const hasRingBaseline = Object.keys(seenVisitorRingsRef.current).length > 0;
    const hadPendingBaseline = seenPendingIdsRef.current !== null;
    const nextPendingSet = new Set(seenPendingIdsRef.current || []);
    let latestTriggeredAlert = null;

    normalizedList.forEach((v) => {
      const prevCount = seenVisitorRingsRef.current[v.id] ?? 0;
      const isRing = v.status === 'Pending' && v.ringCount > prevCount && (hasRingBaseline || v.lastRingAt);
      const isNewArrival =
        v.status === 'Pending' && hadPendingBaseline && !seenPendingIdsRef.current.has(v.id);

      if (v.status === 'Pending') {
        nextPendingSet.add(v.id);
      } else {
        nextPendingSet.delete(v.id);
      }

      if (isRing || isNewArrival) {
        const title = isRing
          ? `Security Gate Ring — ${v.name}`
          : `Visitor at ${v.gate} — ${v.name}`;
        const message = `${v.name}${v.company ? ` (${v.company})` : ''} is waiting at ${v.gate} for Flat ${v.flatNumber || ''}. Allow or deny entry.`;
        alertNotifs.push({
          id: isRing ? `ring-${v.id}-${v.ringCount}` : `arrival-${v.id}`,
          title,
          message,
          category: 'Visitors',
          link: '/visitors',
          timestamp: v.lastRingAt || v.arrivedAt || new Date().toISOString(),
          isRead: false
        });
        latestTriggeredAlert = {
          visitor: v,
          isRing,
          ringCount: v.ringCount,
          triggeredAt: Date.now()
        };
        sendResidentPushNotification({
          title,
          body: message,
          tag: `bee-gate-${v.id}`,
          onClick: () => {
            if (window.location.pathname !== '/visitors') {
              window.history.pushState({}, '', '/visitors');
            }
          }
        });
      }
      seenVisitorRingsRef.current[v.id] = Math.max(prevCount, v.ringCount || 0);
    });

    seenPendingIdsRef.current = nextPendingSet;

    if (latestTriggeredAlert) {
      playDoorbellChime(latestTriggeredAlert.isRing ? 'ring' : 'arrival');
      setActiveGateAlert(latestTriggeredAlert);
    }

    if (alertNotifs.length > 0) {
      setData((prev) => {
        const existing = new Set((prev.notifications || []).map((n) => n.id));
        const fresh = alertNotifs.filter((n) => !existing.has(n.id));
        return fresh.length > 0
          ? { ...prev, notifications: [...fresh, ...(prev.notifications || [])] }
          : prev;
      });
    }
  }, []);

  const syncPendingGateRequestsOnce = useCallback(async () => {
    if (!residentApi.getAccessToken()) return;
    try {
      const reqPayload = await residentApi.getGatePassRequests(50);
      const rawReqs = Array.isArray(reqPayload?.data?.items)
        ? reqPayload.data.items
        : Array.isArray(reqPayload?.data)
          ? reqPayload.data
          : Array.isArray(reqPayload)
            ? reqPayload
            : [];
      const normalized = rawReqs
        .filter((r) => r.requestType === 'SECURITY_ARRIVAL' || r.source?.application === 'SECURITY')
        .map(normalizeAccessRequestToVisitor)
        .filter(Boolean);

      setData((prev) => ({
        ...prev,
        visitors: normalized
      }));
      applyGateRequestAlerts(normalized);
    } catch {
      // silent catch for reconnect sync
    }
  }, [applyGateRequestAlerts]);

  useEffect(() => {
    loadedScopesRef.current.clear();
    inFlightScopesRef.current.clear();
  }, [activeUserKey]);

  useEffect(() => {
    const token = residentApi.getAccessToken();
    if (!activeUserKey || !token || !routeScope) {
      setIsInitialLoading(false);
      return;
    }

    if (!loadedScopesRef.current.has(routeScope) && routeScope !== 'dashboard') {
      setIsInitialLoading(true);
    }
    refreshBackendData(routeScope);
  }, [activeUserKey, routeScope, refreshBackendData]);

  useEffect(() => {
    const token = residentApi.getAccessToken();
    if (!activeUserKey || !token) return undefined;

    registerResidentPushServiceWorker();
    syncResidentAuthToSw({
      token,
      restBase: residentApi.REST_API_BASE
    });
    subscribeResidentWebPush({
      restBase: residentApi.REST_API_BASE,
      token,
      propertyId: currentUserRef.current?.propertyId || '',
      householdId: currentUserRef.current?.householdId || '',
      flatNumber: currentUserRef.current?.flatNumber || ''
    });

    // Replace periodic polling with authenticated Socket.IO real-time events
    const socket = createResidentGateSocket(token);
    if (!socket) return undefined;

    let hasConnectedOnce = false;
    let wasDisconnected = false;

    const handleVisibility = () => {
      if (socket.connected) {
        socket.emit('app:state', {
          state: document.hidden ? 'background' : 'foreground'
        });
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    const handleConnect = () => {
      if (hasConnectedOnce && wasDisconnected) {
        // Recover any gate pass events missed while disconnected
        syncPendingGateRequestsOnce();
      }
      hasConnectedOnce = true;
      wasDisconnected = false;
    };

    const handleDisconnect = () => {
      wasDisconnected = true;
    };

    const handleNewGatePassRequest = (payload = {}) => {
      const rawReq = payload.request || payload;
      const incoming = normalizeAccessRequestToVisitor(rawReq);
      if (!incoming || !incoming.id) return;

      // Ensure baseline sets are initialized even if socket delivers before initial REST finishes
      if (seenPendingIdsRef.current === null) {
        seenPendingIdsRef.current = new Set();
      }

      const prevRingCount = seenVisitorRingsRef.current[incoming.id] ?? 0;
      const isRingEvent = Boolean(payload.isRing) && incoming.ringCount > prevRingCount;
      const isNewPending = incoming.status === 'Pending' && !seenPendingIdsRef.current.has(incoming.id);

      setData((prev) => {
        const list = Array.isArray(prev.visitors) ? prev.visitors : [];
        const existsIdx = list.findIndex((item) => item.id === incoming.id);
        const nextVisitors =
          existsIdx >= 0
            ? list.map((item, i) => (i === existsIdx ? { ...item, ...incoming } : item))
            : [incoming, ...list];
        return { ...prev, visitors: nextVisitors };
      });

      if (incoming.status === 'Pending') {
        seenPendingIdsRef.current.add(incoming.id);
        if (isNewPending) {
          setDashboardCounts((c) =>
            typeof c.pendingVisitors === 'number'
              ? { ...c, pendingVisitors: c.pendingVisitors + 1 }
              : c
          );
        }
      }
      seenVisitorRingsRef.current[incoming.id] = Math.max(prevRingCount, incoming.ringCount || 0);

      if (isNewPending || isRingEvent) {
        const title = isRingEvent
          ? `Security Gate Ring — ${incoming.name}`
          : `Visitor at ${incoming.gate} — ${incoming.name}`;
        const message = `${incoming.name}${incoming.company ? ` (${incoming.company})` : ''} is waiting at ${incoming.gate} for Flat ${incoming.flatNumber || ''}. Allow or deny entry.`;
        const notifId = isRingEvent
          ? `ring-${incoming.id}-${incoming.ringCount}`
          : `arrival-${incoming.id}`;

        setData((prev) => {
          const existing = new Set((prev.notifications || []).map((n) => n.id));
          if (existing.has(notifId)) return prev;
          return {
            ...prev,
            notifications: [
              {
                id: notifId,
                title,
                message,
                category: 'Visitors',
                link: '/visitors',
                timestamp: incoming.lastRingAt || incoming.arrivedAt || new Date().toISOString(),
                isRead: false
              },
              ...(prev.notifications || [])
            ]
          };
        });

        playDoorbellChime(isRingEvent ? 'ring' : 'arrival');
        setActiveGateAlert({
          visitor: incoming,
          isRing: isRingEvent,
          ringCount: incoming.ringCount,
          triggeredAt: Date.now()
        });
        sendResidentPushNotification({
          title,
          body: message,
          tag: `bee-gate-${incoming.id}`,
          onClick: () => {
            if (window.location.pathname !== '/visitors') {
              window.history.pushState({}, '', '/visitors');
            }
          }
        });
      }
    };

    const handleDecisionEvent = (payload = {}) => {
      const targetId = payload.requestId || payload.publicId;
      if (!targetId) return;
      const nextStatus = payload.decision === 'APPROVED' ? 'Approved' : 'Rejected';

      if (seenPendingIdsRef.current) {
        seenPendingIdsRef.current.delete(targetId);
      }
      setDashboardCounts((c) =>
        typeof c.pendingVisitors === 'number' && c.pendingVisitors > 0
          ? { ...c, pendingVisitors: c.pendingVisitors - 1 }
          : c
      );

      setData((prev) => ({
        ...prev,
        visitors: (prev.visitors || []).map((v) =>
          v.id === targetId || v.accessRequestId === targetId
            ? {
                ...v,
                status: nextStatus,
                passPublicId: payload.passPublicId || v.passPublicId,
                decisionById: payload.approverId || payload.request?.approval?.approverId || v.decisionById,
                decisionBy:
                  payload.approverName ||
                  payload.request?.approval?.approverName ||
                  payload.request?.approval?.approverId ||
                  v.decisionBy,
                decidedAt: payload.decidedAt || payload.request?.approval?.decidedAt || v.decidedAt || new Date().toISOString()
              }
            : v
        )
      }));

      setActiveGateAlert((prev) =>
        prev?.visitor?.id === targetId || prev?.visitor?.accessRequestId === targetId ? null : prev
      );
    };

    const handleMovementEvent = (payload = {}) => {
      const passPublicId = payload.passPublicId;
      if (!passPublicId) return;
      if (payload.event === 'gatePassCheckedIn') {
        const inAt = payload.checkedInAt || payload.pass?.checkedInAt || new Date().toISOString();
        const passObj = payload.pass || {};
        const wasActivePrePass =
          preApprovedPassesRef.current.some((p) => p.id === passPublicId && p.status === 'Active') ||
          String(passObj.sourceApplication || '').toUpperCase() === 'RESIDENCE';
        setPreApprovedPasses((prev) =>
          (prev || []).map((p) =>
            p.id === passPublicId ? { ...p, status: 'Used', checkedInAt: inAt } : p
          )
        );
        if (wasActivePrePass) {
          setDashboardCounts((c) =>
            typeof c.activePasses === 'number' && c.activePasses > 0
              ? { ...c, activePasses: c.activePasses - 1 }
              : c
          );
        }
        setData((prev) => {
          const existing = prev.visitors || [];
          const hasMatch = existing.some((v) => v.passPublicId === passPublicId || v.id === passPublicId);
          if (hasMatch) {
            return {
              ...prev,
              visitors: existing.map((v) =>
                v.passPublicId === passPublicId || v.id === passPublicId
                  ? { ...v, status: 'Completed', checkedInAt: inAt }
                  : v
              )
            };
          }
          const visitedEntry = {
            id: passPublicId,
            accessRequestId: passObj.requestId?.publicId || passPublicId,
            passPublicId,
            name: passObj.visitor?.name || 'Pre-Approved Guest',
            phone: passObj.visitor?.phoneSnapshot || '',
            company: passObj.visitor?.organization || '',
            category: passObj.passType === 'DELIVERY' ? 'Courier' : 'Friends',
            purpose: passObj.visitor?.purpose || 'Gate Pass OTP Entry',
            vehicleNumber: passObj.visitor?.vehicleNumber || '',
            photo: '',
            propertyId: passObj.propertyId,
            apartmentName: passObj.apartmentName || '',
            flatNumber: passObj.flatNumber || '',
            gate: payload.gate || passObj.accessGate || 'Main Gate',
            gateNumber: payload.gate || passObj.accessGate || 'Main Gate',
            arrivedAt: inAt,
            checkedInAt: inAt,
            exitedAt: '',
            status: 'Completed',
            decisionById: '',
            decisionBy: passObj.issuedByName || '',
            decidedAt: passObj.createdAt || inAt,
            residentName: '',
            ringCount: 0,
            lastRingAt: null
          };
          return { ...prev, visitors: [visitedEntry, ...existing] };
        });
      }
      if (payload.event === 'gatePassCheckedOut') {
        const outAt = payload.checkedOutAt || payload.pass?.checkedOutAt || new Date().toISOString();
        setData((prev) => ({
          ...prev,
          visitors: (prev.visitors || []).map((v) =>
            v.passPublicId === passPublicId || v.id === passPublicId
              ? { ...v, status: 'Completed', exitedAt: outAt }
              : v
          )
        }));
      }
    };

    const handleNotificationEvent = (payload = {}) => {
      const title = payload.title || 'Bee Residence Notification';
      const message = payload.message || payload.body || '';
      if (!title && !message) return;
      const notifId = payload.id || payload.relatedId || `sock-${Date.now()}`;
      const isGatePass = payload.isGatePassRing === true || payload.isGatePassRing === 'true';
      setData((prev) => {
        const existing = new Set((prev.notifications || []).map((n) => n.id));
        if (existing.has(notifId)) return prev;
        return {
          ...prev,
          notifications: [
            {
              id: notifId,
              title,
              message,
              category: payload.category || 'Community',
              link: payload.route || payload.url || '/notifications',
              timestamp: payload.createdAt || new Date().toISOString(),
              isRead: false
            },
            ...(prev.notifications || [])
          ]
        };
      });
      if (isGatePass) {
        playDoorbellChime('ring');
      }
      if (typeof document !== 'undefined' && document.hidden) {
        sendResidentPushNotification({
          title,
          body: message,
          tag: notifId,
          onClick: () => {
            const target = payload.url || payload.route || '/notifications';
            if (window.location.pathname !== target) {
              window.history.pushState({}, '', target);
            }
          }
        });
      }
    };

    const handleSwMessage = (event) => {
      if (event?.data?.type === 'BEE_PLAY_GATE_RING') {
        playDoorbellChime('ring');
      }
    };
    if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('newGatePassRequest', handleNewGatePassRequest);
    socket.on('gatePassApproved', handleDecisionEvent);
    socket.on('gatePassRejected', handleDecisionEvent);
    socket.on('gatePassCheckedIn', handleMovementEvent);
    socket.on('gatePassCheckedOut', handleMovementEvent);
    socket.on('notification:new', handleNotificationEvent);

    return () => {
      if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('newGatePassRequest', handleNewGatePassRequest);
      socket.off('gatePassApproved', handleDecisionEvent);
      socket.off('gatePassRejected', handleDecisionEvent);
      socket.off('gatePassCheckedIn', handleMovementEvent);
      socket.off('gatePassCheckedOut', handleMovementEvent);
      socket.off('notification:new', handleNotificationEvent);
      socket.disconnect();
    };
  }, [activeUserKey, syncPendingGateRequestsOnce]);

  // ── Visitor decisions (backed by live REST security-decision API) ───────
  const decideVisitor = useCallback(async (visitorId, decision, note = '', user) => {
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

    const requestId = visitor.accessRequestId || visitor.id;
    const apiDecision =
      decision === 'REJECT' || String(decision).toLowerCase().includes('reject')
        ? 'REJECT'
        : 'APPROVE';
    try {
      await residentApi.decideAccessRequest(requestId, apiDecision);
      setDashboardCounts((c) => ({ ...c, pendingVisitors: null }));
      await refreshBackendData('visitors');
      logActivity(
        user?.name || 'Resident',
        user?.role || 'RESIDENT',
        decision === 'Leave at Gate'
          ? `Instructed security: Leave parcels at gate for ${visitor.name}`
          : `${decision} visitor entry for ${visitor.name}`,
        decision === 'Approved' ? 'user-check' : 'user-x'
      );
      return { success: true, message: `Visitor entry ${decision.toLowerCase()} successfully.` };
    } catch (err) {
      return { success: false, message: err?.message || 'Unable to submit visitor decision to server.' };
    }
  }, [refreshBackendData, logActivity]);

  // ── Service Requests (backed by API) ────────────────────────────────────
  const addServiceRequest = useCallback(async (requestData, currentUser) => {
    if (!residentApi.getAccessToken()) {
      return { success: false, error: 'Please sign in to submit a service request.' };
    }

    try {
      const isCommonArea = requestData.complaintScope === 'Common Area';
      const isOutsideCommon = isCommonArea && requestData.commonAreaType === 'OUTSIDE';
      const userObj = currentUser || JSON.parse(localStorage.getItem('user') || 'null') || {};
      const resolvedApartment = isOutsideCommon
        ? 'Outside Area'
        : (requestData.apartmentName || userObj.apartmentName || 'Bee Hive Residency');
      const resolvedTower = isOutsideCommon
        ? ''
        : (requestData.towerName || requestData.tower || userObj.tower || userObj.blockName || '');
      const result = await residentApi.createServiceRequest({
        sourceRequestId: `RES-SR-${Date.now()}`,
        householdId: userObj.householdId || 'HH-DEFAULT',
        requesterId: userObj.userId || userObj.id || 'RES-USER',
        requesterName: userObj.name || 'Resident',
        location: {
          propertyId: userObj.propertyId || 'PROP-RESIDENCE-01',
          apartmentName: resolvedApartment,
          tower: resolvedTower,
          towerName: resolvedTower,
          flatNumber: isCommonArea ? '' : (userObj.flatNumber || 'A-101'),
          placeName: requestData.placeName || '',
          commonAreaType: isCommonArea ? (requestData.commonAreaType || 'APARTMENT') : ''
        },
        complaintScope: isCommonArea ? 'Common Area' : 'INDIVIDUAL_UNIT',
        commonAreaType: isCommonArea ? (requestData.commonAreaType || 'APARTMENT') : '',
        requiresApproval: isCommonArea,
        title: requestData.title || requestData.category,
        description: requestData.description,
        category: requestData.category,
        urgency: requestData.urgency || requestData.priority || 'Normal',
        priority: requestData.priority || requestData.urgency || 'Normal',
        preferredDate: requestData.preferredDate,
        preferredTimeSlot: requestData.preferredTimeSlot
      });
      await refreshBackendData('services');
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

  const closeServiceRequest = useCallback(async (idOrTicket, reason = '') => {
    try {
      const rawId = typeof idOrTicket === 'object' ? (idOrTicket?.publicId || idOrTicket?.id) : idOrTicket;
      const matched =
        (typeof idOrTicket === 'object' ? idOrTicket : null) ||
        serviceRequests.find((s) => s.id === rawId || s.publicId === rawId || s.caseOrderId === rawId);
      const targetId = matched?.publicId || rawId;
      const caseKey = matched?.caseOrderId || (/^(CO-|MNT-)/i.test(String(rawId || '')) ? rawId : '');
      if (String(targetId).startsWith('SR-') || matched?.publicId) {
        const cleanNote = String(reason || '').trim();
        await residentApi.closeServiceRequest(targetId, cleanNote ? { reason: cleanNote } : {});
      }
      if (caseKey) {
        await residentApi.updateMaintenanceStatus(caseKey, 'Closed').catch(() => {});
      }
      await refreshBackendData('services');
      return { success: true };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, [serviceRequests, refreshBackendData]);

  const reopenServiceRequest = useCallback(async (idOrTicket, reason = '') => {
    try {
      const cleanReason = String(reason || '').trim();
      if (!cleanReason) {
        return { success: false, error: 'Please enter a reason why the work is not done.' };
      }
      const rawId = typeof idOrTicket === 'object' ? (idOrTicket?.publicId || idOrTicket?.id) : idOrTicket;
      const matched =
        (typeof idOrTicket === 'object' ? idOrTicket : null) ||
        serviceRequests.find((s) => s.id === rawId || s.publicId === rawId || s.caseOrderId === rawId);
      const targetId = matched?.publicId || rawId;
      const caseKey = matched?.caseOrderId || (/^(CO-|MNT-)/i.test(String(rawId || '')) ? rawId : '');
      if (String(targetId).startsWith('SR-') || matched?.publicId) {
        await residentApi.reopenServiceRequest(targetId, { reason: cleanReason });
      }
      if (caseKey) {
        await residentApi.updateMaintenanceStatus(caseKey, 'In Progress').catch(() => {});
      }
      await refreshBackendData('services');
      return { success: true };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, [serviceRequests, refreshBackendData]);

  const fetchServiceRequestsPage = useCallback(
    async ({ page = 1, limit = 10, status = 'all', category = 'All Categories', search = '' } = {}) => {
      if (!residentApi.getAccessToken()) {
        return { items: [], pagination: { page: 1, limit, total: 0, totalPages: 1, hasNext: false, hasPrev: false }, statusCounts: null };
      }
      const payload = await residentApi.getServiceRequests(page, limit, { status, category, search });
      const rawItems = Array.isArray(payload?.data?.items)
        ? payload.data.items
        : Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
            ? payload
            : [];
      const sqlByTicket = sqlByTicketRef.current;
      const items = rawItems.map((sr) => normalizeServiceRequestRecord(sr, sqlByTicket));
      const pag = payload?.meta?.pagination || {};
      const pagination = {
        page: Number(pag.page || page || 1),
        limit: Number(pag.limit || limit || 10),
        total: Number(pag.total ?? items.length),
        totalPages: Number(pag.totalPages || Math.max(1, Math.ceil((pag.total ?? items.length) / limit))),
        hasNext: Boolean(pag.hasNext ?? (Number(pag.page || page) < Number(pag.totalPages || 1))),
        hasPrev: Boolean(pag.hasPrev ?? (Number(pag.page || page) > 1))
      };
      if (payload?.meta?.statusCounts) {
        setServiceStatusCounts(payload.meta.statusCounts);
      }
      return {
        items,
        pagination,
        statusCounts: payload?.meta?.statusCounts || null
      };
    },
    []
  );

  const refreshServiceRequestDetails = useCallback(async (id) => {
    if (!id || !residentApi.getAccessToken()) return null;
    try {
      const payload = await residentApi.getServiceRequestById(id);
      const raw = payload?.data || payload;
      if (!raw || typeof raw !== 'object') return null;
      const normalized = normalizeServiceRequestRecord(raw, sqlByTicketRef.current);
      setServiceRequests((prev) =>
        prev.map((item) =>
          item.id === normalized.id || item.publicId === normalized.publicId
            ? { ...item, ...normalized }
            : item
        )
      );
      return normalized;
    } catch {
      return null;
    }
  }, []);

  // ── Gate passes (backed by API) ─────────────────────────────────────────
  const createPassRequest = useCallback(async (passData) => {
    try {
      const hh = dataRef.current.household || {};
      const cat = String(passData.category || 'Guest / Family');
      const requestType = cat.toLowerCase().includes('delivery') || cat.toLowerCase().includes('courier')
        ? 'DELIVERY'
        : cat.toLowerCase().includes('contractor')
          ? 'CONTRACTOR'
          : 'RESIDENT_GUEST';
      const expectedDate = passData.expectedDate || new Date().toISOString().slice(0, 10);
      const validFrom = new Date(`${expectedDate}T00:00:00`).toISOString();
      const validUntil = new Date(`${expectedDate}T23:59:59`).toISOString();

      const requestBody = passData.visitor
        ? passData
        : {
            requestType,
            propertyId: String(hh.propertyId || currentUser?.propertyId || '6'),
            householdId: hh.householdId || currentUser?.householdId || undefined,
            flatNumber: hh.flatNumber || currentUser?.flatNumber || '101',
            visitor: {
              name: passData.guestName || 'Guest',
              phone: passData.guestPhone || '',
              vehicleNumber: passData.vehicleNumber || '',
              purpose: cat
            },
            validFrom,
            validUntil,
            accessGate: 'Main Gate'
          };

      const result = await residentApi.createGatePassRequest(requestBody);
      const resData = result?.data ?? result ?? {};
      const issued = resData.issuedPass || resData;
      const passId = issued?.publicId || issued?.id || generateId('GP');
      const qrPayload = issued?.qrPayload || (issued?.token ? JSON.stringify({ passId, token: issued.token, otp: issued.otp }) : passId);
      if (issued?.otp || issued?.token) {
        savePassSecret(passId, {
          otp: issued.otp || '',
          token: issued.token || '',
          qrPayload
        });
      }
      await refreshBackendData('visitors');
      return {
        success: true,
        id: passId,
        guestName: passData.guestName || issued?.visitor?.name || 'Guest',
        otp: issued?.otp || '',
        token: issued?.token || '',
        qrPayload,
        status: 'Active',
        pass: issued
      };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, [currentUser, refreshBackendData]);

  const revokePass = useCallback(async (passId) => {
    try {
      await residentApi.revokeGatePass(passId);
      await refreshBackendData('visitors');
      return { success: true };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, [refreshBackendData]);

  const approvePassRequest = useCallback(async (id, body = {}) => {
    try {
      await residentApi.approveGatePassRequest(id, body);
      await refreshBackendData('visitors');
      return { success: true };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, [refreshBackendData]);

  const rejectPassRequest = useCallback(async (id, body = {}) => {
    try {
      await residentApi.rejectGatePassRequest(id, body);
      await refreshBackendData('visitors');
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

  const addFamilyMember = useCallback(async (memberData, userArg) => {
    try {
      const hh = dataRef.current.household || {};
      const actor = userArg || currentUser || {};
      const propertyId = actor.propertyId || hh.propertyId || '1';
      const householdId = actor.householdId || hh.householdId || '';
      const flatId =
        actor.flatId ||
        hh.flatId ||
        (String(householdId).startsWith('flat-') ? String(householdId).slice(5) : '') ||
        '';
      const flatNumber = actor.flatNumber || hh.flatNumber || '101';

      const payload = await residentApi.createResident(propertyId, {
        flatId: flatId || undefined,
        flatNumber,
        residentType: memberData.relationship || 'Member',
        fullName: memberData.name,
        phone: memberData.phone || '',
        email: memberData.email || null,
        tenancyId: actor.isTemporaryOwner && actor.activeTenancyId ? String(actor.activeTenancyId) : null
      });
      const r = payload?.data ?? payload;
      const rel = r?.residentType || memberData.relationship || 'Member';
      const normalized = {
        ...memberData,
        id: r?.id || generateId('MEM'),
        name: r?.fullName || memberData.name,
        phone: r?.phone || memberData.phone || '',
        email: r?.email || memberData.email || '',
        relationship: rel,
        flatId: r?.flatId || flatId,
        flatNumber: r?.flatNumber || flatNumber
      };
      setData((prev) => ({ ...prev, members: [...prev.members, normalized] }));
      await refreshBackendData('family');
      return { success: true, member: normalized };
    } catch (err) {
      return { success: false, error: err?.message || 'Unable to add family member.' };
    }
  }, [currentUser, refreshBackendData]);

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

  const submitTenantRequest = useCallback(async (tenantForm, userArg) => {
    try {
      const hh = dataRef.current.household || {};
      const actor = userArg || currentUser || {};
      const propertyId = actor.propertyId || hh.propertyId || '1';
      const householdId = actor.householdId || hh.householdId || '';
      const flatId =
        actor.flatId ||
        hh.flatId ||
        (String(householdId).startsWith('flat-') ? String(householdId).slice(5) : '') ||
        '';
      const flatNumber = actor.flatNumber || hh.flatNumber || '101';

      const payload = await residentApi.requestFlatTenancy(propertyId, {
        propertyId,
        flatId,
        flatNumber,
        ownerUserId: String(actor.userId || actor.id || ''),
        ownerName: actor.name || 'Flat Owner',
        ownerPhone: actor.phone || '',
        actionType: tenantForm.actionType || 'ADD_TENANT',
        previousTenancyId: tenantForm.previousTenancyId ? Number(tenantForm.previousTenancyId) : null,
        tenantName: tenantForm.tenantName || '',
        tenantPhone: tenantForm.tenantPhone || '',
        tenantEmail: tenantForm.tenantEmail || null,
        leaseStartDate: tenantForm.leaseStartDate || null,
        leaseEndDate: tenantForm.leaseEndDate || null,
        notes: tenantForm.notes || null
      });
      await refreshBackendData('profile');
      return { success: true, tenancy: payload?.data ?? payload };
    } catch (err) {
      return { success: false, error: err?.message || 'Unable to submit tenant update request.' };
    }
  }, [currentUser, refreshBackendData]);

  const bookAmenity = useCallback(async (bookingData, actorUser) => {
    try {
      const actor = actorUser || currentUser || {};
      const payload = await residentApi.createAmenityBooking({
        amenityId: bookingData.amenityId,
        amenityName: bookingData.amenityName || '',
        propertyId: String(actor.propertyId || dataRef.current.household?.propertyId || '6'),
        flatNumber: String(actor.flatNumber || dataRef.current.household?.flatNumber || '101'),
        residentName: String(actor.name || bookingData.residentName || 'Resident'),
        residentPhone: String(actor.phone || ''),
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
        amenityName: b?.amenityName || bookingData.amenityName || 'Event Venue',
        date: b?.bookingDate || bookingData.date,
        slot: b?.timeSlot || bookingData.slot,
        status: b?.status || 'Pending'
      };
      setData((prev) => ({ ...prev, amenityBookings: [normalized, ...prev.amenityBookings] }));
      return { success: true, booking: normalized };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }, [currentUser]);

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

  const resolvedVisitors = useMemo(() => {
    const memberNameById = {};
    if (currentUser?.id && currentUser?.name) {
      memberNameById[String(currentUser.id)] = currentUser.name;
    }
    if (currentUser?.userId && currentUser?.name) {
      memberNameById[String(currentUser.userId)] = currentUser.name;
    }
    (data.members || []).forEach((m) => {
      if (m?.id && m?.name) memberNameById[String(m.id)] = m.name;
      if (m?.userId && m?.name) memberNameById[String(m.userId)] = m.name;
    });

    return (data.visitors || []).map((v) => {
      const rawBy = String(v.decisionBy || '').trim();
      const rawId = String(v.decisionById || '').trim();
      const isNumericOnly = (val) => /^\d+$/.test(val);

      let resolvedName = rawBy;
      if (!resolvedName || isNumericOnly(resolvedName)) {
        const lookupKey = isNumericOnly(resolvedName) ? resolvedName : rawId;
        if (lookupKey && memberNameById[lookupKey]) {
          resolvedName = memberNameById[lookupKey];
        } else if (v.residentName && !isNumericOnly(v.residentName)) {
          resolvedName = v.residentName;
        } else {
          resolvedName = 'Resident';
        }
      }

      return resolvedName === v.decisionBy ? v : { ...v, decisionBy: resolvedName };
    });
  }, [data.visitors, data.members, currentUser]);

  const contextValue = {
    // Backend-backed
    serviceRequests,
    setServiceRequests,
    servicePagination,
    serviceStatusCounts,
    serviceDataVersion,
    fetchServiceRequestsPage,
    refreshServiceRequestDetails,
    preApprovedPasses,
    setPreApprovedPasses,
    flatTenancies,
    submitTenantRequest,
    isLoadingBackend,
    isInitialLoading,
    isDashboardCoreLoading,
    isDashboardSecondaryLoading,
    refreshBackendData,
    addServiceRequest,
    closeServiceRequest,
    reopenServiceRequest,
    createPassRequest,
    revokePass,
    approvePassRequest,
    rejectPassRequest,
    activeGateAlert,
    dismissGateAlert: () => setActiveGateAlert(null),

    // Derived counters
    pendingVisitorsCount:
      typeof dashboardCounts.pendingVisitors === 'number' && activeRouteScopeRef.current === 'dashboard'
        ? dashboardCounts.pendingVisitors
        : resolvedVisitors.filter((v) => v.status === 'Pending').length,
    activeServicesCount:
      serviceStatusCounts && typeof serviceStatusCounts.active === 'number'
        ? serviceStatusCounts.active
        : typeof dashboardCounts.activeServices === 'number'
          ? dashboardCounts.activeServices
          : serviceRequests.filter((s) => !['Closed', 'Resolved', 'Completed', 'Cancelled', 'CLOSED', 'RESOLVED', 'CANCELLED'].includes(s.status)).length,
    activePassesCount:
      typeof dashboardCounts.activePasses === 'number' && activeRouteScopeRef.current === 'dashboard'
        ? dashboardCounts.activePasses
        : preApprovedPasses.filter((p) => !['REVOKED', 'EXPIRED', 'USED'].includes(p.status)).length,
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
    visitors: resolvedVisitors,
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
