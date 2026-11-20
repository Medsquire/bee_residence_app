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
  MapPin
} from 'lucide-react';

export default function ClubAccessPage() {
  const { currentUser } = useAuth();
  const { amenities = [], amenityBookings = [], cancelAmenityBooking } = useHousehold();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('amenities'); // 'amenities' | 'my-bookings' | 'rules'
  const [selectedAmenity, setSelectedAmenity] = useState(null);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState(null);

  const handleOpenBooking = (amenity = null) => {
    setSelectedAmenity(amenity);
    setIsBookingModalOpen(true);
  };

  const handleConfirmCancelBooking = () => {
    if (!bookingToCancel) return;
    const res = cancelAmenityBooking(bookingToCancel.id, currentUser);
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
        title="Club Access & Hall Bookings"
        badge={
          <Badge variant="primary" size="md">
            {amenityBookings.length} Active Reservations
          </Badge>
        }
        inlineAction={
          <AddIconButton
            onClick={() => handleOpenBooking(null)}
            label="Book Facility"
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
          <span>Clubhouse Facilities ({amenities.length})</span>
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
          <span>My Reservations ({amenityBookings.length})</span>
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
          <span>Club Guidelines</span>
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
        <div>
          {amenityBookings.length === 0 ? (
            <EmptyState
              title="No Facility Reservations"
              description="You have no upcoming function hall or sports court bookings. Reserve an amenity above!"
              icon={CalendarDays}
              actionLabel="Book a Facility"
              onAction={() => handleOpenBooking(null)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              {amenityBookings.map((bkg) => (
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
                      <Badge
                        variant={bkg.status === 'Confirmed' ? 'success' : 'neutral'}
                        size="sm"
                      >
                        {bkg.status}
                      </Badge>
                    </div>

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
              <h4 className="font-bold text-black dark:text-white text-sm">1. Banquet & Function Hall Booking</h4>
              <p>• Bookings must be requested at least 48 hours in advance through the resident portal.</p>
              <p>• Clean-up and post-event waste disposal must be completed within 2 hours after slot conclusion.</p>
              <p>• Music/amplified audio is strictly prohibited after 10:00 PM as per municipal noise regulations.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-white/70 dark:border-slate-800 space-y-1.5">
              <h4 className="font-bold text-black dark:text-white text-sm">2. Badminton & Sports Courts</h4>
              <p>• Non-marking gum rubber shoes are mandatory on wooden badminton courts.</p>
              <p>• Each flat is permitted up to 2 slots per week during peak evening hours (6 PM – 9 PM).</p>
              <p>• Players must vacate court within 5 minutes of slot conclusion.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-white/70 dark:border-slate-800 space-y-1.5">
              <h4 className="font-bold text-black dark:text-white text-sm">3. Rooftop Swimming Pool</h4>
              <p>• Nylon or lycra swimwear is mandatory for pool entry.</p>
              <p>• Children under 12 years must be accompanied by an adult resident at all times.</p>
              <p>• Food, glassware, and alcoholic beverages are strictly prohibited on the pool deck.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-white/70 dark:border-slate-800 space-y-1.5">
              <h4 className="font-bold text-black dark:text-white text-sm">4. Guest Pass Policy</h4>
              <p>• For events with 20+ guests, residents should issue digital pre-approved passes via the Visitors tab.</p>
              <p>• Clubhouse security guard desk will cross-verify guest QR passes at Club Entrance Gate.</p>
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
