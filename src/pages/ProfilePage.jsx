import React, { useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import ImagePreviewModal from '../components/common/ImagePreviewModal';
import ProfileAvatar from '../components/common/ProfileAvatar';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { useToast } from '../context/ToastContext';
import { sanitizeTenDigitPhone, isValidTenDigitPhone } from '../utils/formatters';
import {
  User,
  Phone,
  Mail,
  Building,
  Bell,
  PhoneCall,
  ShieldAlert,
  LogOut,
  Check,
  ShieldCheck,
  UserPlus,
  UserMinus,
  RefreshCw,
  KeyRound,
  Calendar,
  Clock,
  Pencil
} from 'lucide-react';

export default function ProfilePage() {
  const { currentUser, isHead, updateProfile, logout } = useAuth();
  const { household, flatTenancies = [], submitTenantRequest } = useHousehold();
  const { addToast } = useToast();
  const [isImageOpen, setIsImageOpen] = useState(false);

  const activeTenant = flatTenancies.find((t) => t.status === 'Approved' && t.isCurrentOccupant);
  const pendingTenancy = flatTenancies.find((t) => t.status === 'Pending');
  const orderedTenancies = [...flatTenancies].sort((a, b) => {
    const timeDiff = new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    if (timeDiff !== 0) return timeDiff;
    return Number(b.id || 0) - Number(a.id || 0);
  });
  const [tenantMode, setTenantMode] = useState('');
  const [showAllTenancies, setShowAllTenancies] = useState(false);
  const [tenantSubmitting, setTenantSubmitting] = useState(false);
  const [tenantForm, setTenantForm] = useState({
    tenantName: '',
    tenantPhone: '',
    tenantEmail: '',
    leaseStartDate: '',
    leaseEndDate: '',
    notes: ''
  });

  const handleTenantSubmit = async (e) => {
    e.preventDefault();
    if (tenantMode !== 'REMOVE_TENANT') {
      if (!tenantForm.tenantName.trim()) {
        addToast({ title: 'Name Required', message: 'Please enter the tenant full name.', type: 'error' });
        return;
      }
      if (!isValidTenDigitPhone(tenantForm.tenantPhone)) {
        addToast({ title: 'Phone Required', message: 'Please enter a valid 10-digit tenant mobile number.', type: 'error' });
        return;
      }
    }

    setTenantSubmitting(true);
    try {
      const res = await submitTenantRequest({
        ...tenantForm,
        actionType: tenantMode,
        previousTenancyId: activeTenant?.id || null,
        tenantName: tenantMode === 'REMOVE_TENANT' ? (activeTenant?.tenantName || 'Former Tenant') : tenantForm.tenantName.trim(),
        tenantPhone: tenantMode === 'REMOVE_TENANT' ? (activeTenant?.tenantPhone || '') : tenantForm.tenantPhone.trim(),
        tenantEmail: tenantMode === 'REMOVE_TENANT' ? (activeTenant?.tenantEmail || null) : (tenantForm.tenantEmail.trim() || null)
      }, currentUser);

      if (!res?.success) {
        addToast({ title: 'Tenant Request Failed', message: res?.error || 'Could not process tenant update.', type: 'error' });
        return;
      }

      addToast({
        title:
          tenantMode === 'REMOVE_TENANT'
            ? 'Previous Tenant Removed'
            : tenantMode === 'REPLACE_TENANT'
              ? 'Tenant Replaced'
              : 'Tenant Added',
        message:
          tenantMode === 'REMOVE_TENANT'
            ? 'Previous tenant access was revoked and full flat access returned to the owner.'
            : 'Tenant added directly and activated immediately. All flat requests & access transferred to the tenant.',
        type: 'success'
      });
      setTenantForm({ tenantName: '', tenantPhone: '', tenantEmail: '', leaseStartDate: '', leaseEndDate: '', notes: '' });
      setTenantMode('');
    } finally {
      setTenantSubmitting(false);
    }
  };

  const avatarUrl = typeof currentUser?.avatar === 'string' ? currentUser.avatar.trim() : '';

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: currentUser?.name || '',
    phone: sanitizeTenDigitPhone(currentUser?.phone, true),
    email: currentUser?.email || ''
  });

  const [notificationsPrefs, setNotificationsPrefs] = useState({
    visitorArrivals: true,
    serviceStatus: true,
    communityBroadcasts: true,
    whatsappAlerts: true,
    smsAlerts: false
  });

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!isValidTenDigitPhone(profileForm.phone)) {
      addToast({
        title: 'Invalid Mobile Number',
        message: 'Please enter a valid 10-digit mobile number.',
        type: 'error'
      });
      return;
    }
    setProfileSubmitting(true);
    try {
      await Promise.resolve(
        updateProfile({
          ...profileForm,
          phone: sanitizeTenDigitPhone(profileForm.phone)
        })
      );
      await new Promise((resolve) => setTimeout(resolve, 220));
      setIsEditingProfile(false);
      addToast({
        title: 'Profile Saved',
        message: 'Your personal information has been updated.',
        type: 'success'
      });
    } finally {
      setProfileSubmitting(false);
    }
  };

  const handleTogglePref = (key) => {
    setNotificationsPrefs((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      addToast({
        title: 'Preferences Updated',
        message: 'Notification settings have been saved.',
        type: 'info'
      });
      return updated;
    });
  };

  return (
    <div className="space-y-4 sm:space-y-5 max-w-5xl">
      <PageHeader
        title="Profile & Apartment Settings"
      />

      {/* Top Profile Summary Card */}
      <div className="p-4 sm:p-6 rounded-3xl glass-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6 shadow-glass">
        <div className="flex items-center gap-3.5 sm:gap-4">
          {avatarUrl ? (
            <button
              type="button"
              onClick={() => setIsImageOpen(true)}
              title="View Full Photo"
              aria-label={`View full photo of ${currentUser?.name || 'Resident'}`}
              className="rounded-2xl overflow-hidden ring-4 ring-blue-100 shadow-xs shrink-0 cursor-zoom-in hover:opacity-90 active:scale-95 transition-all"
            >
              <ProfileAvatar
                src={avatarUrl}
                name={currentUser?.name || 'Resident'}
                sizeClass="w-16 h-16 sm:w-20 sm:h-20"
                roundedClass="rounded-2xl"
                textClass="text-2xl sm:text-3xl font-bold"
                className="block"
              />
            </button>
          ) : (
            <div className="rounded-2xl overflow-hidden ring-4 ring-blue-100 shadow-xs shrink-0">
              <ProfileAvatar
                src=""
                name={currentUser?.name || 'Resident'}
                sizeClass="w-16 h-16 sm:w-20 sm:h-20"
                roundedClass="rounded-2xl"
                textClass="text-2xl sm:text-3xl font-bold"
              />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black text-blue-950">{currentUser?.name}</h2>
              <Badge variant={isHead ? 'primary' : 'neutral'} size="sm">
                {isHead ? 'Household Head' : 'Household Member'}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {household?.tower || currentUser?.tower || 'Tower A'} • Flat {household?.flatNumber || currentUser?.flatNumber || 'Unit'} • {household?.apartmentName || currentUser?.propertyName || 'Bee Property'}
            </p>
            <p className="text-[11px] text-slate-400 mt-1 font-medium">
              Move-in Date: {currentUser?.moveInDate || '15 Apr 2023'}
            </p>
          </div>
        </div>

        <Button variant="danger" size="md" icon={LogOut} onClick={logout} className="w-full sm:w-auto">
          Sign Out
        </Button>
      </div>

      {/* Personal Details Form */}
      <div className="glass-card rounded-3xl p-4 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-xs font-black text-blue-950 uppercase tracking-wider flex items-center gap-2">
              <User className="w-4 h-4 text-blue-600" />
              <span>Personal Information</span>
            </h3>
            {!isEditingProfile && (
              <button
                type="button"
                onClick={() => {
                  setProfileForm({
                    name: currentUser?.name || '',
                    phone: sanitizeTenDigitPhone(currentUser?.phone, true),
                    email: currentUser?.email || ''
                  });
                  setIsEditingProfile(true);
                }}
                aria-label="Edit personal information"
                title="Edit personal information"
                className="p-2 rounded-xl bg-white/80 hover:bg-blue-50 text-blue-600 border border-blue-200/70 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-3.5 sm:space-y-4">
            <div>
              <label className="block text-xs font-bold text-blue-950 mb-1">
                Full Name
              </label>
              <input
                type="text"
                disabled={!isEditingProfile}
                value={isEditingProfile ? profileForm.name : (currentUser?.name || profileForm.name)}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className={`w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl focus:outline-none ${
                  !isEditingProfile ? 'opacity-80 cursor-not-allowed bg-slate-50/70' : ''
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-blue-950 mb-1">
                Mobile Number
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                disabled={!isEditingProfile}
                value={isEditingProfile ? profileForm.phone : (currentUser?.phone || profileForm.phone)}
                onChange={(e) => setProfileForm({ ...profileForm, phone: sanitizeTenDigitPhone(e.target.value) })}
                placeholder="10-digit mobile number"
                className={`w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl focus:outline-none font-mono ${
                  !isEditingProfile ? 'opacity-80 cursor-not-allowed bg-slate-50/70' : ''
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-blue-950 mb-1">
                Email Address
              </label>
              <input
                type="email"
                disabled={!isEditingProfile}
                value={isEditingProfile ? profileForm.email : (currentUser?.email || profileForm.email)}
                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                className={`w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl focus:outline-none ${
                  !isEditingProfile ? 'opacity-80 cursor-not-allowed bg-slate-50/70' : ''
                }`}
              />
            </div>

            {isEditingProfile && (
              <div className="flex flex-col sm:flex-row gap-2">
                <Button variant="primary" size="md" type="submit" loading={profileSubmitting} className="w-full sm:w-auto">
                  Update
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  disabled={profileSubmitting}
                  onClick={() => {
                    setProfileForm({
                      name: currentUser?.name || '',
                      phone: sanitizeTenDigitPhone(currentUser?.phone, true),
                      email: currentUser?.email || ''
                    });
                    setIsEditingProfile(false);
                  }}
                  className="w-full sm:w-auto"
                >
                  Cancel
                </Button>
              </div>
            )}
          </form>
      </div>

      {/* Notification Preferences */}
      <div className="glass-card rounded-3xl p-4 sm:p-6 shadow-xs">
        <h3 className="text-xs font-black text-blue-950 uppercase tracking-wider mb-4 flex items-center gap-2">
          <Bell className="w-4 h-4 text-blue-600" />
          <span>Resident Notification Preferences</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-xs">
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/80 border border-blue-100 shadow-xs">
            <div>
              <p className="font-bold text-blue-950">Visitor Arrival Notifications</p>
              <p className="text-[11px] text-slate-500">Alerts when guests/couriers reach gate</p>
            </div>
            <input
              type="checkbox"
              checked={notificationsPrefs.visitorArrivals}
              onChange={() => handleTogglePref('visitorArrivals')}
              className="w-4 h-4 text-blue-600 rounded cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/80 border border-blue-100 shadow-xs">
            <div>
              <p className="font-bold text-blue-950">Service Request Updates</p>
              <p className="text-[11px] text-slate-500">Technician schedule & completion alerts</p>
            </div>
            <input
              type="checkbox"
              checked={notificationsPrefs.serviceStatus}
              onChange={() => handleTogglePref('serviceStatus')}
              className="w-4 h-4 text-blue-600 rounded cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/80 border border-blue-100 shadow-xs">
            <div>
              <p className="font-bold text-blue-950">Community & Maintenance Notices</p>
              <p className="text-[11px] text-slate-500">Water cutoff, power, and AGM announcements</p>
            </div>
            <input
              type="checkbox"
              checked={notificationsPrefs.communityBroadcasts}
              onChange={() => handleTogglePref('communityBroadcasts')}
              className="w-4 h-4 text-blue-600 rounded cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/80 border border-blue-100 shadow-xs">
            <div>
              <p className="font-bold text-blue-950">WhatsApp Instant Alerts</p>
              <p className="text-[11px] text-slate-500">Receive entry OTPs & passes via WhatsApp</p>
            </div>
            <input
              type="checkbox"
              checked={notificationsPrefs.whatsappAlerts}
              onChange={() => handleTogglePref('whatsappAlerts')}
              className="w-4 h-4 text-blue-600 rounded cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Flat Tenant Management (Settings Option: Add New Tenant / Replace Old Tenant / Remove Old Tenant) */}
      <div className="glass-card rounded-3xl p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-black text-blue-950 uppercase tracking-wider flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-blue-600" />
            <span>Flat Tenant Settings &amp; Handover</span>
          </h3>
          <Badge
            variant={
              currentUser?.isTemporaryOwner
                ? 'info'
                : activeTenant
                  ? 'gold'
                  : pendingTenancy
                    ? 'primary'
                    : 'success'
            }
            size="sm"
          >
            {currentUser?.isTemporaryOwner
              ? 'Active Temporary Owner (Tenant)'
              : activeTenant
                ? `Occupied by Tenant: ${activeTenant.tenantName}`
                : pendingTenancy
                  ? `Pending RWA Approval: ${pendingTenancy.tenantName}`
                  : 'Owner-Occupied'}
          </Badge>
        </div>

        {currentUser?.isTemporaryOwner ? (
          <div className="p-4 rounded-2xl bg-sky-50/80 border border-sky-200 text-xs text-sky-950 space-y-1">
            <p className="font-bold">You are the Active Temporary Owner of Flat {household?.flatNumber || currentUser?.flatNumber}.</p>
            <p className="text-slate-600">
              All service requests, gate passes, visitor approvals, vehicles, and household controls for this flat are active solely under your tenant account for privacy.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
        

            {/* Option Page / Mode Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setTenantMode((prev) => (prev === 'ADD_TENANT' ? '' : 'ADD_TENANT'))}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  tenantMode === 'ADD_TENANT'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white/75 text-slate-700 border-blue-200/70 hover:bg-blue-50'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                <span>Add New Tenant</span>
              </button>

              <button
                type="button"
                disabled={!activeTenant}
                onClick={() => setTenantMode((prev) => (prev === 'REPLACE_TENANT' ? '' : 'REPLACE_TENANT'))}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                  !activeTenant
                    ? 'opacity-45 cursor-not-allowed bg-slate-100 text-slate-400 border-slate-200'
                    : tenantMode === 'REPLACE_TENANT'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs cursor-pointer'
                      : 'bg-white/75 text-slate-700 border-blue-200/70 hover:bg-blue-50 cursor-pointer'
                }`}
              >
                <RefreshCw className="w-4 h-4" />
                <span>Replace Old Tenant</span>
              </button>

              <button
                type="button"
                disabled={!activeTenant}
                onClick={() => setTenantMode((prev) => (prev === 'REMOVE_TENANT' ? '' : 'REMOVE_TENANT'))}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                  !activeTenant
                    ? 'opacity-45 cursor-not-allowed bg-slate-100 text-slate-400 border-slate-200'
                    : tenantMode === 'REMOVE_TENANT'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-xs cursor-pointer'
                      : 'bg-white/75 text-rose-700 border-rose-200/70 hover:bg-rose-50 cursor-pointer'
                }`}
              >
                <UserMinus className="w-4 h-4" />
                <span>Remove Old Tenant</span>
              </button>
            </div>

            {tenantMode && (
              <form onSubmit={handleTenantSubmit} className="space-y-3 p-4 rounded-2xl bg-white/70 border border-blue-100">
              {tenantMode === 'REMOVE_TENANT' ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-700">
                    Removing <span className="font-bold">{activeTenant?.tenantName}</span> immediately vacates their tenancy, disables their tenant portal login for this flat, and restores full flat access back to you (the Flat Owner).
                  </p>
                  <input
                    type="text"
                    value={tenantForm.notes}
                    onChange={(e) => setTenantForm({ ...tenantForm, notes: e.target.value })}
                    placeholder="Reason for removing tenant / move-out notes"
                    className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                  />
                  <Button variant="danger" size="md" type="submit" loading={tenantSubmitting}>
                    Confirm Remove Old Tenant
                  </Button>
                </div>
              ) : (
                <>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-blue-950 mb-1">
                        New Tenant Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={tenantForm.tenantName}
                        onChange={(e) => setTenantForm({ ...tenantForm, tenantName: e.target.value })}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-blue-950 mb-1">
                        Tenant Phone <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={tenantForm.tenantPhone}
                        onChange={(e) => setTenantForm({ ...tenantForm, tenantPhone: sanitizeTenDigitPhone(e.target.value) })}
                        placeholder="10-digit mobile number"
                        className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-blue-950 mb-1">
                        Tenant Email
                      </label>
                      <input
                        type="email"
                        value={tenantForm.tenantEmail}
                        onChange={(e) => setTenantForm({ ...tenantForm, tenantEmail: e.target.value })}
                        placeholder="tenant@example.com"
                        className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-blue-950 mb-1">
                        Lease Start Date
                      </label>
                      <input
                        type="date"
                        value={tenantForm.leaseStartDate}
                        onChange={(e) => setTenantForm({ ...tenantForm, leaseStartDate: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-blue-950 mb-1">
                        Lease End Date
                      </label>
                      <input
                        type="date"
                        value={tenantForm.leaseEndDate}
                        onChange={(e) => setTenantForm({ ...tenantForm, leaseEndDate: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-blue-950 mb-1">
                        Agreement / Tenant Notes
                      </label>
                      <input
                        type="text"
                        value={tenantForm.notes}
                        onChange={(e) => setTenantForm({ ...tenantForm, notes: e.target.value })}
                        placeholder="e.g. 11-month lease verified"
                        className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button variant="primary" size="md" type="submit" loading={tenantSubmitting}>
                      {tenantMode === 'REPLACE_TENANT' ? 'Replace Tenant Immediately' : 'Add New Tenant'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      type="button"
                      onClick={() => setTenantMode('')}
                    >
                      Cancel
                    </Button>
                  </div>
                </>
              )}
              </form>
            )}

            {orderedTenancies.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Tenancy Requests &amp; History (Flat {household?.flatNumber || currentUser?.flatNumber})</span>
                  </p>
                  {orderedTenancies.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setShowAllTenancies((prev) => !prev)}
                      className="text-[11px] font-bold text-blue-600 hover:text-blue-700 px-2.5 py-1 rounded-lg bg-blue-50/80 hover:bg-blue-100/80 border border-blue-200/70 transition-colors cursor-pointer shrink-0"
                    >
                      {showAllTenancies ? 'Show Latest' : 'View All'}
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {(showAllTenancies ? orderedTenancies : orderedTenancies.slice(0, 1)).map((t) => (
                    <div
                      key={t.id}
                      className="p-3 rounded-2xl bg-white/80 border border-blue-100 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-blue-950">{t.tenantName}</span>
                        {t.tenantPhone && <span className="text-slate-500 ml-2">{t.tenantPhone}</span>}
                        <span className="ml-2 text-[11px] text-slate-400">({t.actionType})</span>
                        {t.reviewNotes && (
                          <p className="text-[11px] text-slate-500 mt-0.5">RWA Note: {t.reviewNotes}</p>
                        )}
                      </div>
                      <Badge
                        variant={
                          t.status === 'Approved'
                            ? 'success'
                            : t.status === 'Pending'
                              ? 'primary'
                              : t.status === 'Rejected'
                                ? 'danger'
                                : 'neutral'
                        }
                        size="sm"
                      >
                        {t.status}{t.isCurrentOccupant ? ' · Temporary Owner' : ''}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Emergency Directory Contacts */}
  
      <ImagePreviewModal
        isOpen={isImageOpen}
        onClose={() => setIsImageOpen(false)}
        src={avatarUrl}
        alt={currentUser?.name || 'Resident'}
      />
    </div>
  );
}
