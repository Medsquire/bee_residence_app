import React from 'react';
import Badge from '../common/Badge';
import { formatDate } from '../../utils/formatters';
import {
  Wrench,
  Calendar,
  UserCheck,
  Droplets,
  Zap,
  Wind,
  Wifi,
  Paintbrush,
  Bug,
  Sparkles,
  Tv,
  Hammer,
  Snowflake,
  Building2,
  Waves,
  Camera,
  ShieldCheck,
  Flame,
  Trees,
  Dumbbell,
  MapPin,
  CheckCheck,
  RotateCcw,
  ChevronRight
} from 'lucide-react';

const CATEGORY_ICONS = {
  'Housekeeping and Cleaning': Sparkles,
  'Security Services': ShieldCheck,
  'Facility Management': Building2,
  'Electrical Maintenance': Zap,
  Plumbing: Droplets,
  'HVAC / Air Conditioning': Wind,
  'Fire Safety and Fire Protection Systems': Flame,
  'Lift / Elevator Maintenance': Building2,
  'DG Set / Generator Maintenance': Zap,
  'STP / WTP / Water Treatment': Waves,
  'Landscaping and Gardening': Trees,
  'Pest Control': Bug,
  'Civil Works and Carpentry': Hammer,
  'Painting and Waterproofing': Paintbrush,
  'IT, Networking and CCTV': Wifi,
  'Access Control and Intercom': ShieldCheck,
  'Waste Management': Sparkles,
  'Swimming Pool Maintenance': Waves,
  'Gym / Clubhouse Equipment Maintenance': Dumbbell,
  'Appliance Repair': Snowflake,
  'Moving and Relocation': Building2,
  'Property Leasing / Real Estate Services': Building2,
  Other: Wrench,
  // Legacy aliases
  'Apartment Issues': Building2,
  'Electrical Repairs': Zap,
  'Water Pump and Motor': Waves,
  Cleaning: Sparkles,
  Sanitation: Sparkles,
  'Air Conditioning': Wind,
  'Washing Machine': Waves,
  Television: Tv,
  'Wi-Fi and Internet': Wifi,
  Carpentry: Hammer,
  Painting: Paintbrush,
  Refrigerator: Snowflake,
  'Other Maintenance': Wrench
};

const URGENCY_VARIANTS = {
  Urgent: 'danger',
  High: 'primary',
  Normal: 'neutral',
  'Can Wait': 'neutral'
};

const STATUS_VARIANTS = {
  Submitted: 'primary',
  Assigned: 'info',
  'In Progress': 'primary',
  Completed: 'success',
  Closed: 'neutral',
  'On Hold': 'gold',
  Cancelled: 'danger',
  // Backward compatibility
  Pending: 'primary',
  Approved: 'info',
  Scheduled: 'gold'
};

/**
 * Slim classified frosted-glass card for maintenance & home service requests.
 */
export default function ServiceCard({ ticket, onInspect, onDoneClick, onNotDoneClick }) {
  const CategoryIcon = CATEGORY_ICONS[ticket.category] || Wrench;
  const raisedDateLabel = ticket.createdAt ? formatDate(ticket.createdAt) : (ticket.preferredDate || '');
  const isUrgent = String(ticket.urgency || '').trim().toLowerCase() === 'urgent';
  const isCommonArea = ticket.complaintScope === 'Common Area';
  const rawTitle = String(ticket.title || '').trim();
  const rawDesc = String(ticket.description || '').trim();
  const isTruncatedPrefix =
    Boolean(rawTitle && rawDesc) &&
    rawDesc.toLowerCase().startsWith(rawTitle.toLowerCase()) &&
    rawDesc.length > rawTitle.length;
  const displaySummary = isTruncatedPrefix ? rawDesc : (rawTitle || rawDesc || ticket.category);
  const commonLocation =
    ticket.commonAreaType === 'OUTSIDE' ||
    !ticket.apartmentName ||
    ticket.apartmentName === 'Outside Area' ||
    ticket.apartmentName === 'Common Area'
      ? `Outside Area${ticket.placeName ? ` · ${ticket.placeName}` : ''}`
      : `${ticket.apartmentName}${ticket.tower ? ` · ${ticket.tower}` : ''}${ticket.placeName ? ` · ${ticket.placeName}` : ''}`;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onInspect(ticket)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onInspect(ticket);
        }
      }}
      className="relative overflow-hidden glass-stat-white rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 cursor-pointer group hover:-translate-y-0.5 active:scale-[0.99] transition-all"
    >
      {/* Subtle glass highlight orb */}
      <div className="absolute -top-8 -right-8 w-24 h-24 rounded-full bg-sky-300/20 dark:bg-sky-400/10 blur-2xl pointer-events-none group-hover:bg-blue-400/25 transition-colors duration-300" />

      {/* 1. Header: Icon + Ticket ID on left, Urgency & Status on right */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl shrink-0 bg-gradient-to-br from-blue-500/15 to-sky-400/20 dark:from-blue-500/25 dark:to-sky-500/20 border border-blue-200/70 dark:border-sky-400/30 text-blue-600 dark:text-sky-300 flex items-center justify-center shadow-xs">
            <CategoryIcon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" strokeWidth={1.6} />
          </div>
          <p className="font-mono text-xs font-semibold text-blue-700 dark:text-sky-300 truncate min-w-0">
            {ticket.id}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isUrgent && (
            <Badge variant={URGENCY_VARIANTS.Urgent} size="sm">
              {ticket.urgency}
            </Badge>
          )}
          <Badge variant={STATUS_VARIANTS[ticket.status] || 'neutral'} size="sm">
            {ticket.status}
          </Badge>
        </div>
      </div>

      {/* 2. Primary Issue Title / Summary + Category & Scope */}
      <div className="relative z-10 space-y-2">
        <h4 className="font-medium text-black dark:text-white text-[13px] sm:text-sm leading-snug line-clamp-2">
          {displaySummary}
        </h4>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant="info" size="sm">
            {ticket.category}
          </Badge>
          {isCommonArea && (
            <>
              <Badge variant="primary" size="sm">
                Common Area
              </Badge>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50/90 dark:bg-slate-800/80 border border-blue-200/70 dark:border-slate-700 text-[10px] font-medium text-blue-800 dark:text-sky-200">
                <MapPin className="w-2.5 h-2.5 shrink-0" />
                <span>{commonLocation}</span>
              </span>
            </>
          )}
        </div>
      </div>

      {/* 3. Footer Meta Strip: Raised Date / Technician / Photos + Details link */}
      <div className="relative z-10 pt-2 border-t border-blue-100/60 dark:border-slate-700/70 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          {raisedDateLabel && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/70 dark:bg-slate-800/80 border border-white/85 dark:border-slate-700/75 text-[11px] font-medium text-black dark:text-white shadow-2xs">
              <Calendar className="w-3 h-3 text-blue-600 dark:text-sky-400 shrink-0" strokeWidth={1.6} />
              <span>{raisedDateLabel}</span>
            </span>
          )}

          {ticket.technician && (!isCommonArea || ticket.status === 'Closed') && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/70 dark:bg-slate-800/80 border border-white/85 dark:border-slate-700/75 text-[11px] font-medium text-black dark:text-white shadow-2xs truncate max-w-full">
              <UserCheck className="w-3 h-3 text-blue-600 dark:text-sky-400 shrink-0" strokeWidth={1.6} />
              <span className="truncate">{ticket.technician.name}</span>
            </span>
          )}

          {ticket.photos && ticket.photos.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/70 dark:bg-slate-800/80 border border-white/85 dark:border-slate-700/75 text-[11px] font-medium text-black dark:text-white shadow-2xs">
              <Camera className="w-3 h-3 text-blue-600 dark:text-sky-400 shrink-0" strokeWidth={1.6} />
              <span>{ticket.photos.length}</span>
            </span>
          )}

          {isCommonArea && !raisedDateLabel && !ticket.technician && (!ticket.photos || ticket.photos.length === 0) && (
            <span className="text-[11px] text-black/55 dark:text-slate-400">
              Managed by RWA
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-600 dark:text-sky-400 shrink-0 ml-auto">
          <span>Details</span>
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.8} />
        </span>
      </div>

      {ticket.status === 'Completed' && (onDoneClick || onNotDoneClick) && (
        <div className="relative z-10 grid grid-cols-2 gap-2 pt-1.5 border-t border-blue-100/60 dark:border-slate-700/70">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDoneClick ? onDoneClick(ticket) : onInspect(ticket);
            }}
            className="h-8 px-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 shadow-xs hover:from-emerald-700 hover:to-teal-600 active:scale-[0.98] transition-all cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Done</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNotDoneClick ? onNotDoneClick(ticket) : onInspect(ticket);
            }}
            className="h-8 px-2.5 rounded-xl bg-white/85 dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-amber-50 dark:hover:bg-amber-950/50 active:scale-[0.98] transition-all cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Not Done</span>
          </button>
        </div>
      )}
    </div>
  );
}
