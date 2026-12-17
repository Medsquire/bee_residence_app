import React, { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import FormActionFooter from '../common/FormActionFooter';
import { useAuth } from '../../context/AuthContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useToast } from '../../context/ToastContext';
import { sanitizeTenDigitPhone, isValidTenDigitPhone } from '../../utils/formatters';
import { User, Phone, Mail, Users, Heart } from 'lucide-react';

const RELATIONSHIPS = ['Spouse', 'Parent', 'Child', 'Sibling', 'Tenant', 'Other'];

export default function MemberFormModal({ isOpen, onClose, memberToEdit = null, onSwitchToPet = null }) {
  const { currentUser } = useAuth();
  const { household, addFamilyMember, updateFamilyMember } = useHousehold();
  const { addToast } = useToast();

  const isEditing = !!memberToEdit;

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    relationship: 'Spouse',
    role: 'MEMBER'
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (memberToEdit) {
      setFormData({
        name: memberToEdit.name,
        phone: sanitizeTenDigitPhone(memberToEdit.phone, true),
        email: memberToEdit.email || '',
        relationship: memberToEdit.relationship || 'Spouse',
        role: memberToEdit.role || 'MEMBER'
      });
    } else {
      setFormData({
        name: '',
        phone: '',
        email: '',
        relationship: 'Spouse',
        role: 'MEMBER'
      });
    }
    setErrors({});
  }, [memberToEdit, isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    const nextValue = name === 'phone' ? sanitizeTenDigitPhone(value) : value;
    setFormData((prev) => ({ ...prev, [name]: nextValue }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Full name is required.';
    if (!formData.phone.trim()) {
      newErrors.phone = 'Mobile phone number is required.';
    } else if (!isValidTenDigitPhone(formData.phone)) {
      newErrors.phone = 'Please provide a valid 10-digit mobile number.';
    }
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
      if (isEditing) {
        updateFamilyMember(memberToEdit.id, formData);
        addToast({
          title: 'Member Updated',
          message: `${formData.name}'s details have been saved.`,
          type: 'success'
        });
        onClose();
      } else {
        const res = await addFamilyMember(formData, currentUser);
        if (!res?.success) {
          const errMsg = res?.error || 'Unable to add family member to this flat.';
          setErrors({ phone: errMsg });
          addToast({
            title: 'Could Not Add Member',
            message: errMsg,
            type: 'error'
          });
          return;
        }

        const flatLabel = res?.member?.flatNumber || household?.flatNumber || currentUser?.flatNumber || 'your flat';
        addToast({
          title: 'Family Member Added!',
          message: `${formData.name} assigned to Flat ${flatLabel}. Shared gate & portal access granted.`,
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
      title={isEditing ? 'Edit Family Member' : 'Invite Family Member'}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        {!isEditing && typeof onSwitchToPet === 'function' && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-blue-50/70 dark:bg-slate-800/75 border border-blue-100/80 dark:border-slate-700/75">
            <button
              type="button"
              className="h-9 px-3 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Family Member</span>
            </button>
            <button
              type="button"
              onClick={onSwitchToPet}
              className="h-9 px-3 rounded-xl text-black/70 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-slate-700/60 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5 text-rose-500" />
              <span>Household Pet</span>
            </button>
          </div>
        )}

        {/* Full Name */}
        <div>
          <label className="block text-xs font-medium text-black dark:text-white mb-1">
            Full Name <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-blue-600 dark:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" strokeWidth={1.5} />
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Ananya Kumar"
              className={`w-full pl-10 pr-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none ${
                errors.name ? 'border-rose-400 bg-rose-50/20' : ''
              }`}
            />
          </div>
          {errors.name && <p className="text-[11px] text-rose-500 mt-1 font-medium">{errors.name}</p>}
        </div>

        {/* Phone & Relationship */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-black dark:text-white mb-1">
              Phone Number <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-blue-600 dark:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" strokeWidth={1.5} />
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="10-digit number"
                className={`w-full pl-10 pr-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none ${
                  errors.phone ? 'border-rose-400 bg-rose-50/20' : ''
                }`}
              />
            </div>
            {errors.phone && <p className="text-[11px] text-rose-500 mt-1 font-medium">{errors.phone}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-black dark:text-white mb-1">
              Relationship <span className="text-rose-500">*</span>
            </label>
            <select
              name="relationship"
              value={formData.relationship}
              onChange={handleChange}
              className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl font-medium text-black dark:text-white focus:outline-none"
            >
              {RELATIONSHIPS.map((rel) => (
                <option key={rel} value={rel}>
                  {rel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Email */}
        <div>
          <label className="block text-xs font-medium text-black dark:text-white mb-1">
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-blue-600 dark:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" strokeWidth={1.5} />
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="e.g. ananya@example.com"
              className="w-full pl-10 pr-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
            />
          </div>
        </div>

        {/* Footer: Frosted Glass Icon-Only Action Cards */}
        <FormActionFooter
          onCancel={onClose}
          submitting={submitting}
          submitLabel={isEditing ? 'Save Changes' : 'Invite to Household'}
        />
      </form>
    </Modal>
  );
}
