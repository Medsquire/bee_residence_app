import React, { useState } from 'react';
import Badge from '../common/Badge';
import ConfirmDialog from '../common/ConfirmDialog';
import ImagePreviewModal from '../common/ImagePreviewModal';
import { useAuth } from '../../context/AuthContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useToast } from '../../context/ToastContext';
import {
  Heart,
  ShieldCheck,
  Tag,
  Calendar,
  Edit2,
  Trash2,
  Camera,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export default function PetCard({ pet, onEdit }) {
  const { currentUser, isHead } = useAuth();
  const { deletePet } = useHousehold();
  const { addToast } = useToast();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isPhotoPreviewOpen, setIsPhotoPreviewOpen] = useState(false);

  const fallbackPhoto =
    pet.species?.toLowerCase() === 'cat'
      ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&q=80&w=400'
      : 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&q=80&w=400';

  const photoUrl = pet.photo || fallbackPhoto;

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await deletePet(pet.id, currentUser);
      if (!res?.success) {
        addToast({
          title: 'Error',
          message: res?.error || 'Failed to remove pet record.',
          type: 'error'
        });
        return;
      }
      addToast({
        title: 'Pet Record Removed',
        message: `${pet.name} was removed from your household profile.`,
        type: 'info'
      });
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="relative overflow-hidden glass-stat-white rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between transition-all group hover:-translate-y-0.5">
        {/* Subtle highlight orb */}
        <div className="absolute -top-10 -right-10 w-28 h-28 rounded-full bg-amber-400/10 dark:bg-amber-400/5 blur-2xl pointer-events-none group-hover:bg-amber-400/20 transition-colors" />

        <div className="relative z-10">
          {/* Header with Pet Photo thumbnail & Species */}
          <div className="flex items-start justify-between gap-2.5 mb-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setIsPhotoPreviewOpen(true)}
                title="View Full Photo"
                aria-label={`View photo of ${pet.name}`}
                className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden ring-1 ring-white/90 dark:ring-slate-700 shrink-0 cursor-zoom-in hover:opacity-90 active:scale-95 transition-all shadow-xs group/img"
              >
                <img
                  src={photoUrl}
                  alt={pet.name}
                  className="w-full h-full object-cover group-hover/img:scale-110 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-slate-900/20 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                  <Camera className="w-3.5 h-3.5 text-white drop-shadow" />
                </div>
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h4 className="font-semibold text-black dark:text-white text-sm sm:text-base truncate">
                    {pet.name}
                  </h4>
                  <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-sky-950/50 text-blue-700 dark:text-sky-300 border border-blue-200/60 dark:border-sky-800/60 font-medium">
                    {pet.species}
                  </span>
                </div>
                <p className="text-xs text-black/70 dark:text-slate-300 truncate">
                  {pet.breed || 'Companion'} {pet.gender ? `· ${pet.gender}` : ''} {pet.age ? `· ${pet.age}` : ''}
                </p>
              </div>
            </div>

            {/* Vaccination badge */}
            <Badge variant={pet.vaccinated ? 'success' : 'danger'} size="sm">
              {pet.vaccinated ? (
                <>
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>Vaccinated</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                  <span>Unvaccinated</span>
                </>
              )}
            </Badge>
          </div>

          {/* Details Pill grid */}
          <div className="space-y-1.5 text-xs text-black/80 dark:text-slate-200 mb-3 bg-white/50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-white/70 dark:border-slate-800">
            {pet.tagNumber && (
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-black/55 dark:text-slate-400 flex items-center gap-1">
                  <Tag className="w-3 h-3" /> Society Tag:
                </span>
                <span className="font-mono font-medium text-blue-700 dark:text-sky-300 text-[11px]">
                  {pet.tagNumber}
                </span>
              </div>
            )}

            {pet.microchipId && (
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-black/55 dark:text-slate-400 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Microchip ID:
                </span>
                <span className="font-mono text-black dark:text-white text-[11px]">
                  {pet.microchipId}
                </span>
              </div>
            )}

            {pet.vaccineExpiry && (
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-black/55 dark:text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Valid Thru:
                </span>
                <span className="text-black dark:text-white font-medium text-[11px]">
                  {pet.vaccineExpiry}
                </span>
              </div>
            )}

            {pet.notes && (
              <p className="text-[11px] text-black/65 dark:text-slate-300 italic pt-1 border-t border-slate-200/50 dark:border-slate-800">
                "{pet.notes}"
              </p>
            )}
          </div>
        </div>

        {/* Footer Actions (Edit & Delete for Household Head / Member) */}
        <div className="relative z-10 pt-2 border-t border-blue-100/70 dark:border-slate-700/70 flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => onEdit(pet)}
            title="Edit Pet Details"
            className="h-8 px-2.5 rounded-lg bg-white/70 dark:bg-slate-800/80 border border-white/90 dark:border-slate-700 text-black dark:text-white hover:bg-white dark:hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1 shadow-2xs active:scale-95 transition-all cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>

          {isHead && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              title="Delete Pet"
              className="h-8 w-8 rounded-lg bg-white/70 dark:bg-slate-800/80 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 inline-flex items-center justify-center shadow-2xs active:scale-95 transition-all cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Remove Pet Record?"
        message={`Are you sure you want to remove ${pet.name} (${pet.species}) from your household records?`}
        confirmText="Remove Pet"
        confirmVariant="danger"
        loading={deleting}
      />

      {/* Full Photo Lightbox */}
      <ImagePreviewModal
        isOpen={isPhotoPreviewOpen}
        onClose={() => setIsPhotoPreviewOpen(false)}
        src={photoUrl}
        alt={pet.name}
      />
    </>
  );
}

