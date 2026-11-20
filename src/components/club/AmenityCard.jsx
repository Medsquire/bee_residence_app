import React, { useState } from 'react';
import Badge from '../common/Badge';
import ImagePreviewModal from '../common/ImagePreviewModal';
import {
  Users,
  Clock,
  MapPin,
  CalendarDays,
  Sparkles,
  ShieldAlert,
  Camera
} from 'lucide-react';

export default function AmenityCard({ amenity, onBook }) {
  const [isPhotoPreviewOpen, setIsPhotoPreviewOpen] = useState(false);

  return (
    <>
      <div className="relative overflow-hidden glass-stat-white rounded-2xl flex flex-col justify-between transition-all group hover:-translate-y-0.5">
        {/* Top Image Banner */}
        <div className="relative h-40 sm:h-44 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
          <img
            src={amenity.image}
            alt={amenity.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />

          {/* Top badges */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-md text-white text-[11px] font-semibold border border-white/20">
              {amenity.category}
            </span>

            <button
              type="button"
              onClick={() => setIsPhotoPreviewOpen(true)}
              title="View Full Photo"
              className="w-8 h-8 rounded-lg bg-black/50 backdrop-blur-md text-white hover:bg-black/70 flex items-center justify-center border border-white/20 transition-all cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Bottom Title on Image */}
          <div className="absolute bottom-2.5 left-3 right-3">
            <h3 className="text-base sm:text-lg font-bold text-white leading-tight drop-shadow-sm">
              {amenity.name}
            </h3>
            <div className="flex items-center gap-3 text-[11px] text-white/90 font-medium mt-1">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-sky-400" />
                {amenity.location}
              </span>
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3 text-sky-400" />
                {amenity.capacity}
              </span>
            </div>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-3.5 sm:p-4 flex flex-col justify-between flex-1 gap-3">
          <div className="space-y-2">
            <p className="text-xs text-black/75 dark:text-slate-300 leading-relaxed line-clamp-2">
              {amenity.description}
            </p>

            {/* Timings & Rate */}
            <div className="grid grid-cols-2 gap-2 text-[11px] bg-white/50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-white/70 dark:border-slate-800">
              <div>
                <span className="text-black/55 dark:text-slate-400 flex items-center gap-1 mb-0.5">
                  <Clock className="w-3 h-3 text-blue-600 dark:text-sky-400" /> Timings
                </span>
                <span className="font-semibold text-black dark:text-white">
                  {amenity.timings}
                </span>
              </div>
              <div>
                <span className="text-black/55 dark:text-slate-400 flex items-center gap-1 mb-0.5">
                  <Sparkles className="w-3 h-3 text-amber-500" /> Tariff / Access
                </span>
                <span className="font-semibold text-blue-700 dark:text-sky-300">
                  {amenity.rate}
                </span>
              </div>
            </div>

            {amenity.rules && (
              <p className="text-[10px] text-black/60 dark:text-slate-400 flex items-start gap-1">
                <ShieldAlert className="w-3 h-3 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                <span>{amenity.rules}</span>
              </p>
            )}
          </div>

          {/* Action button */}
          <div className="pt-2 border-t border-blue-100/70 dark:border-slate-700/70">
            <button
              type="button"
              onClick={() => onBook(amenity)}
              className="w-full h-10 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 text-white font-semibold text-xs shadow-md shadow-blue-500/25 hover:from-blue-700 hover:to-sky-600 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CalendarDays className="w-4 h-4" />
              <span>Reserve & Book</span>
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
        subtitle={`${amenity.location} · ${amenity.capacity}`}
      />
    </>
  );
}

