import React, { useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import AddIconButton from '../components/common/AddIconButton';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import AmenityCard from '../components/club/AmenityCard';
import AmenityBookingModal from '../components/club/AmenityBookingModal';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/formatters';
import {
  Sparkles,
  CalendarDays,
  Clock,
  Users,
  Building,
  CheckCircle2,
  XCircle,
  FileText,
  CalendarCheck,
  ShieldCheck,
  MapPin,
  Info
} from 'lucide-react';

export default function ClubAccessPage() {
  const { currentUser } = useAuth();
  const { amenities = [], amenityBookings = [], approveAmenityBooking, cancelAmenityBooking } = useHousehold();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('amenities'); // 'amenities' | 'my-bookings' | 'rules'
  const [bookingFilter, setBookingFilter] = useState('all'); // 'all' | 'pending' | 'confirmed'
  const [selectedAmenity, setSelectedAmenity] = useState(null);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState(null);

  const pendingBookings = amenityBookings.filter((b) => b.status === 'Pending');
  const confirmedBookings = amenityBookings.filter((b) => b.status === 'Confirmed');
  const filteredBookings = bookingFilter === 'pending'
    ? pendingBookings
    : bookingFilter === 'confirmed'
    ? confirmedBookings
    : amenityBookings;

  const handleOpenBooking = (amenity = null) => {
    setSelectedAmenity(amenity);
    setIsBookingModalOpen(true);
  };

  const handleApproveBooking = async (bkg) => {
    const res = await approveAmenityBooking(bkg.id, 'RWA Committee');
    if (res?.success) {
      addToast({
        title: 'Booking Confirmed!',
        message: `RWA Committee has approved the reservation for ${bkg.amenityName} (${bkg.bookingRef}).`,
        type: 'success'
      });
    }
  };

  const handleConfirmCancelBooking = async () => {
    if (!bookingToCancel) return;
    const res = await cancelAmenityBooking(bookingToCancel.id, currentUser);
    if (res?.success) {
      addToast({
        title: 'Booking Cancelled',
        message: `Reservation ${bookingToCancel.bookingRef} has been cancelled.`,
        type: 'info'
      });
    }
    setBookingToCancel(null);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <PageHeader
        title="Club Facilities"
        badge={
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant="primary" size="md">
              {amenities.length} Available
            </Badge>
            <Badge variant="info" size="md">
              {amenityBookings.length} Bookings
            </Badge>
            {pendingBookings.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 shadow-xs">
                <Clock className="w-3 h-3 text-amber-500 animate-pulse" />
                {pendingBookings.length} Pending
              </span>
            )}
            {confirmedBookings.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 shadow-xs">
                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                {confirmedBookings.length} Confirmed
              </span>
            )}
          </div>
        }
        inlineAction={
          <AddIconButton
            onClick={() => handleOpenBooking(null)}
            label="Book"
          />
        }
      />

      {/* Tabs */}
      <div className="flex items-center gap-1.5 sm:gap-2 border-b border-blue-100/70 dark:border-slate-700/70 pb-1.5 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('amenities')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-xs ${
            activeTab === 'amenities'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'glass-card text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400'
          }`}
        >
          <Building className="w-4 h-4" />
          <span>Facilities ({amenities.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('my-bookings')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-xs ${
            activeTab === 'my-bookings'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'glass-card text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400'
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          <span>Reservations ({amenityBookings.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('rules')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-xs ${
            activeTab === 'rules'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'glass-card text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Guidelines</span>
        </button>
      </div>

      {/* Tab: Amenities Grid */}
      {activeTab === 'amenities' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {amenities.map((amenity) => (
            <AmenityCard
              key={amenity.id}
              amenity={amenity}
              onBook={handleOpenBooking}
            />
          ))}
        </div>
      )}

      {/* Tab: My Bookings */}
      {activeTab === 'my-bookings' && (
        <div className="space-y-3.5">
          {/* Sub-filter controls */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white/60 dark:bg-slate-800/60 border border-blue-100/70 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setBookingFilter('all')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  bookingFilter === 'all'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
                }`}
              >
                All ({amenityBookings.length})
              </button>
              <button
                type="button"
                onClick={() => setBookingFilter('pending')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  bookingFilter === 'pending'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-amber-600'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                Pending RWA ({pendingBookings.length})
              </button>
              <button
                type="button"
                onClick={() => setBookingFilter('confirmed')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  bookingFilter === 'confirmed'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Confirmed ({confirmedBookings.length})
              </button>
            </div>

            <p className="text-xs text-black/60 dark:text-slate-400">
              Showing <strong>{filteredBookings.length}</strong> reservation{filteredBookings.length === 1 ? '' : 's'}
            </p>
          </div>

          {filteredBookings.length === 0 ? (
            <EmptyState
              title={
                bookingFilter === 'pending'
                  ? 'No Pending Reservations'
                  : bookingFilter === 'confirmed'
                  ? 'No Confirmed Reservations'
                  : 'No Facility Reservations'
              }
              description={
                bookingFilter === 'pending'
                  ? 'All your facility reservations have been reviewed and approved by RWA.'
                  : 'You have no facility bookings under this filter. Reserve an amenity above!'
              }
              icon={CalendarDays}
              actionLabel="Book a Facility"
              onAction={() => handleOpenBooking(null)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              {filteredBookings.map((bkg) => (
                <div
                  key={bkg.id}
                  className="glass-stat-white rounded-2xl p-4 flex flex-col justify-between transition-all group"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-blue-600 dark:text-sky-400 font-semibold block">
                          {bkg.bookingRef}
                        </span>
                        <h4 className="font-bold text-black dark:text-white text-base">
                          {bkg.amenityName}
                        </h4>
                      </div>
                      {bkg.status === 'Confirmed' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/70 shadow-xs shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          Confirmed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700/70 shadow-xs shrink-0">
                          <Clock className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                          Pending RWA Approval
                        </span>
                      )}
                    </div>

                    {/* Two-Stage Workflow Stepper */}
                    <div className="my-2.5 p-2.5 rounded-xl bg-blue-50/50 dark:bg-slate-900/40 border border-blue-100/70 dark:border-slate-800">
                      <div className="flex items-center justify-between text-[11px] font-medium mb-1.5">
                        <span className="text-black/60 dark:text-slate-400">Approval Workflow:</span>
                        <span className={bkg.status === 'Confirmed' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-amber-600 dark:text-amber-400 font-bold'}>
                          {bkg.status === 'Confirmed' ? '✓ Stage 2 of 2: Confirmed by RWA' : '⏳ Stage 1 of 2: Pending Approval'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {/* Stage 1 */}
                        <div className="flex items-center gap-1.5 p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60">
                          <div className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-3 h-3" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold text-emerald-900 dark:text-emerald-200 truncate">1. Submitted</p>
                            <p className="text-[9px] text-emerald-700 dark:text-emerald-400 truncate">Request logged</p>
                          </div>
                        </div>

                        {/* Stage 2 */}
                        <div className={`flex items-center gap-1.5 p-1.5 rounded-lg border ${
                          bkg.status === 'Confirmed'
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900/60'
                            : 'bg-amber-50/80 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800/60'
                        }`}>
                          <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                            bkg.status === 'Confirmed'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-500 text-white'
                          }`}>
                            {bkg.status === 'Confirmed' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <Clock className="w-2.5 h-2.5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className={`text-[10px] font-bold truncate ${
                              bkg.status === 'Confirmed'
                                ? 'text-emerald-900 dark:text-emerald-200'
                                : 'text-amber-900 dark:text-amber-200'
                            }`}>
                              2. RWA Approval
                            </p>
                            <p className={`text-[9px] truncate ${
                              bkg.status === 'Confirmed'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}>
                              {bkg.status === 'Confirmed' ? 'Approved & Pass Active' : 'Awaiting RWA Review'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Stage notification callout & simulated action */}
                    {bkg.status === 'Pending' ? (
                      <div className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-center justify-between gap-2 mb-3 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0 text-amber-900 dark:text-amber-200">
                          <Info className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span className="text-[11px] truncate">{bkg.rwaNotes || 'Awaiting review by RWA Managing Committee'}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleApproveBooking(bkg)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all shrink-0 cursor-pointer flex items-center gap-1"
                          title="Simulate RWA Committee Approval"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Approve as RWA
                        </button>
                      </div>
                    ) : (
                      <div className="p-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 flex items-center gap-1.5 mb-3 text-[11px] text-emerald-900 dark:text-emerald-200 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>Approved by {bkg.approvedBy || 'RWA Committee'}. Access QR pass is activated for security gate verification.</span>
                      </div>
                    )}

                    <p className="text-xs text-black/75 dark:text-slate-300 font-medium mb-3">
                      Purpose: <span className="text-black dark:text-white">{bkg.purpose}</span>
                    </p>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-white/50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-white/70 dark:border-slate-800 mb-3">
                      <div>
                        <span className="text-[10px] text-black/55 dark:text-slate-400 block">Date</span>
                        <span className="font-semibold text-black dark:text-white flex items-center gap-1">
                          <CalendarDays className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                          {bkg.date}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-black/55 dark:text-slate-400 block">Slot</span>
                        <span className="font-semibold text-black dark:text-white flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                          {bkg.slot}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-black/55 dark:text-slate-400 block">Booked For</span>
                        <span className="font-medium text-black dark:text-white">
                          {bkg.bookedBy} ({bkg.flatNumber})
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-black/55 dark:text-slate-400 block">Attendees</span>
                        <span className="font-medium text-black dark:text-white flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                          {bkg.guestCount} Guests
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-blue-100/70 dark:border-slate-700/70 flex items-center justify-between">
                    <span className="text-[11px] text-black/50 dark:text-slate-400">
                      Booked on {formatDate(bkg.createdAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setBookingToCancel(bkg)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 transition-all cursor-pointer"
                    >
                      Cancel Booking
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Club Rules */}
      {activeTab === 'rules' && (
        <div className="glass-stat-white rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-blue-600 dark:text-sky-400">
            <ShieldCheck className="w-5 h-5" />
            <h3 className="font-bold text-base text-black dark:text-white">
              Bee Hive Clubhouse & Function Hall Bylaws
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-black/80 dark:text-slate-300">
            <div className="p-3.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-white/70 dark:border-slate-800 space-y-1.5">
              <h4 className="font-bold text-black dark:text-white text-sm">1. Function Hall & Banquet Hall</h4>
              <p>• Bookings must be requested at least 48 hours in advance through the resident portal.</p>
              <p>• Clean-up and post-event waste disposal must be completed within 2 hours after slot conclusion.</p>
              <p>• Music/amplified audio is strictly prohibited after 10:00 PM as per municipal noise regulations.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-white/70 dark:border-slate-800 space-y-1.5">
              <h4 className="font-bold text-black dark:text-white text-sm">2. Event Park & Event Ground</h4>
              <p>• Outdoor tenting, stage fixtures, or lighting require prior approval from the RWA office.</p>
              <p>• Pathways and emergency fire lanes around the park and ground must stay unobstructed at all times.</p>
              <p>• Fireworks and open flame cooking are only permitted in designated catering zones.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-white/70 dark:border-slate-800 space-y-1.5">
              <h4 className="font-bold text-black dark:text-white text-sm">3. Event Other Place</h4>
              <p>• Specify exact terrace, courtyard, or common area location in the Special Requests field when booking.</p>
              <p>• Common-area usage must not disturb adjacent flats or block building lift lobbies.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-white/70 dark:border-slate-800 space-y-1.5">
              <h4 className="font-bold text-black dark:text-white text-sm">4. Guest Pass Policy</h4>
              <p>• For events with 20+ guests, residents should issue digital pre-approved passes via the Visitors tab.</p>
              <p>• Clubhouse security guard desk will cross-verify guest QR passes at Main Entrance Gate.</p>
            </div>
          </div>
        </div>
      )}

      {/* Booking Modal */}
      <AmenityBookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        selectedAmenity={selectedAmenity}
        amenitiesList={amenities}
      />

      {/* Cancel Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(bookingToCancel)}
        onClose={() => setBookingToCancel(null)}
        onConfirm={handleConfirmCancelBooking}
        title="Cancel Facility Booking?"
        message={`Are you sure you want to cancel your reservation for ${bookingToCancel?.amenityName} on ${bookingToCancel?.date}?`}
        confirmText="Yes, Cancel"
        confirmVariant="danger"
      />
    </div>
  );
}
