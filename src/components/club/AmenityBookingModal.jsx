import React, { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useToast } from '../../context/ToastContext';
import {
  CalendarDays,
  Clock,
  Users,
  MapPin,
  Sparkles,
  Info,
  ChevronDown
} from 'lucide-react';

export default function AmenityBookingModal({
  isOpen,
  onClose,
  selectedAmenity = null,
  amenitiesList = []
}) {
  const { currentUser } = useAuth();
  const { bookAmenity } = useHousehold();
  const { addToast } = useToast();

  const [amenityId, setAmenityId] = useState(selectedAmenity?.id || '');
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [guestCount, setGuestCount] = useState(20);
  const [purpose, setPurpose] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      const activeAmenity = selectedAmenity || amenitiesList[0];
      setAmenityId(activeAmenity?.id || '');
      // Default to tomorrow's date
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      setDate(tomorrow.toISOString().split('T')[0]);
      setSlot(activeAmenity?.slots?.[0] || '');
      setGuestCount(20);
      setPurpose('');
      setSpecialInstructions('');
      setErrors({});
    }
  }, [isOpen, selectedAmenity, amenitiesList]);

  const currentAmenity =
    amenitiesList.find((a) => a.id === amenityId) || selectedAmenity;

  const handleAmenityChange = (newId) => {
    setAmenityId(newId);
    const target = amenitiesList.find((a) => a.id === newId);
    if (target?.slots?.length) {
      setSlot(target.slots[0]);
    }
  };

  const validate = () => {
    const errs = {};
    if (!amenityId) errs.amenity = 'Please select a facility';
    if (!date) errs.date = 'Booking date is required';
    if (!slot) errs.slot = 'Please select a time slot';
    if (!purpose.trim()) errs.purpose = 'Please specify the event or visit purpose';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const res = bookAmenity(
      {
        amenityId: currentAmenity.id,
        amenityName: currentAmenity.name,
        date,
        slot,
        guestCount: Number(guestCount) || 1,
        purpose,
        specialInstructions
      },
      currentUser
    );

    if (res?.success) {
      addToast({
        title: 'Booking Request Submitted!',
        message: `Your reservation request for ${currentAmenity.name} on ${date} (${slot}) is submitted for RWA Committee approval.`,
        type: 'success'
      });
      onClose();
    } else {
      addToast({
        title: 'Booking Failed',
        message: res?.error || 'Unable to submit reservation request.',
        type: 'error'
      });
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Reserve Facility"
      subtitle="RWA Approval Required"
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 min-w-0">
        {/* Amenity Selector */}
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5 truncate">
            Facility / Amenity *
          </label>
          <div className="relative w-full min-w-0">
            <select
              value={amenityId}
              onChange={(e) => handleAmenityChange(e.target.value)}
              className="w-full min-w-0 max-w-full h-11 pl-3.5 pr-9 rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white glass-input transition-all cursor-pointer truncate appearance-none"
            >
              {amenitiesList.map((a) => (
                <option key={a.id} value={a.id} className="bg-white dark:bg-slate-900 text-black dark:text-white">
                  {a.name} ({a.category})
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-black/60 dark:text-white/60 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
          {errors.amenity && (
            <p className="text-[11px] text-rose-500 mt-1">{errors.amenity}</p>
          )}
        </div>

        {/* Selected Amenity Info Card */}
        {currentAmenity && (
          <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-slate-800/80 border border-blue-200/70 dark:border-slate-700/80 flex items-start justify-between gap-3 text-xs min-w-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-blue-700 dark:text-sky-300 font-semibold mb-0.5 truncate">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{currentAmenity.location}</span>
              </div>
              <p className="text-black/70 dark:text-slate-300 text-[11px] break-words">
                Capacity: {currentAmenity.capacity} · Timings: {currentAmenity.timings}
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="text-[10px] text-black/55 dark:text-slate-400 block">Tariff</span>
              <span className="font-semibold text-blue-700 dark:text-sky-300 text-[11px] sm:text-xs">
                {currentAmenity.rate}
              </span>
            </div>
          </div>
        )}

        {/* Date & Slot */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5 truncate">
              Reservation Date *
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`w-full min-w-0 max-w-full h-11 px-3.5 rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white glass-input transition-all ${
                errors.date ? 'border-rose-400 bg-rose-50/20' : ''
              }`}
            />
            {errors.date && (
              <p className="text-[11px] text-rose-500 mt-1">{errors.date}</p>
            )}
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5 truncate">
              Time Slot *
            </label>
            <div className="relative w-full min-w-0">
              <select
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                className="w-full min-w-0 max-w-full h-11 pl-3.5 pr-9 rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white glass-input transition-all cursor-pointer truncate appearance-none"
              >
                {currentAmenity?.slots?.map((s) => (
                  <option key={s} value={s} className="bg-white dark:bg-slate-900 text-black dark:text-white">
                    {s}
                  </option>
                )) || <option value="">No slots configured</option>}
              </select>
              <ChevronDown className="w-4 h-4 text-black/60 dark:text-white/60 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
            {errors.slot && (
              <p className="text-[11px] text-rose-500 mt-1">{errors.slot}</p>
            )}
          </div>
        </div>

        {/* Purpose & Guest Count */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 min-w-0">
          <div className="sm:col-span-2 min-w-0">
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5 truncate">
              Event / Purpose *
            </label>
            <input
              type="text"
              placeholder="e.g. Birthday Party, Badminton Match, Anniversary"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className={`w-full min-w-0 max-w-full h-11 px-3.5 rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white glass-input transition-all ${
                errors.purpose ? 'border-rose-400 bg-rose-50/20' : ''
              }`}
            />
            {errors.purpose && (
              <p className="text-[11px] text-rose-500 mt-1">{errors.purpose}</p>
            )}
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5 truncate">
              Expected Attendees
            </label>
            <input
              type="number"
              min={1}
              max={200}
              value={guestCount}
              onChange={(e) => setGuestCount(e.target.value)}
              className="w-full min-w-0 max-w-full h-11 px-3.5 rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white glass-input transition-all"
            />
          </div>
        </div>

        {/* Special Instructions / Setup */}
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5 truncate">
            Special Requests / Setup Details
          </label>
          <textarea
            rows={2}
            placeholder="e.g. Stage lighting required, need 4 extra banquet tables, outside caterer arriving at 4 PM..."
            value={specialInstructions}
            onChange={(e) => setSpecialInstructions(e.target.value)}
            className="w-full min-w-0 max-w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white glass-input resize-none focus:outline-hidden"
          />
        </div>

        {/* Notice box with 2-stage explanation */}
        <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-slate-800/80 border border-blue-200/70 dark:border-slate-700/80 flex items-start gap-2.5 text-xs text-blue-950 dark:text-sky-200 min-w-0">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-sky-400" />
          <div className="space-y-0.5 min-w-0">
            <span className="font-semibold block text-blue-900 dark:text-sky-300">
              Two-Stage Approval Policy:
            </span>
            <span className="text-black/75 dark:text-slate-300 block text-[11px] leading-relaxed">
              1. <strong>Pending:</strong> Your booking is logged and queued for RWA review.<br />
              2. <strong>Confirmed:</strong> Once approved by the RWA committee, the status updates to Confirmed and your digital gate QR pass becomes active.
            </span>
          </div>
        </div>

        {/* Footer actions */}
        <div className="pt-3 border-t border-blue-100/70 dark:border-slate-700/70 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl bg-white/70 dark:bg-slate-800 text-black dark:text-white border border-white/80 dark:border-slate-700 text-xs font-semibold hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-10 px-5 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 text-white font-semibold text-xs shadow-md shadow-blue-500/25 hover:from-blue-700 hover:to-sky-600 transition-all cursor-pointer flex items-center gap-1.5"
          >
            <span>Submit Request</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
