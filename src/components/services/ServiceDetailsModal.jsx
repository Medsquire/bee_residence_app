import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Badge from '../common/Badge';
import ImagePreviewModal from '../common/ImagePreviewModal';
import { formatDate } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useToast } from '../../context/ToastContext';
import {
  Clock,
  Calendar,
  Phone,
  CheckCircle2,
  XCircle,
  Star,
  X,
  PauseCircle,
  RefreshCw,
  CheckCheck,
  MapPin,
  RotateCcw
} from 'lucide-react';

const STATUS_STEPS = ['Submitted', 'Assigned', 'In Progress', 'Completed', 'Closed'];

export default function ServiceDetailsModal({ ticket: initialTicket, initialAction = null, isOpen, onClose }) {
  const {
    closeServiceRequest,
    reopenServiceRequest,
    refreshServiceRequestDetails
  } = useHousehold();
  const { addToast } = useToast();
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [liveTicket, setLiveTicket] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Resident verification states for technician-completed tickets
  const [showDonePopup, setShowDonePopup] = useState(false);
  const [doneFeedback, setDoneFeedback] = useState('');
  const [showNotDoneForm, setShowNotDoneForm] = useState(false);
  const [notDoneReason, setNotDoneReason] = useState('');
  const [notDoneError, setNotDoneError] = useState('');
  const [isSubmittingDecision, setIsSubmittingDecision] = useState(false);

  const ticket = liveTicket && initialTicket && liveTicket.id === initialTicket.id
    ? liveTicket
    : initialTicket;

  useEffect(() => {
    if (isOpen) {
      setShowDonePopup(initialAction === 'done');
      setShowNotDoneForm(initialAction === 'not_done');
      setDoneFeedback('');
      setNotDoneReason('');
      setNotDoneError('');
    }
  }, [isOpen, initialTicket?.id, initialAction]);

  useEffect(() => {
    setLiveTicket(null);
    if (!isOpen || !initialTicket?.id || !refreshServiceRequestDetails) return;
    let cancelled = false;
    setIsRefreshing(true);
    refreshServiceRequestDetails(initialTicket.id)
      .then((fresh) => {
        if (!cancelled && fresh) setLiveTicket(fresh);
      })
      .finally(() => {
        if (!cancelled) setIsRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, initialTicket?.id, refreshServiceRequestDetails]);

  if (!ticket) return null;

  const isCommonArea = ticket.complaintScope === 'Common Area';
  const isCancelled = ticket.status === 'Cancelled';
  const isOnHold = !isCommonArea && ticket.status === 'On Hold';

  let normalizedStatus = isCommonArea && ticket.status !== 'Closed' ? 'Submitted' : ticket.status;
  if (normalizedStatus === 'Pending') normalizedStatus = 'Submitted';
  if (normalizedStatus === 'Scheduled' || normalizedStatus === 'Approved') normalizedStatus = 'Assigned';

  const currentStepIndex = Math.max(0, STATUS_STEPS.indexOf(normalizedStatus));

  const urgencyVariants = {
    Urgent: 'danger',
    High: 'primary',
    Normal: 'neutral',
    'Can Wait': 'neutral'
  };

  const handleRefreshTracking = async () => {
    if (!refreshServiceRequestDetails || isRefreshing) return;
    setIsRefreshing(true);
    try {
      const fresh = await refreshServiceRequestDetails(ticket.id);
      if (fresh) {
        setLiveTicket(fresh);
        addToast({
          title: 'Tracking Updated',
          message: `Current stage for ${ticket.id}: ${fresh.status}`,
          type: 'info'
        });
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleConfirmDone = async () => {
    if (isSubmittingDecision) return;
    setIsSubmittingDecision(true);
    try {
      const res = await closeServiceRequest(ticket, doneFeedback);
      if (res?.success === false) {
        addToast({
          title: 'Unable to Close Ticket',
          message: res.error || 'Failed to close service request.',
          type: 'error'
        });
        return;
      }
      setShowDonePopup(false);
      addToast({
        title: 'Work Done & Ticket Closed',
        message: `Ticket ${ticket.id} has been closed.`,
        type: 'success'
      });
      onClose();
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  const handleSubmitNotDone = async (e) => {
    e?.preventDefault?.();
    const cleanReason = notDoneReason.trim();
    if (!cleanReason) {
      setNotDoneError('Please enter the reason why the work is not done.');
      return;
    }
    if (isSubmittingDecision) return;
    setNotDoneError('');
    setIsSubmittingDecision(true);
    try {
      const res = await reopenServiceRequest(ticket, cleanReason);
      if (res?.success === false) {
        setNotDoneError(res.error || 'Failed to submit reason.');
        addToast({
          title: 'Unable to Submit Reason',
          message: res.error || 'Failed to reopen service request.',
          type: 'error'
        });
        return;
      }
      setShowNotDoneForm(false);
      setNotDoneReason('');
      addToast({
        title: 'Submitted — Reopened for Fix',
        message: `Ticket ${ticket.id} was sent back to In Progress with your reason.`,
        type: 'info'
      });
      onClose();
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={`Service Ticket: ${ticket.id}`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3.5 sm:space-y-4">
          {/* Top Summary Banner — Ordered Meta, Category, Description & Location */}
          {(() => {
            const rawTitle = String(ticket.title || '').trim();
            const rawDesc = String(ticket.description || '').trim();
            const isTruncatedPrefix =
              Boolean(rawTitle && rawDesc) &&
              rawDesc.toLowerCase().startsWith(rawTitle.toLowerCase()) &&
              rawDesc.length > rawTitle.length;
            const hasDistinctTitle = Boolean(
              rawTitle &&
              !isTruncatedPrefix &&
              rawTitle.toLowerCase() !== rawDesc.toLowerCase()
            );
            const commonLocationText =
              ticket.commonAreaType === 'OUTSIDE' ||
              !ticket.apartmentName ||
              ticket.apartmentName === 'Outside Area' ||
              ticket.apartmentName === 'Common Area'
                ? `Outside Area${ticket.placeName ? ` · ${ticket.placeName}` : ''}`
                : `${ticket.apartmentName}${ticket.tower ? ` · ${ticket.tower}` : ''}${ticket.placeName ? ` · ${ticket.placeName}` : ''}`;

            return (
              <div className="p-3.5 sm:p-4 rounded-2xl bg-white/65 dark:bg-slate-800/75 border border-white/85 dark:border-slate-700/75 shadow-xs space-y-3">
                {/* 1. Header Row: Category + Urgency + Status */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Badge variant="info" size="sm">
                      {ticket.category}
                    </Badge>
                    {isCommonArea && (
                      <Badge variant="primary" size="sm">
                        Common Area
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge variant={urgencyVariants[ticket.urgency] || 'neutral'} size="sm">
                      {ticket.urgency}
                    </Badge>
                    <Badge
                      variant={
                        ticket.status === 'Completed' || ticket.status === 'Closed'
                          ? 'success'
                          : ticket.status === 'Cancelled'
                          ? 'danger'
                          : ticket.status === 'On Hold'
                          ? 'gold'
                          : 'primary'
                      }
                      size="sm"
                    >
                      {ticket.status}
                    </Badge>
                  </div>
                </div>

                {/* 2. Issue Details (cleanly deduplicated) */}
                <div className="space-y-1">
                  {hasDistinctTitle && (
                    <h4 className="text-sm sm:text-base font-semibold text-black dark:text-white leading-snug">
                      {rawTitle}
                    </h4>
                  )}
                  <p className="text-xs sm:text-[13px] text-black/85 dark:text-slate-200 leading-relaxed">
                    {rawDesc || rawTitle}
                  </p>
                </div>

                {/* 3. Structured Ticket Info Row */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2.5 border-t border-blue-100/70 dark:border-slate-700/70 text-[11px]">
                  <div className="p-2 rounded-xl bg-white/60 dark:bg-slate-900/45 border border-white/80 dark:border-slate-700/60">
                    <span className="text-[10px] font-medium text-black/55 dark:text-slate-400 uppercase tracking-wider block">
                      Ticket ID
                    </span>
                    <span className="font-mono font-semibold text-black dark:text-white">
                      {ticket.id}
                    </span>
                  </div>

                  <div className="p-2 rounded-xl bg-white/60 dark:bg-slate-900/45 border border-white/80 dark:border-slate-700/60">
                    <span className="text-[10px] font-medium text-black/55 dark:text-slate-400 uppercase tracking-wider block">
                      Raised On
                    </span>
                    <span className="font-medium text-black dark:text-white">
                      {formatDate(ticket.createdAt)}
                    </span>
                  </div>

                  <div className="col-span-2 sm:col-span-1 p-2 rounded-xl bg-white/60 dark:bg-slate-900/45 border border-white/80 dark:border-slate-700/60">
                    <span className="text-[10px] font-medium text-black/55 dark:text-slate-400 uppercase tracking-wider block">
                      {isCommonArea ? 'Area Location' : 'Request Area'}
                    </span>
                    <span className="font-medium text-black dark:text-white inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-blue-600 dark:text-sky-400 shrink-0" />
                      <span className="truncate">
                        {isCommonArea
                          ? commonLocationText
                          : `${ticket.apartmentName || 'My Apartment'}${ticket.tower ? ` · ${ticket.tower}` : ''}`}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Attached Photos Gallery if available */}
          {ticket.photos && ticket.photos.length > 0 && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-white/65 dark:bg-slate-800/75 border border-white/85 dark:border-slate-700/75 shadow-xs">
              <p className="text-[11px] font-medium text-black/70 dark:text-slate-300 uppercase tracking-wider mb-2.5">
                Attached Photos ({ticket.photos.length})
              </p>
              <div className="flex items-center gap-2.5 flex-wrap">
                {ticket.photos.map((photo, idx) => (
                  <div
                    key={idx}
                    className="relative group w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-white/80 dark:border-slate-600 shadow-xs shrink-0 cursor-pointer"
                    onClick={() => setSelectedPhoto(photo)}
                    title="Click to view full photo"
                  >
                    <img
                      src={photo}
                      alt={`Attached issue photo ${idx + 1}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="text-[10px] text-white font-medium bg-black/60 px-1.5 py-0.5 rounded-md backdrop-blur-xs">
                        View
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5-Stage Lifecycle Visual Timeline */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white/65 dark:bg-slate-800/75 border border-white/85 dark:border-slate-700/75 shadow-xs">
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-[11px] font-medium text-black/70 dark:text-slate-300 uppercase tracking-wider">
                Service Request Lifecycle
              </p>
              <button
                type="button"
                onClick={handleRefreshTracking}
                disabled={isRefreshing}
                title="Refresh live tracking status"
                aria-label="Refresh live tracking status"
                className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-sky-950 text-blue-600 dark:text-sky-300 hover:bg-blue-100 text-[10px] font-semibold border border-blue-200/60 dark:border-sky-800/60 inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? 'Syncing' : 'Refresh'}</span>
              </button>
            </div>

            {isCommonArea ? (
              ticket.status === 'Closed' ? (
                <div className="p-3 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700/70 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{ticket.thankYouMessage || 'Thank you! Your common area request has been completed and closed.'}</span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-blue-50/90 dark:bg-sky-950/60 border border-blue-200 dark:border-sky-700/70 flex items-center gap-2 text-xs text-blue-800 dark:text-sky-200 font-medium">
                  <Clock className="w-4 h-4 shrink-0 text-blue-600" />
                  <span>Common Area request is being coordinated by RWA and the estate agency. You will receive a Thank You notification once closed.</span>
                </div>
              )
            ) : isCancelled ? (
              <div className="p-3 rounded-xl bg-rose-50/90 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700/70 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-200 font-medium">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>This request was cancelled. No technician will be dispatched.</span>
              </div>
            ) : isOnHold ? (
              <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-700/70 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200 font-medium">
                <PauseCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>On Hold: {ticket.holdReason || 'Awaiting spare parts or resident availability'}</span>
              </div>
            ) : (
              <div className="relative py-2">
                {/* Connecting track constrained cleanly inside end step centers */}
                <div className="absolute left-5 right-5 sm:left-7 sm:right-7 top-[22px] sm:top-[24px] h-0.5 bg-blue-100 dark:bg-slate-700 z-0">
                  <div
                    className="h-full bg-blue-600 dark:bg-sky-400 transition-all duration-300"
                    style={{
                      width: `${Math.max(0, (Math.min(currentStepIndex, STATUS_STEPS.length - 1) / (STATUS_STEPS.length - 1)) * 100)}%`
                    }}
                  />
                </div>

                <div className="relative z-10 grid grid-cols-5 gap-1">
                  {STATUS_STEPS.map((step, idx) => {
                    const isPassed = idx <= currentStepIndex;
                    const isCurrent = idx === currentStepIndex;

                    return (
                      <div key={step} className="flex flex-col items-center">
                        <div
                          className={`w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-medium text-[11px] sm:text-xs transition-all ${
                            isCurrent
                              ? 'bg-blue-600 text-white ring-4 ring-blue-100 dark:ring-sky-900/50 shadow-md'
                              : isPassed
                              ? 'bg-blue-800 dark:bg-sky-600 text-white'
                              : 'bg-white/95 dark:bg-slate-900 text-black/45 dark:text-slate-400 border border-blue-100 dark:border-slate-700'
                          }`}
                        >
                          {isPassed ? <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : idx + 1}
                        </div>
                        <span
                          className={`text-[9px] sm:text-[10px] mt-1.5 font-medium text-center leading-tight ${
                            isCurrent
                              ? 'text-blue-700 dark:text-sky-300'
                              : isPassed
                              ? 'text-black dark:text-white'
                              : 'text-black/45 dark:text-slate-400'
                          }`}
                        >
                          {step}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Schedule & Availability comparison (Own Flat requests only) */}
          {!isCommonArea && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-white/65 dark:bg-slate-800/75 border border-white/85 dark:border-slate-700/75 shadow-xs">
                <span className="font-medium text-black/55 dark:text-slate-400 uppercase tracking-wider text-[10px] block mb-1.5">
                  Resident Preferred Slot
                </span>
                <div className="flex items-center gap-2 text-black dark:text-white font-medium">
                  <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" strokeWidth={1.6} />
                  <span>{ticket.preferredDate || 'Flexible'}</span>
                </div>
                <div className="flex items-center gap-2 text-black dark:text-white font-medium mt-1">
                  <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" strokeWidth={1.6} />
                  <span>{ticket.preferredTimeSlot}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/65 dark:bg-slate-800/75 border border-white/85 dark:border-slate-700/75 shadow-xs">
                <span className="font-medium text-black/55 dark:text-slate-400 uppercase tracking-wider text-[10px] block mb-1.5">
                  Confirmed Appointment
                </span>
                {ticket.confirmedDate ? (
                  <>
                    <div className="flex items-center gap-2 text-blue-700 dark:text-sky-300 font-medium">
                      <Calendar className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span>{ticket.confirmedDate}</span>
                    </div>
                    <div className="flex items-center gap-2 text-blue-700 dark:text-sky-300 font-medium mt-1">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span>{ticket.confirmedTimeSlot}</span>
                    </div>
                  </>
                ) : (
                  <p className="text-black/55 dark:text-slate-400 italic">Pending estate desk confirmation</p>
                )}
              </div>
            </div>
          )}

          {/* Technician Card if assigned */}
          {ticket.technician && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-blue-50/75 dark:bg-slate-800/80 border border-blue-200/75 dark:border-slate-700/75">
              <p className="text-[10px] font-medium text-blue-700 dark:text-sky-300 uppercase tracking-wider mb-2">
                Assigned Authorized Technician
              </p>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center font-medium text-sm shadow-xs">
                    {ticket.technician.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h5 className="font-medium text-black dark:text-white text-xs sm:text-sm">
                      {ticket.technician.name}
                    </h5>
                    <p className="text-[11px] text-black/65 dark:text-slate-300">{ticket.technician.agency}</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-sky-300 justify-end">
                    <Star className="w-3.5 h-3.5 fill-current text-sky-500" />
                    <span>{ticket.technician.rating} / 5.0</span>
                  </div>
                  <a
                    href={`tel:${ticket.technician.phone}`}
                    className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-sky-400 hover:underline"
                  >
                    <Phone className="w-3 h-3" />
                    <span>{ticket.technician.phone}</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Audit Trail History */}
          {ticket.history && ticket.history.length > 0 && (
            <div>
              <p className="text-[11px] font-medium text-black/70 dark:text-slate-300 uppercase tracking-wider mb-2">
                Status History & Activity
              </p>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {ticket.history.map((h, i) => {
                  const stepStatus = h.status || h.toStatus || h.action || 'Update';
                  const stepNote = h.note || h.reason || '';
                  return (
                    <div
                      key={i}
                      className="flex items-start justify-between text-xs p-2.5 rounded-xl bg-white/65 dark:bg-slate-800/75 border border-white/85 dark:border-slate-700/75 shadow-xs"
                    >
                      <div>
                        <span className="font-medium text-black dark:text-white">
                          {stepStatus}{stepNote ? ':' : ''}
                        </span>{' '}
                        {stepNote && (
                          <span className="text-black/75 dark:text-slate-300">{stepNote}</span>
                        )}
                      </div>
                      <span className="text-[10px] text-black/50 dark:text-slate-400 shrink-0 ml-2">
                        {formatDate(h.timestamp)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Last Not-Done Reason callout if reopened */}
          {ticket.notDoneReason && ticket.status !== 'Closed' && (
            <div className="p-3 rounded-2xl bg-amber-50/90 dark:bg-amber-950/55 border border-amber-200/80 dark:border-amber-700/60 text-xs">
              <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-200 mb-0.5">
                Reported Not Done Reason
              </p>
              <p className="text-amber-900 dark:text-amber-100">{ticket.notDoneReason}</p>
            </div>
          )}

          {/* Not Done Reason Input Form (when resident clicks "Not Done") */}
          {ticket.status === 'Completed' && showNotDoneForm && (
            <form
              onSubmit={handleSubmitNotDone}
              className="p-3.5 sm:p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-700/70 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-100">
                  Why is the work not done? <span className="text-rose-500">*</span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowNotDoneForm(false);
                    setNotDoneError('');
                  }}
                  className="text-[11px] font-medium text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <textarea
                rows={3}
                value={notDoneReason}
                onChange={(e) => {
                  setNotDoneReason(e.target.value);
                  if (notDoneError) setNotDoneError('');
                }}
                placeholder="Enter reason (e.g., Issue still persists, incomplete fix, follow-up required...)"
                className="w-full px-3 py-2 rounded-xl glass-input text-xs text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400/60 resize-none"
                autoFocus
              />
              {notDoneError && (
                <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                  {notDoneError}
                </p>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmittingDecision}
                  onClick={() => {
                    setShowNotDoneForm(false);
                    setNotDoneError('');
                  }}
                  className="h-9 px-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800 text-xs font-medium text-black dark:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingDecision}
                  className="h-9 px-4 rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 text-white text-xs font-semibold shadow-xs hover:from-amber-700 hover:to-orange-600 disabled:opacity-60 cursor-pointer"
                >
                  {isSubmittingDecision ? 'Submitting...' : 'Submit Reason'}
                </button>
              </div>
            </form>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-blue-100/70 dark:border-slate-700/70">
            <div className="flex items-center justify-end gap-2.5 p-1.5 rounded-2xl bg-blue-50/45 dark:bg-slate-800/55 backdrop-blur-md border border-white/85 dark:border-slate-700/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
              {/* Done or Not Done when Completed by Technician */}
              {ticket.status === 'Completed' && (
                <>
                  <button
                    type="button"
                    disabled={isSubmittingDecision}
                    onClick={() => {
                      setShowNotDoneForm(false);
                      setShowDonePopup(true);
                    }}
                    className="flex-1 h-10 px-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-semibold text-xs shadow-md shadow-emerald-500/25 hover:from-emerald-700 hover:to-teal-600 inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span>Done</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingDecision}
                    onClick={() => {
                      setShowDonePopup(false);
                      setShowNotDoneForm(true);
                    }}
                    className="flex-1 h-10 px-3.5 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/50 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Not Done</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                title="Close"
                className="flex-1 h-10 px-3.5 rounded-xl bg-white/75 dark:bg-slate-800/80 backdrop-blur-md border border-white/90 dark:border-slate-600/70 text-black dark:text-white shadow-xs hover:bg-white dark:hover:bg-slate-700 text-xs font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.8} />
                <span>Close</span>
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Done Confirmation Popup to Close Ticket */}
      <Modal
        isOpen={showDonePopup}
        onClose={() => !isSubmittingDecision && setShowDonePopup(false)}
        title="Confirm Work Done"
        maxWidth="max-w-md"
      >
        <div className="space-y-3.5 text-xs">
          <div className="p-3 rounded-2xl bg-emerald-50/85 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 flex items-start gap-2.5 text-emerald-900 dark:text-emerald-100">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Mark this work as <span className="font-semibold">Done</span> and close ticket{' '}
              <span className="font-mono font-semibold">{ticket.id}</span>?
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-black/70 dark:text-slate-300 mb-1">
              Closing Feedback
            </label>
            <textarea
              rows={2}
              value={doneFeedback}
              onChange={(e) => setDoneFeedback(e.target.value)}
              placeholder="e.g., Fixed neatly by technician"
              className="w-full px-3 py-2 rounded-xl glass-input text-xs text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/60 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={isSubmittingDecision}
              onClick={() => setShowDonePopup(false)}
              className="h-9 px-3.5 rounded-xl bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-black dark:text-white font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmittingDecision}
              onClick={handleConfirmDone}
              className="h-9 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-semibold shadow-xs hover:from-emerald-700 hover:to-teal-600 inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>{isSubmittingDecision ? 'Closing...' : 'Yes, Done — Close Ticket'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Lightbox Preview Modal for attached photos */}
      <ImagePreviewModal
        isOpen={!!selectedPhoto}
        onClose={() => setSelectedPhoto(null)}
        src={selectedPhoto}
        alt="Attached Issue Photo"
      />
    </>
  );
}
