import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import MobileNav from './MobileNav';
import residentApi from '../../services/residentApi';
import { useAuth } from '../../context/AuthContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useToast } from '../../context/ToastContext';
import { submitVisitorDecision } from '../../utils/visitorActions';
import {
  getResidentPushPermission,
  playDoorbellChime,
  requestResidentPushPermission
} from '../../utils/gateNotifications';
import { ShimmerCards, ShimmerDashboard, useCappedShimmer } from '../common/Shimmer';
import { ShieldAlert, Settings, BellRing, Check, X, ShieldCheck } from 'lucide-react';

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [decidingAlert, setDecidingAlert] = useState(false);
  const [pushPerm, setPushPerm] = useState(() => getResidentPushPermission());
  const [pushBannerDismissed, setPushBannerDismissed] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);
  const { currentUser } = useAuth();
  const { activeGateAlert, dismissGateAlert, decideVisitor, isInitialLoading } = useHousehold();
  const showShimmer = useCappedShimmer(isInitialLoading, 3000);
  const { addToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onPermChange = (e) => {
      if (e?.detail) setPushPerm(e.detail);
      else setPushPerm(getResidentPushPermission());
    };
    window.addEventListener('bee:push-perm-updated', onPermChange);
    return () => window.removeEventListener('bee:push-perm-updated', onPermChange);
  }, []);

  const handleEnableBackgroundPush = async () => {
    if (enablingPush) return;
    setEnablingPush(true);
    try {
      const perm = await requestResidentPushPermission({
        restBase: residentApi.REST_API_BASE,
        token: residentApi.getAccessToken(),
        propertyId: currentUser?.propertyId || '',
        householdId: currentUser?.householdId || '',
        flatNumber: currentUser?.flatNumber || ''
      });
      setPushPerm(perm);
      window.dispatchEvent(new CustomEvent('bee:push-perm-updated', { detail: perm }));
      if (perm === 'granted') {
        addToast?.('Background Gate Push Notifications enabled!', 'success');
      } else if (perm === 'denied') {
        addToast?.('Notification permission blocked in browser settings.', 'warning');
      }
    } finally {
      setEnablingPush(false);
    }
  };

  const isPrivacyRestricted = Boolean(currentUser?.isOwnerPrivacyRestricted) && location.pathname !== '/profile';

  const handleAlertDecision = async (decision) => {
    if (!activeGateAlert?.visitor || decidingAlert) return;
    setDecidingAlert(true);
    try {
      await submitVisitorDecision({
        visitor: activeGateAlert.visitor,
        decision,
        currentUser,
        decideVisitor,
        addToast
      });
      if (decision === 'Approved') {
        playDoorbellChime('approved');
      }
      dismissGateAlert();
    } finally {
      setDecidingAlert(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-x-hidden flex bg-gradient-to-br from-blue-50/70 via-slate-50/50 to-sky-50/60 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* Decorative ambient glassmorphism light orbs */}
      <div className="fixed -top-32 -left-32 w-96 h-96 bg-blue-400/15 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed top-1/3 -right-32 w-[30rem] h-[30rem] bg-sky-300/20 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed -bottom-32 left-1/4 w-[28rem] h-[28rem] bg-indigo-300/15 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Sidebar for desktop & mobile drawer */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main app shell with fixed distance from sidebar across all resolutions & zoom levels */}
      <div className="flex-1 lg:pl-[276px] flex flex-col min-w-0">
        <Navbar />

        <main className="flex-1 px-3 sm:px-4 lg:pl-4 lg:pr-5 xl:pl-5 xl:pr-6 pt-2 sm:pt-2.5 pb-24 sm:pb-6 lg:pb-10 w-full">
          {!isPrivacyRestricted && pushPerm === 'default' && !pushBannerDismissed && (
            <div className="mb-3 rounded-2xl glass-card border border-blue-200/80 bg-blue-50/75 dark:bg-slate-900/70 px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    Enable Background Gate Push Alerts
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                    Receive visitor &amp; delivery gate pass alerts on your phone even when the app is closed.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={enablingPush}
                  onClick={handleEnableBackgroundPush}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  {enablingPush ? 'Enabling...' : 'Allow'}
                </button>
                <button
                  type="button"
                  onClick={() => setPushBannerDismissed(true)}
                  className="w-7 h-7 rounded-lg text-slate-500 hover:bg-slate-200/60 flex items-center justify-center cursor-pointer"
                  aria-label="Dismiss push prompt"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
          {isPrivacyRestricted ? (
            <div className="max-w-xl mx-auto mt-8 p-6 rounded-3xl glass-card border border-amber-200/80 shadow-glass text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Flat Currently Occupied by Approved Tenant
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                For tenant privacy, all service requests, visitor approvals, gate passes, vehicles, and household activity for{' '}
                <span className="font-semibold">Flat {currentUser?.flatNumber}</span> are temporarily managed exclusively by{' '}
                <span className="font-semibold text-blue-700 dark:text-sky-300">{currentUser?.activeTenantName || 'the approved tenant'}</span>.
              </p>
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm cursor-pointer transition-colors"
              >
                <Settings className="w-4 h-4" />
                <span>Manage Tenant in Profile &amp; Settings</span>
              </button>
            </div>
          ) : showShimmer ? (
            location.pathname === '/dashboard' ? (
              <ShimmerDashboard kpiCount={5} cardCount={3} />
            ) : (
              <ShimmerCards count={4} withImage={location.pathname === '/club-access'} />
            )
          ) : (
            <Outlet />
          )}
        </main>

        {/* Mobile bottom nav dock */}
        <MobileNav onOpenMenu={() => setSidebarOpen(true)} />
      </div>

      {/* Live Gate Ring / Visitor Arrival Notification Popup (Allow / Deny directly) */}
      {!isPrivacyRestricted && activeGateAlert?.visitor?.status === 'Pending' && (
        <div className="fixed bottom-20 sm:bottom-6 right-3 left-3 sm:left-auto sm:w-[390px] z-50 rounded-3xl glass-modal border border-blue-200/90 p-4 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/25">
                <BellRing className="w-5 h-5 animate-bounce" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  {activeGateAlert.isRing ? 'Security Gate Ringing' : 'Visitor at Gate'}
                </p>
                <p className="text-sm font-bold text-slate-900 truncate">
                  {activeGateAlert.visitor.name}
                  {activeGateAlert.visitor.company ? ` (${activeGateAlert.visitor.company})` : ''}
                </p>
                <p className="text-[11px] text-slate-600 truncate">
                  {activeGateAlert.visitor.gate || 'Main Gate'}
                  {activeGateAlert.visitor.flatNumber ? ` • Flat ${activeGateAlert.visitor.flatNumber}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissGateAlert}
              className="w-7 h-7 rounded-full bg-slate-100/90 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Dismiss alert"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              disabled={decidingAlert}
              onClick={() => handleAlertDecision('Approved')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>{decidingAlert ? 'Allowing...' : 'Allow Gate Pass'}</span>
            </button>
            <button
              type="button"
              disabled={decidingAlert}
              onClick={() => handleAlertDecision('Rejected')}
              className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-60 text-rose-700 text-xs font-bold cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Deny</span>
            </button>
            <button
              type="button"
              onClick={() => {
                dismissGateAlert();
                navigate('/visitors');
              }}
              className="inline-flex items-center justify-center w-9 h-9 rounded-2xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 cursor-pointer transition-colors"
              title="Open Visitors"
              aria-label="Open Visitors"
            >
              <ShieldCheck className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
