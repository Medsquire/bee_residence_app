import React, { useState, useEffect, useRef } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { useAuth } from '../../context/AuthContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useToast } from '../../context/ToastContext';
import { Car, Bike, Zap, User, Hash, Palette, MapPin, Camera, X } from 'lucide-react';

const VEHICLE_TYPES = ['Car', 'Two-Wheeler', 'Electric Vehicle', 'Other'];

export default function VehicleFormModal({ isOpen, onClose, vehicleToEdit = null }) {
  const { currentUser } = useAuth();
  const { household, members, addVehicle, updateVehicle } = useHousehold();
  const { addToast } = useToast();

  const isEditing = !!vehicleToEdit;

  const [formData, setFormData] = useState({
    type: 'Car',
    registrationNumber: '',
    makeModel: '',
    color: '',
    ownerId: currentUser?.id || '',
    parkingSlot: household?.parkingSlots?.[0] || 'B2-P45',
    photo: ''
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (vehicleToEdit) {
      setFormData({
        type: vehicleToEdit.type,
        registrationNumber: vehicleToEdit.registrationNumber,
        makeModel: vehicleToEdit.makeModel,
        color: vehicleToEdit.color,
        ownerId: vehicleToEdit.ownerId,
        parkingSlot: vehicleToEdit.parkingSlot,
        photo: vehicleToEdit.photo || ''
      });
    } else {
      setFormData({
        type: 'Car',
        registrationNumber: '',
        makeModel: '',
        color: '',
        ownerId: currentUser?.id || '',
        parkingSlot: household?.parkingSlots?.[0] || 'B2-P45',
        photo: ''
      });
    }
    setErrors({});
  }, [vehicleToEdit, currentUser, household, isOpen]);

  const fileInputRef = useRef(null);

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const dataUrl = uploadEvent.target?.result;
      if (dataUrl) {
        setFormData((prev) => ({ ...prev, photo: dataUrl }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.registrationNumber.trim()) {
      newErrors.registrationNumber = 'Registration number is required.';
    } else {
      const cleaned = formData.registrationNumber.replace(/\s+/g, '');
      if (cleaned.length < 6) {
        newErrors.registrationNumber = 'Please enter a valid registration number (e.g. KA 01 MJ 4521).';
      }
    }
    if (!formData.makeModel.trim()) newErrors.makeModel = 'Vehicle make and model is required.';
    if (!formData.color.trim()) newErrors.color = 'Vehicle color is required.';
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setSubmitting(true);
    try {
      const owner = members.find((m) => m.id === formData.ownerId) || currentUser;

      if (isEditing) {
        await updateVehicle(vehicleToEdit.id, {
          ...formData,
          ownerName: owner?.name,
          registrationNumber: formData.registrationNumber.toUpperCase()
        });
        addToast({
          title: 'Vehicle Updated',
          message: `${formData.registrationNumber.toUpperCase()} updated successfully.`,
          type: 'success'
        });
        onClose();
      } else {
        const res = await addVehicle(
          {
            ...formData,
            ownerName: owner?.name,
            registrationNumber: formData.registrationNumber.toUpperCase()
          },
          currentUser
        );

        if (!res?.success) {
          setErrors({ registrationNumber: res?.error || 'Unable to register vehicle.' });
          addToast({
            title: 'Vehicle Registration Error',
            message: res?.error || 'Unable to register vehicle.',
            type: 'error'
          });
          return;
        }

        addToast({
          title: 'Vehicle Registered!',
          message: `${formData.registrationNumber.toUpperCase()} registered successfully.`,
          type: 'success'
        });
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Vehicle Details' : 'Register New Vehicle'}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Vehicle Type selection */}
        <div>
          <label className="block text-xs font-bold text-blue-950 mb-1.5">
            Vehicle Type <span className="text-rose-500">*</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {VEHICLE_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, type: t }))}
                className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all shadow-xs ${
                  formData.type === t
                    ? 'border-blue-500 bg-blue-50 text-blue-950 ring-2 ring-blue-400/40'
                    : 'glass-card text-slate-600 hover:border-blue-200'
                }`}
              >
                {t === 'Car' && <Car className="w-4 h-4 text-blue-600" />}
                {t === 'Two-Wheeler' && <Bike className="w-4 h-4 text-blue-600" />}
                {t === 'Electric Vehicle' && <Zap className="w-4 h-4 text-emerald-600" />}
                {t === 'Other' && <Car className="w-4 h-4 text-slate-500" />}
                <span className="truncate">{t}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Plate Number & Make/Model */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <label className="block text-xs font-bold text-blue-950 mb-1.5">
              Registration Plate <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="registrationNumber"
              value={formData.registrationNumber}
              onChange={handleChange}
              placeholder="e.g. KA 01 MJ 4521"
              className={`w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl uppercase font-mono font-bold focus:outline-none ${
                errors.registrationNumber ? 'border-rose-400 bg-rose-50/20' : ''
              }`}
            />
            {errors.registrationNumber && (
              <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.registrationNumber}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-blue-950 mb-1.5">
              Make & Model <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="makeModel"
              value={formData.makeModel}
              onChange={handleChange}
              placeholder="e.g. Tata Nexon EV"
              className={`w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl focus:outline-none ${
                errors.makeModel ? 'border-rose-400 bg-rose-50/20' : ''
              }`}
            />
            {errors.makeModel && (
              <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.makeModel}</p>
            )}
          </div>
        </div>

        {/* Color & Owner */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <label className="block text-xs font-bold text-blue-950 mb-1.5">
              Vehicle Color <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="color"
              value={formData.color}
              onChange={handleChange}
              placeholder="e.g. Pearl White"
              className={`w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl focus:outline-none ${
                errors.color ? 'border-rose-400 bg-rose-50/20' : ''
              }`}
            />
            {errors.color && (
              <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.color}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-blue-950 mb-1.5">
              Household Owner <span className="text-rose-500">*</span>
            </label>
            <select
              name="ownerId"
              value={formData.ownerId}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl font-bold text-blue-950 focus:outline-none"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role === 'HEAD' ? 'Head' : m.relationship})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Parking Slot Selection */}
        <div>
          <label className="block text-xs font-bold text-blue-950 mb-1.5">
            Assigned Parking Slot <span className="text-rose-500">*</span>
          </label>
          <select
            name="parkingSlot"
            value={formData.parkingSlot}
            onChange={handleChange}
            className="w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl font-bold text-blue-950 focus:outline-none"
          >
            {household?.parkingSlots?.map((slot) => (
              <option key={slot} value={slot}>
                {slot} (Flat 1204 Reserved)
              </option>
            ))}
          </select>
        </div>

        {/* Vehicle Photo (Optional) */}
        <div>
          <label className="block text-xs font-bold text-blue-950 mb-1.5">
            Vehicle Photo
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUpload}
            className="hidden"
          />

          <div className="p-2.5 sm:p-3 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-dashed border-blue-200/80 dark:border-slate-700/80 backdrop-blur-md">
            {formData.photo ? (
              <div className="flex items-center gap-3">
                <div className="relative group w-20 h-16 sm:w-24 sm:h-16 rounded-xl overflow-hidden border border-white/80 dark:border-slate-600 shadow-xs shrink-0">
                  <img
                    src={formData.photo}
                    alt="Vehicle preview"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, photo: '' }))}
                    title="Remove photo"
                    aria-label="Remove vehicle photo"
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/80 hover:bg-rose-600 text-white flex items-center justify-center transition-colors shadow-xs cursor-pointer"
                  >
                    <X className="w-3 h-3" strokeWidth={2} />
                  </button>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-black dark:text-white truncate">Photo attached</p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs text-blue-600 dark:text-sky-400 hover:underline mt-0.5 inline-block cursor-pointer font-medium"
                  >
                    Change photo
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-16 h-14 sm:w-20 sm:h-16 rounded-xl border border-dashed border-blue-400/60 dark:border-sky-500/50 bg-blue-50/50 dark:bg-slate-700/40 hover:bg-blue-100/60 dark:hover:bg-slate-700/70 text-blue-600 dark:text-sky-300 flex flex-col items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer group shrink-0"
                  title="Upload vehicle photo"
                >
                  <Camera className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform" strokeWidth={1.8} />
                  <span className="text-[10px] font-medium leading-none">Add Photo</span>
                </button>
                <div className="flex-1 text-left">
                  <p className="text-xs font-medium text-black/80 dark:text-white/90">
                    Upload vehicle photo
                  </p>
                  <p className="text-[11px] text-black/50 dark:text-slate-400">
                    Assists security guards with visual barrier clearance
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer buttons */}
        <div className="flex flex-col sm:flex-row justify-end gap-2.5 pt-3 border-t border-blue-100">
          <Button variant="secondary" size="md" onClick={onClose} disabled={submitting} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button variant="primary" size="md" type="submit" loading={submitting} className="w-full sm:w-auto">
            {isEditing ? 'Save Vehicle' : 'Register Vehicle'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
