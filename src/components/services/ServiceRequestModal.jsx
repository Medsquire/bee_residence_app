import React, { useState, useRef, useEffect } from 'react';
import Modal from '../common/Modal';
import FormActionFooter from '../common/FormActionFooter';
import ImagePreviewModal from '../common/ImagePreviewModal';
import { useAuth } from '../../context/AuthContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useToast } from '../../context/ToastContext';
import residentApi from '../../services/residentApi';
import { Camera, Sparkles, X, Plus, MapPin } from 'lucide-react';
import confetti from 'canvas-confetti';

const AI_SAMPLE_DESCRIPTIONS = {
  'Plumbing Issues': [
    'Under-sink drainage pipe in master bathroom is continuously leaking, causing water pooling on the floor.',
    'Low water pressure in kitchen faucet and mixer lever is stiff with leakage around the mounting base.'
  ],
  'Electrical Issues': [
    'Main circuit breaker tripped twice today when switching on kitchen appliances; two power sockets have no power.',
    'Flickering ceiling LED panel in hallway; switchboard plate feels noticeably warm to touch.'
  ],
  'Water Leakage': [
    'Water seepage noticed along bathroom ceiling corner and balcony drain pipe joint.',
    'Continuous dripping from overhead utility pipe near laundry balcony.'
  ],
  'AC / HVAC Maintenance': [
    'Master bedroom split AC is blowing ambient air instead of cooling; water leakage noticed dripping inside the room.',
    'Living room AC indoor unit produces rattling fan noise at medium speed and requires seasonal filter and coil servicing.'
  ],
  'Painting & Waterproofing': [
    'Touch-up painting required for dining area wall after minor plaster repair; neutral off-white shade.',
    'Dampness and watermark stain on bedroom ceiling corner requires waterproofing sealant coat and repaint.'
  ],
  'Doors & Windows Repair': [
    'Main entrance wooden door has swollen at the bottom edge and scrapes against the tile flooring.',
    'Balcony sliding glass door track is jammed and latch lock needs alignment.'
  ],
  'Carpentry Works': [
    'Modular kitchen cabinet hinge has detached from the frame and drawer soft-close slide is stuck.',
    'Wardrobe sliding channel needs adjustment and handle screws tightened.'
  ],
  'Appliance Repairs': [
    'Front-load washing machine vibrates excessively during high-speed spin cycle and flashes error code.',
    'Double-door refrigerator freezer section is frosting heavily while lower compartment is not cooling.'
  ],
  'Pest Control': [
    'Small cockroach activity observed behind kitchen under-counter cabinets; herbal gel pest treatment requested.',
    'Ant trail along balcony skirting and bathroom threshold; eco-friendly pest control needed.'
  ],
  'Internet / Wi-Fi Issues': [
    'Fiber optic router displays red LOS indicator intermittently; Wi-Fi connectivity drops in rear bedrooms.',
    'Wall Ethernet port in study room has no link signal and needs termination check.'
  ],
  'Other Home Issues': [
    'Curtain rod bracket came loose from ceiling in living room; needs re-anchoring with heavy-duty plugs.',
    'General home maintenance assistance required; details attached for technician inspection.'
  ],
  'Lift / Elevator Maintenance': [
    'Passenger lift produces mild jerking when stopping on floor 3 and door sensor takes longer to close.',
    'Elevator cabin intercom button and emergency ARD battery backup check requested.'
  ],
  'Water & Pump Maintenance': [
    'Booster pressure pump tripping intermittently; overhead water tank inlet valve check requested.',
    'Low domestic water pressure in tower riser line during peak morning hours.'
  ],
  'Generator / DG Set': [
    'Automatic mains failure changeover to DG backup delayed during power fluctuation.',
    'DG acoustic enclosure exhaust vibration check and scheduled oil pressure inspection needed.'
  ],
  'STP / WTP Maintenance': [
    'WTP booster pump and chlorination dosing check requested due to low treated water flow.',
    'STP treated flushing water line showing mild odor; aeration blower inspection needed.'
  ],
  'Fire Safety Systems': [
    'Floor fire hydrant landing valve pressure gauge inspection and smoke detector check requested.',
    'Corridor fire alarm sounder strobe indicator needs routine testing and calibration.'
  ],
  'Security & CCTV': [
    'Tower corridor CCTV camera feed is blurry; PoE switch port and lens cleaning requested.',
    'Main gate RFID boom barrier reader is intermittently unresponsive.'
  ],
  'Parking Management': [
    'Basement parking slot lighting dim and convex mirror alignment needed at ramp turn.',
    'Unauthorized vehicle parked in designated visitor bay near Tower lobby.'
  ],
  'Swimming Pool Maintenance': [
    'Clubhouse pool filtration circulation pressure is low and pH/chlorine balancing check is requested.',
    'Pool deck anti-skid tile edge grouting needs repair near shallow ladder.'
  ],
  'Gym & Clubhouse Maintenance': [
    'Treadmill #2 belt slips under load and display console shows incline calibration warning.',
    'Clubhouse multi-purpose hall AC vents and indoor table tennis lighting check needed.'
  ],
  'Garden & Landscaping': [
    'Automated lawn sprinkler valve near central pathway is leaking continuously and requires nozzle adjustment.',
    'Overgrown ornamental hedge trimming and podium garden drainage cleanup requested.'
  ],
  'Waste Management': [
    'Floor wet/dry waste segregation chute door latch is loose and needs sanitization.',
    'Scheduled bulk garden/packaging waste pickup requested from utility bay.'
  ],
  'Street Lights': [
    'Two perimeter pathway LED street light poles near Block entrance are flickering at night.',
    'Park walkway bollard lighting timer requires dusk-to-dawn recalibration.'
  ],
  'Community Events': [
    'Banquet hall audio/lighting setup and electrical backup support requested for upcoming community event.',
    'Common courtyard seating and sanitation support needed for weekend RWA gathering.'
  ],
  'Staff Management': [
    'Shift handover log and lobby housekeeping roster coverage review requested for evening shift.',
    'Security gate duty replacement required for afternoon shift coverage.'
  ],
  'Common Area Cleaning': [
    'Tower lobby floor scrubbing and staircase railing sanitization required.',
    'Basement parking floor sweeping and dust clearance requested near lift lobby.'
  ],
  'Other RWA Issues': [
    'Common area maintenance issue reported for RWA inspection and agency dispatch.',
    'General community infrastructure check requested.'
  ]
};

const TIME_SLOTS = [
  'Morning (09:00 AM - 12:00 PM)',
  'Afternoon (12:00 PM - 03:00 PM)',
  'Evening (03:00 PM - 06:00 PM)',
  'Night (06:00 PM - 08:00 PM)'
];

const URGENCY_LEVELS = ['Normal', 'Urgent'];

export default function ServiceRequestModal({ isOpen, onClose }) {
  const { currentUser } = useAuth();
  const { addServiceRequest } = useHousehold();
  const { addToast } = useToast();

  const today = new Date().toISOString().split('T')[0];

  const defaultApartment = currentUser?.apartmentName || '';
  const defaultTower = currentUser?.tower || currentUser?.blockName || '';

  const [formData, setFormData] = useState({
    complaintScope: 'INDIVIDUAL_UNIT',
    commonAreaType: 'APARTMENT',
    apartmentName: defaultApartment,
    towerName: defaultTower,
    placeName: '',
    category: '',
    title: '',
    description: '',
    urgency: 'Normal',
    preferredDate: today,
    preferredTimeSlot: TIME_SLOTS[0],
    instructions: ''
  });

  const [issueCategories, setIssueCategories] = useState([]);
  const [liveProperties, setLiveProperties] = useState([]);

  useEffect(() => {
    if (!isOpen || (liveProperties.length > 0 && issueCategories.length > 0)) return;
    let cancelled = false;
    residentApi.getIssueCategories('Active')
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        if (rows.length > 0) setIssueCategories(rows);
      })
      .catch(() => {});

    residentApi.getProperties()
      .then(async (res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.data?.items)
          ? res.data.items
          : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res)
              ? res
              : [];
        const active = list.filter((p) => String(p?.status || '').toLowerCase() !== 'draft');
        const detailed = await Promise.all(
          active.map(async (p) => {
            try {
              const blkRes = await residentApi.getPropertyBlocks(p.id);
              const blocks = Array.isArray(blkRes?.data)
                ? blkRes.data
                : Array.isArray(blkRes)
                  ? blkRes
                  : [];
              return { ...p, blocks };
            } catch {
              return p;
            }
          })
        );
        if (!cancelled && detailed.length > 0) {
          setLiveProperties(detailed);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isOpen, liveProperties.length, issueCategories.length]);

  const propertyNames = React.useMemo(() => {
    const set = new Set();
    if (defaultApartment) set.add(defaultApartment);
    liveProperties.forEach((p) => {
      const name = p?.name || p?.propertyName || p?.apartmentName;
      if (name && name.trim()) set.add(name.trim());
    });
    return Array.from(set);
  }, [liveProperties, defaultApartment]);

  const getTowersForApartment = React.useCallback((aptName) => {
    const matched = liveProperties.find(
      (p) => String(p?.name || p?.propertyName || p?.apartmentName || '').trim().toLowerCase() === String(aptName || '').trim().toLowerCase()
    );
    const set = new Set();
    const rawTowers = matched?.blocks || matched?.towers || [];
    const subApts = Array.isArray(matched?.apartments) ? matched.apartments : [];
    if (Array.isArray(rawTowers)) {
      rawTowers.forEach((t) => {
        const cleanName = t.name && t.name.includes(' - ') ? t.name.split(' - ')[0] : (t.name || (t.code ? `Tower ${t.code}` : ''));
        if (!cleanName) return;
        const parentApt = matched?.hasMultipleApartments && t.apartmentId
          ? subApts.find((ap) => ap.id === t.apartmentId)
          : null;
        set.add(parentApt?.name ? `${parentApt.name} - ${cleanName}` : cleanName);
      });
    }
    if (set.size === 0 && defaultTower && aptName === defaultApartment) {
      set.add(defaultTower);
    }
    return Array.from(set);
  }, [liveProperties, defaultTower, defaultApartment]);

  useEffect(() => {
    if (propertyNames.length === 0) return;
    setFormData((prev) => {
      const apt = prev.apartmentName && propertyNames.includes(prev.apartmentName)
        ? prev.apartmentName
        : propertyNames[0];
      const tows = getTowersForApartment(apt);
      const tower = prev.towerName && (tows.length === 0 || tows.includes(prev.towerName))
        ? prev.towerName
        : (tows[0] || '');
      if (apt === prev.apartmentName && tower === prev.towerName) return prev;
      return { ...prev, apartmentName: apt, towerName: tower };
    });
  }, [propertyNames, getTowersForApartment]);

  const activeMainCategory = React.useMemo(() => {
    const isCommon = formData.complaintScope === 'Common Area';
    return issueCategories.find((c) => {
      const name = String(c.name || '').toLowerCase();
      return isCommon ? name.includes('rwa') : name.includes('resident');
    }) || issueCategories[0] || null;
  }, [issueCategories, formData.complaintScope]);

  const serviceCategories = React.useMemo(() => {
    const subs = Array.isArray(activeMainCategory?.subCategories) ? activeMainCategory.subCategories : [];
    return subs.map((s) => s.name).filter(Boolean);
  }, [activeMainCategory]);

  useEffect(() => {
    if (serviceCategories.length > 0 && !serviceCategories.includes(formData.category)) {
      setFormData((prev) => ({ ...prev, category: serviceCategories[0] }));
    }
  }, [serviceCategories, formData.category]);

  const [photos, setPhotos] = useState([]);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [aiSampleIndex, setAiSampleIndex] = useState(0);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const fileInputRef = useRef(null);

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === 'category') {
      setAiSampleIndex(0);
    }
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handlePhotoUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const remainingSlots = 5 - photos.length;
    if (remainingSlots <= 0) return;

    const validFiles = files.slice(0, remainingSlots);

    validFiles.forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        const dataUrl = uploadEvent.target?.result;
        if (dataUrl) {
          setPhotos((prev) => {
            if (prev.length >= 5) return prev;
            return [...prev, dataUrl];
          });
        }
      };
      reader.readAsDataURL(file);
    });

    e.target.value = '';
  };

  const handleRemovePhoto = (index) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAIGenerate = () => {
    setIsGeneratingAI(true);
    const samples = AI_SAMPLE_DESCRIPTIONS[formData.category] || [
      `${formData.category} requires technician inspection and routine maintenance servicing.`
    ];
    const sample = samples[aiSampleIndex % samples.length];
    setAiSampleIndex((prev) => prev + 1);

    setTimeout(() => {
      setFormData((prev) => ({
        ...prev,
        description: sample
      }));
      if (errors.description) {
        setErrors((prev) => ({ ...prev, description: null }));
      }
      setIsGeneratingAI(false);
    }, 250);
  };

  const validate = () => {
    const newErrors = {};
    if (formData.complaintScope === 'Common Area') {
      if (formData.commonAreaType === 'OUTSIDE') {
        if (!formData.placeName.trim()) {
          newErrors.placeName = 'Please enter the outside area place (e.g. Park, Swimming Pool).';
        }
      } else {
        if (!formData.apartmentName.trim()) {
          newErrors.apartmentName = 'Please select or enter the apartment name.';
        }
        if (!formData.towerName.trim()) {
          newErrors.towerName = 'Please select or enter the tower name.';
        }
      }
    }
    if (!formData.category) {
      newErrors.category = 'Please select a service category.';
    }
    if (!formData.description.trim()) {
      newErrors.description = 'Please describe the problem in detail or use AI Auto-Fill.';
    }
    if (formData.complaintScope !== 'Common Area' && !formData.preferredDate) {
      newErrors.preferredDate = 'Please select your preferred date.';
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
      const isCommon = formData.complaintScope === 'Common Area';
      const isOutsideCommon = isCommon && formData.commonAreaType === 'OUTSIDE';
      const rawSentence = formData.description.trim().split(/[.\n]/)[0].trim();
      let derivedTitle = `${formData.category} Service Request`;
      if (rawSentence) {
        if (rawSentence.length <= 65) {
          derivedTitle = rawSentence;
        } else {
          const wordCut = rawSentence.slice(0, 65).replace(/\s+\S*$/, '').trim();
          derivedTitle = wordCut || rawSentence.slice(0, 65);
        }
      }

      const ticketPayload = {
        ...formData,
        apartmentName: isOutsideCommon ? 'Outside Area' : formData.apartmentName,
        towerName: isOutsideCommon ? '' : formData.towerName,
        preferredDate: isCommon ? '' : formData.preferredDate,
        preferredTimeSlot: isCommon ? '' : formData.preferredTimeSlot,
        instructions: isCommon ? '' : formData.instructions,
        requiresApproval: isCommon,
        title: derivedTitle,
        photos
      };

      const res = await addServiceRequest(ticketPayload, currentUser);
      if (res && res.success === false) {
        addToast({
          title: 'Error Creating Request',
          message: res.error || 'Something went wrong. Please try again.',
          type: 'error'
        });
        return;
      }
      const ticketId = res?.ticket?.publicId || res?.ticket?.id || res?.ticket?.serviceRequestId || '';
      const routedAgencyName = res?.ticket?.assignedAgency?.agencyName;

      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 }
        });
      } catch (e) {
        // Fallback
      }

      addToast({
        title: isCommon ? 'Sent to RWA for Approval' : 'Service Request Created!',
        message: isCommon
          ? `Common Area ticket ${ticketId} was sent to RWA${routedAgencyName ? ` (pre-routed for ${routedAgencyName})` : ''}. You will receive a Thank You notification once completed.`
          : `Ticket ${ticketId} routed${routedAgencyName ? ` to ${routedAgencyName}` : ' to estate agency'}.`,
        type: 'success'
      });

      setFormData({
        complaintScope: 'INDIVIDUAL_UNIT',
        commonAreaType: 'APARTMENT',
        apartmentName: propertyNames[0] || defaultApartment,
        towerName: getTowersForApartment(propertyNames[0] || defaultApartment)[0] || defaultTower,
        placeName: '',
        category: serviceCategories[0] || '',
        title: '',
        description: '',
        urgency: 'Normal',
        preferredDate: today,
        preferredTimeSlot: TIME_SLOTS[0],
        instructions: ''
      });
      setPhotos([]);
      setErrors({});
      onClose();
    } catch (err) {
      addToast({
        title: 'Error Creating Request',
        message: 'Something went wrong. Please try again.',
        type: 'error'
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Book a Service Request"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Request Scope: Individual Unit vs Common Area */}
          <div>
            <label className="block text-xs font-medium text-black dark:text-white mb-1">
              Request Area <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'INDIVIDUAL_UNIT', label: 'My Apartment' },
                { value: 'Common Area', label: 'Common Area' }
              ].map((opt) => {
                const active = formData.complaintScope === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, complaintScope: opt.value }))}
                    className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'glass-input text-black/80 dark:text-white/80 border-blue-200/70 dark:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {formData.complaintScope === 'Common Area' && (
              <div className="mt-2.5 space-y-2.5 p-3 rounded-xl bg-blue-50/50 dark:bg-slate-800/60 border border-blue-200/70 dark:border-slate-700">
                <div>
                  <label className="block text-[11px] font-medium text-black/80 dark:text-slate-200 mb-1">
                    Common Area Location <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { value: 'APARTMENT', label: 'Apartment & Tower' },
                      { value: 'OUTSIDE', label: 'Outside Area (Park, Pool, etc.)' }
                    ].map((opt) => {
                      const active = (formData.commonAreaType || 'APARTMENT') === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setFormData((prev) => ({ ...prev, commonAreaType: opt.value }));
                            setErrors((prev) => ({ ...prev, placeName: null, apartmentName: null, towerName: null }));
                          }}
                          className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                            active
                              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                              : 'glass-input text-black/80 dark:text-white/80 border-blue-200/70 dark:border-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(formData.commonAreaType || 'APARTMENT') === 'APARTMENT' ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-black/80 dark:text-slate-200 mb-1">
                          Apartment Name <span className="text-rose-500">*</span>
                        </label>
                        {propertyNames.length > 0 ? (
                          <select
                            name="apartmentName"
                            value={formData.apartmentName}
                            onChange={(e) => {
                              const nextApt = e.target.value;
                              const tows = getTowersForApartment(nextApt);
                              setFormData((prev) => ({
                                ...prev,
                                apartmentName: nextApt,
                                towerName: tows[0] || ''
                              }));
                              setErrors((prev) => ({ ...prev, apartmentName: null, towerName: null }));
                            }}
                            className="w-full px-3 py-2 glass-input rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white focus:outline-none"
                          >
                            {propertyNames.map((apt) => (
                              <option key={apt} value={apt}>
                                {apt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            name="apartmentName"
                            value={formData.apartmentName}
                            onChange={handleChange}
                            placeholder="Enter apartment name"
                            className="w-full px-3 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                          />
                        )}
                        {errors.apartmentName && (
                          <p className="text-[11px] text-rose-500 mt-0.5">{errors.apartmentName}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-black/80 dark:text-slate-200 mb-1">
                          Tower Name <span className="text-rose-500">*</span>
                        </label>
                        {(() => {
                          const towers = getTowersForApartment(formData.apartmentName);
                          if (towers.length > 0) {
                            return (
                              <select
                                name="towerName"
                                value={formData.towerName}
                                onChange={handleChange}
                                className="w-full px-3 py-2 glass-input rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white focus:outline-none"
                              >
                                {towers.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            );
                          }
                          return (
                            <input
                              type="text"
                              name="towerName"
                              value={formData.towerName}
                              onChange={handleChange}
                              placeholder="e.g. Tower A, Block B"
                              className="w-full px-3 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                            />
                          );
                        })()}
                        {errors.towerName && (
                          <p className="text-[11px] text-rose-500 mt-0.5">{errors.towerName}</p>
                        )}
                      </div>
                    </div>

                    <div>
                      <input
                        type="text"
                        name="placeName"
                        value={formData.placeName}
                        onChange={handleChange}
                        placeholder="Common spot inside apartment/tower (e.g. Lobby, 3rd Floor Corridor, Lift)"
                        className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div>
                      <label className="block text-[11px] font-medium text-black/80 dark:text-slate-200 mb-1">
                        Outside Area / Place <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          name="placeName"
                          value={formData.placeName}
                          onChange={handleChange}
                          placeholder="e.g. Park, Clubhouse, Main Gate, Parking"
                          className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                        />
                      </div>
                      {errors.placeName && (
                        <p className="text-[11px] text-rose-500 mt-0.5">{errors.placeName}</p>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {['Park', 'Clubhouse', 'Main Gate', 'Parking', 'Garden', 'Play Area'].map((place) => (
                        <button
                          key={place}
                          type="button"
                          onClick={() => {
                            setFormData((prev) => ({ ...prev, placeName: place }));
                            if (errors.placeName) setErrors((prev) => ({ ...prev, placeName: null }));
                          }}
                          className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer transition-all truncate ${
                            formData.placeName === place
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-white/75 dark:bg-slate-900/60 text-black/75 dark:text-slate-300 border-blue-200/70 dark:border-slate-700'
                          }`}
                        >
                          <MapPin className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{place}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

               
              </div>
            )}
          </div>

          {/* Category & Urgency */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-black dark:text-white mb-1">
                {activeMainCategory ? activeMainCategory.name : 'Service Category'} <span className="text-rose-500">*</span>
              </label>
              <select
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="w-full px-3.5 py-2 glass-input rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white focus:outline-none"
              >
                {serviceCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-black dark:text-white mb-1">
                Urgency Level <span className="text-rose-500">*</span>
              </label>
              <select
                name="urgency"
                value={formData.urgency}
                onChange={handleChange}
                className="w-full px-3.5 py-2 glass-input rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white focus:outline-none"
              >
                {URGENCY_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Photo Upload Area - Optional, Multiple photos with Camera trigger */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-black dark:text-white">
                Photos <span className="text-black/45 dark:text-slate-400 font-normal"></span>
              </label>
              {photos.length > 0 && (
                <span className="text-[11px] font-medium text-blue-600 dark:text-sky-400">
                  {photos.length} of 5 attached
                </span>
              )}
            </div>

            {/* Hidden native file input supporting multiple images and mobile camera */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoUpload}
              className="hidden"
            />

            <div className="p-2.5 sm:p-3 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-dashed border-blue-200/80 dark:border-slate-700/80 backdrop-blur-md">
              <div className="flex items-center gap-2.5 flex-wrap">
                {/* Add Photo Tile */}
                {photos.length < 5 && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-dashed border-blue-400/60 dark:border-sky-500/50 bg-blue-50/50 dark:bg-slate-700/40 hover:bg-blue-100/60 dark:hover:bg-slate-700/70 text-blue-600 dark:text-sky-300 flex flex-col items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer group shrink-0"
                    title="Take or upload photo"
                  >
                    <Camera className="w-5 h-5 group-hover:scale-110 transition-transform" strokeWidth={1.8} />
                    <span className="text-[10px] font-medium leading-none">Add Photo</span>
                  </button>
                )}

                {/* Uploaded thumbnails with X delete and click-to-preview popup */}
                {photos.map((photo, idx) => (
                  <div
                    key={idx}
                    className="relative group w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-white/80 dark:border-slate-600 shadow-xs shrink-0 cursor-pointer"
                    onClick={() => setPreviewPhoto(photo)}
                    title="Click to view full photo"
                  >
                    <img
                      src={photo}
                      alt={`Problem issue photo ${idx + 1}`}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="text-[10px] text-white font-medium bg-black/60 px-1.5 py-0.5 rounded-md backdrop-blur-xs">
                        View
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemovePhoto(idx);
                      }}
                      title="Remove photo"
                      aria-label={`Remove photo ${idx + 1}`}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/80 hover:bg-rose-600 text-white flex items-center justify-center transition-colors shadow-xs cursor-pointer"
                    >
                      <X className="w-3 h-3" strokeWidth={2} />
                    </button>
                  </div>
                ))}

                {photos.length === 0 && (
                  <div className="flex-1 py-1 px-1.5 text-left">
                    <p className="text-xs font-medium text-black/80 dark:text-white/90">
                      Upload photos
                    </p>
                   
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Detailed Problem Description with AI Auto-Fill button */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-black dark:text-white">
                Detailed Problem Description <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={handleAIGenerate}
                disabled={isGeneratingAI}
                title={`Auto-generate sample description for ${formData.category}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gradient-to-r from-blue-500/15 via-sky-400/20 to-blue-600/15 dark:from-blue-500/25 dark:via-sky-400/25 dark:to-blue-600/25 border border-blue-300/70 dark:border-sky-400/50 text-blue-700 dark:text-sky-300 hover:bg-blue-500/25 active:scale-95 text-[11px] font-medium transition-all shadow-xs cursor-pointer"
              >
                <Sparkles
                  className={`w-3.5 h-3.5 text-blue-600 dark:text-sky-400 ${
                    isGeneratingAI ? 'animate-spin' : ''
                  }`}
                />
                <span>{isGeneratingAI ? 'Generating...' : 'AI Auto-Fill'}</span>
              </button>
            </div>
            <textarea
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder={`Describe the ${formData.category.toLowerCase()} issue or click 'AI Auto-Fill' above...`}
              className={`w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none ${
                errors.description ? 'border-rose-400 bg-rose-50/20' : ''
              }`}
            />
            {errors.description && (
              <p className="text-[11px] text-rose-500 mt-1 font-medium">{errors.description}</p>
            )}
          </div>

          {/* Preferred Date, Time Slot & Entry Instructions (only for Own Flat requests — RWA handles Common Area scheduling) */}
          {formData.complaintScope !== 'Common Area' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-black dark:text-white mb-1">
                    Preferred Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="preferredDate"
                    min={today}
                    value={formData.preferredDate}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                  />
                  {errors.preferredDate && (
                    <p className="text-[11px] text-rose-500 mt-1 font-medium">{errors.preferredDate}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-black dark:text-white mb-1">
                    Preferred Time Slot <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="preferredTimeSlot"
                    value={formData.preferredTimeSlot}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl font-medium text-black dark:text-white focus:outline-none"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-black dark:text-white mb-1">
                  Entry Instructions / Notes
                </label>
                <input
                  type="text"
                  name="instructions"
                  value={formData.instructions}
                  onChange={handleChange}
                  placeholder="e.g. Please ring bell twice, dog at home"
                  className="w-full px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl focus:outline-none"
                />
              </div>
            </>
          )}

          {/* Footer: Frosted Glass Icon-Only Action Cards */}
          <FormActionFooter
            onCancel={onClose}
            submitting={submitting}
            submitLabel="Submit Service Request"
          />
        </form>
      </Modal>

      {/* Lightbox Preview Modal for uploaded photos */}
      <ImagePreviewModal
        isOpen={!!previewPhoto}
        onClose={() => setPreviewPhoto(null)}
        src={previewPhoto}
        alt="Service Issue Photo"
      />
    </>
  );
}
