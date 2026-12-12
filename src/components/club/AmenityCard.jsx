import React, { useState } from 'react';
import Badge from '../common/Badge';
import ImagePreviewModal from '../common/ImagePreviewModal';
import {
  Users,
  Clock,
  MapPin,
  CalendarDays,
  Sparkles,
  Camera,
  Dumbbell,
  Trees,
  Waves,
  PartyPopper,
  Building2
} from 'lucide-react';

export default function AmenityCard({ amenity, onBook }) {
  const [isPhotoPreviewOpen, setIsPhotoPreviewOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const descriptionText = amenity.description || amenity.desc || '';
  const locationText = amenity.location || amenity.propertyName || 'Clubhouse';
  const capacityText = amenity.capacity || 'Open Access';
  const timingsText = amenity.timings || '06:00 AM - 10:00 PM';
  const rateText = amenity.rate || 'Complimentary';

  const getFallbackIcon = () => {
    const key = `${amenity.icon || ''} ${amenity.name || ''} ${amenity.category || ''}`.toLowerCase();
    if (key.includes('gym') || key.includes('dumbbell') || key.includes('fitness')) return Dumbbell;
    if (key.includes('park') || key.includes('tree') || key.includes('garden') || key.includes('nature')) return Trees;
    if (key.includes('pool') || key.includes('swim') || key.includes('wave') || key.includes('aqua')) return Waves;
    if (key.includes('banquet') || key.includes('hall') || key.includes('party') || key.includes('event')) return PartyPopper;
    return Building2;
  };
  const FallbackIcon = getFallbackIcon();
  const hasValidImage = Boolean(amenity.image) && !imgFailed;

  return (
    <>
      <div className="relative overflow-hidden glass-stat-white rounded-2xl flex flex-col justify-between transition-all group hover:-translate-y-0.5">
        {/* Top Image Banner */}
        <div className="relative h-40 sm:h-44 w-full overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-sky-500 dark:from-slate-800 dark:to-slate-900">
          {hasValidImage ? (
            <img
              src={amenity.image}
              alt={amenity.name}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-600/90 via-indigo-600/85 to-sky-500/90">
              <FallbackIcon className="w-14 h-14 text-white/35" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />

          {/* Top badges */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-md text-white text-[11px] font-semibold border border-white/20">
              {amenity.category || 'Common Facility'}
            </span>

            {hasValidImage && (
              <button
                type="button"
                onClick={() => setIsPhotoPreviewOpen(true)}
                title="View Full Photo"
                className="w-8 h-8 rounded-lg bg-black/50 backdrop-blur-md text-white hover:bg-black/70 flex items-center justify-center border border-white/20 transition-all cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Bottom Title on Image */}
          <div className="absolute bottom-2.5 left-3 right-3">
            <h3 className="text-base sm:text-lg font-bold text-white leading-tight drop-shadow-sm">
              {amenity.name}
            </h3>
            <div className="flex items-center gap-2 text-[11px] text-white/95 font-medium mt-0.5 flex-wrap">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-sky-400 shrink-0" />
                {locationText}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3 text-sky-400 shrink-0" />
                {capacityText}
              </span>
            </div>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-3.5 sm:p-4 flex flex-col justify-between flex-1 gap-2.5">
          <div className="space-y-2">
            {descriptionText && (
              <p className="text-xs text-black/75 dark:text-slate-300 font-normal leading-normal">
                {descriptionText}
              </p>
            )}

            {/* Timings & Rate (Single-Word Headers & Clean Data) */}
            <div className="grid grid-cols-2 gap-2 text-[11px] bg-white/50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-white/70 dark:border-slate-800">
              <div>
                <span className="text-black/55 dark:text-slate-400 flex items-center gap-1 mb-0.5 text-[10px]">
                  <Clock className="w-3 h-3 text-blue-600 dark:text-sky-400" /> Timings
                </span>
                <span className="font-semibold text-black dark:text-white truncate block">
                  {timingsText}
                </span>
              </div>
              <div>
                <span className="text-black/55 dark:text-slate-400 flex items-center gap-1 mb-0.5 text-[10px]">
                  <Sparkles className="w-3 h-3 text-amber-500" /> Tariff
                </span>
                <span className="font-semibold text-blue-700 dark:text-sky-300 truncate block">
                  {rateText}
                </span>
              </div>
            </div>
          </div>

          {/* Action button (Single Word: Reserve) */}
          <div className="pt-2 border-t border-blue-100/70 dark:border-slate-700/70">
            <button
              type="button"
              onClick={() => onBook(amenity)}
              className="w-full h-9.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 text-white font-semibold text-xs shadow-md shadow-blue-500/25 hover:from-blue-700 hover:to-sky-600 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Reserve</span>
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox photo modal */}
      <ImagePreviewModal
        isOpen={isPhotoPreviewOpen}
        onClose={() => setIsPhotoPreviewOpen(false)}
        src={amenity.image}
        alt={amenity.name}
        subtitle={`${locationText} · ${capacityText}`}
      />
    </>
  );
}

