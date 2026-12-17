import React, { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useToast } from '../../context/ToastContext';
import {
  Heart,
  Tag,
  ShieldCheck,
  Calendar,
  Camera,
  X,
  Upload,
  Sparkles,
  Users,
  Loader2
} from 'lucide-react';

const PET_SPECIES_OPTIONS = [
  'Dog',
  'Cat',
  'Bird',
  'Fish',
  'Rabbit',
  'Hamster',
  'Other'
];

export default function PetFormModal({ isOpen, onClose, petToEdit = null, onSwitchToMember = null }) {
  const { currentUser } = useAuth();
  const { addPet, updatePet } = useHousehold();
  const { addToast } = useToast();

  const isEditing = Boolean(petToEdit);

  const [formData, setFormData] = useState({
    name: '',
    species: 'Dog',
    breed: '',
    age: '',
    gender: 'Male',
    tagNumber: '',
    microchipId: '',
    vaccinated: true,
    vaccineExpiry: '',
    notes: '',
    photo: ''
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (petToEdit) {
        setFormData({
          name: petToEdit.name || '',
          species: petToEdit.species || 'Dog',
          breed: petToEdit.breed || '',
          age: petToEdit.age || '',
          gender: petToEdit.gender || 'Male',
          tagNumber: petToEdit.tagNumber || '',
          microchipId: petToEdit.microchipId || '',
          vaccinated: petToEdit.vaccinated ?? true,
          vaccineExpiry: petToEdit.vaccineExpiry || '',
          notes: petToEdit.notes || '',
          photo: petToEdit.photo || ''
        });
      } else {
        setFormData({
          name: '',
          species: 'Dog',
          breed: '',
          age: '',
          gender: 'Male',
          tagNumber: `BEE-PET-1204-${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`,
          microchipId: '',
          vaccinated: true,
          vaccineExpiry: '',
          notes: '',
          photo: ''
        });
      }
      setErrors({});
    }
  }, [isOpen, petToEdit]);

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      addToast({
        title: 'Invalid File',
        message: 'Please choose an image file (JPG, PNG, WebP).',
        type: 'error'
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      addToast({
        title: 'File Too Large',
        message: 'Please select an image smaller than 5 MB.',
        type: 'error'
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setFormData((prev) => ({
        ...prev,
        photo: event.target.result
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setFormData((prev) => ({
      ...prev,
      photo: ''
    }));
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) {
      newErrors.name = 'Pet name is required';
    }
    if (!formData.species) {
      newErrors.species = 'Please select pet species';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || submitting) return;

    setSubmitting(true);
    try {
      if (isEditing) {
        const res = await updatePet(petToEdit.id, formData, currentUser);
        if (res?.success) {
          addToast({
            title: 'Pet Profile Updated',
            message: `${formData.name}'s details were updated.`,
            type: 'success'
          });
          onClose();
        } else {
          addToast({
            title: 'Update Failed',
            message: res?.error || 'Could not update pet record.',
            type: 'error'
          });
        }
      } else {
        const res = await addPet(formData, currentUser);
        if (res?.success) {
          addToast({
            title: 'Pet Registered',
            message: `${formData.name} was successfully registered.`,
            type: 'success'
          });
          onClose();
        } else {
          addToast({
            title: 'Registration Failed',
            message: res?.error || 'Could not add pet record.',
            type: 'error'
          });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Pet Profile' : 'Register Household Pet'}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {!isEditing && typeof onSwitchToMember === 'function' && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-blue-50/70 dark:bg-slate-800/75 border border-blue-100/80 dark:border-slate-700/75">
            <button
              type="button"
              onClick={onSwitchToMember}
              className="h-9 px-3 rounded-xl text-black/70 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-slate-700/60 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>Family Member</span>
            </button>
            <button
              type="button"
              className="h-9 px-3 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs"
            >
              <Heart className="w-3.5 h-3.5" />
              <span>Household Pet</span>
            </button>
          </div>
        )}

        {/* Name & Species */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5">
              Pet Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Bruno, Bella"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={`w-full h-11 px-3.5 rounded-xl text-sm font-medium text-black dark:text-white glass-input transition-all ${
                errors.name ? 'border-rose-400 bg-rose-50/20' : ''
              }`}
              autoFocus
            />
            {errors.name && (
              <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.name}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5">
              Species <span className="text-rose-500">*</span>
            </label>
            <select
              value={formData.species}
              onChange={(e) => setFormData({ ...formData, species: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl text-sm font-medium text-black dark:text-white glass-input transition-all cursor-pointer"
            >
              {PET_SPECIES_OPTIONS.map((opt) => (
                <option key={opt} value={opt} className="bg-white dark:bg-slate-900 text-black dark:text-white">
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Breed & Gender */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5">
              Breed
            </label>
            <input
              type="text"
              placeholder="e.g. Golden Retriever, Persian Cat"
              value={formData.breed}
              onChange={(e) => setFormData({ ...formData, breed: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl text-sm font-medium text-black dark:text-white glass-input transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5">
              Gender
            </label>
            <select
              value={formData.gender}
              onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl text-sm font-medium text-black dark:text-white glass-input transition-all cursor-pointer"
            >
              <option value="Male" className="bg-white dark:bg-slate-900 text-black dark:text-white">Male</option>
              <option value="Female" className="bg-white dark:bg-slate-900 text-black dark:text-white">Female</option>
              <option value="Unknown" className="bg-white dark:bg-slate-900 text-black dark:text-white">Unknown</option>
            </select>
          </div>
        </div>

        {/* Age & Tag Number */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5">
              Age
            </label>
            <input
              type="text"
              placeholder="e.g. 2.5 Years, 6 Months"
              value={formData.age}
              onChange={(e) => setFormData({ ...formData, age: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl text-sm font-medium text-black dark:text-white glass-input transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5">
              Society Tag Number
            </label>
            <input
              type="text"
              placeholder="e.g. BEE-PET-1204-A"
              value={formData.tagNumber}
              onChange={(e) => setFormData({ ...formData, tagNumber: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl text-sm font-medium text-black dark:text-white glass-input font-mono transition-all"
            />
          </div>
        </div>

        {/* Microchip & Vaccine Expiry */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5">
              Microchip Number
            </label>
            <input
              type="text"
              placeholder="15-digit ISO microchip code"
              value={formData.microchipId}
              onChange={(e) => setFormData({ ...formData, microchipId: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl text-sm font-medium text-black dark:text-white glass-input font-mono transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5">
              Vaccine Expiry Date
            </label>
            <input
              type="text"
              placeholder="e.g. 15 Mar 2027"
              value={formData.vaccineExpiry}
              onChange={(e) => setFormData({ ...formData, vaccineExpiry: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl text-sm font-medium text-black dark:text-white glass-input transition-all"
            />
          </div>
        </div>

        {/* Vaccinated Checkbox */}
        <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-900/40 border border-white/80 dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-black dark:text-white">Vaccination Status</p>
          
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={formData.vaccinated}
              onChange={(e) => setFormData({ ...formData, vaccinated: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
          </label>
        </div>

        {/* Pet Photo Upload */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider">
            Pet Photo
          </label>
          <div className="flex items-center gap-3">
            {formData.photo ? (
              <div className="relative group w-16 h-16 rounded-xl overflow-hidden border border-white/80 dark:border-slate-700 shadow-xs shrink-0">
                <img
                  src={formData.photo}
                  alt="Pet preview"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center hover:bg-rose-700 cursor-pointer shadow-xs"
                  title="Remove photo"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-blue-300 dark:border-slate-600 bg-white/50 dark:bg-slate-900/30 hover:bg-blue-50/50 dark:hover:bg-slate-800/40 text-blue-600 dark:text-sky-300 cursor-pointer text-xs font-medium transition-all shadow-2xs">
                <Camera className="w-4 h-4" />
                <span>Upload Pet Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            )}
            <span className="text-[11px] text-black/50 dark:text-slate-400">
              Helps security and neighbors identify your pet. Max 5 MB.
            </span>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-black dark:text-white uppercase tracking-wider mb-1.5">
            Notes / Care Instructions
          </label>
          <textarea
            rows={2}
            placeholder="e.g. Friendly with kids, walks in the evening, on special diet..."
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white glass-input resize-none focus:outline-hidden"
          />
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-blue-100/70 dark:border-slate-700/70 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="h-10 px-4 rounded-xl bg-white/70 dark:bg-slate-800 text-black dark:text-white border border-white/80 dark:border-slate-700 text-xs font-semibold hover:bg-white dark:hover:bg-slate-700 transition-all disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`h-10 px-5 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 text-white font-semibold text-xs shadow-md shadow-blue-500/25 hover:from-blue-700 hover:to-sky-600 inline-flex items-center justify-center gap-1.5 transition-all disabled:opacity-60 cursor-pointer ${
              submitting ? 'bee-btn-shimmer' : ''
            }`}
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isEditing ? 'Save Changes' : 'Register Pet'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
