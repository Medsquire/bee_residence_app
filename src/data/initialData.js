/**
 * Initial Seed Data for BEE Residence
 * Represents Flat 1204, Tower A, Bee Hive Residency
 */

export const INITIAL_HOUSEHOLD = {
  id: 'HH-BLR-1204',
  apartmentName: 'Bee Hive Residency',
  tower: 'Tower A',
  flatNumber: '1204',
  floor: 12,
  block: 'Wing 1',
  intercom: '1204',
  ownerName: 'Rajesh Kumar',
  headId: 'USR-001',
  societyAddress: 'Outer Ring Road, Bellandur, Bengaluru, Karnataka 560103',
  parkingSlots: ['B2-P45', 'B2-P46 (EV)']
};

export const INITIAL_USERS = [
  {
    id: 'USR-001',
    name: 'Rajesh Kumar',
    phone: '9876543210',
    fullPhone: '+91 98765 43210',
    email: 'rajesh.kumar@example.com',
    role: 'HEAD', // Household Head
    relationship: 'Self',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
    isHead: true,
    moveInDate: '2023-04-15'
  },
  {
    id: 'USR-002',
    name: 'Priya Kumar',
    phone: '9876543211',
    fullPhone: '+91 98765 43211',
    email: 'priya.kumar@example.com',
    role: 'MEMBER', // Household Member
    relationship: 'Spouse',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=250',
    isHead: false,
    moveInDate: '2023-04-15'
  },
  {
    id: 'USR-003',
    name: 'Sunita Kumar',
    phone: '9876543212',
    fullPhone: '+91 98765 43212',
    email: 'sunita.k@example.com',
    role: 'MEMBER',
    relationship: 'Mother',
    avatar: 'https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?auto=format&fit=crop&q=80&w=250',
    isHead: false,
    moveInDate: '2023-06-01'
  },
  {
    id: 'USR-004',
    name: 'Rohan Kumar',
    phone: '9876543213',
    fullPhone: '+91 98765 43213',
    email: 'rohan.k@example.com',
    role: 'MEMBER',
    relationship: 'Son',
    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=250',
    isHead: false,
    moveInDate: '2023-04-15'
  }
];

export const INITIAL_VISITORS = [
  {
    id: 'VIS-901',
    name: 'Amazon Delivery (Delivery Agent)',
    visitorType: 'Courier',
    category: 'Courier',
    company: 'Amazon India',
    phone: '+91 91234 56789',
    vehicleNumber: 'KA 03 HK 2819',
    purpose: 'Package delivery for Flat 1204',
    photo: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&q=80&w=250',
    status: 'Pending', // Pending, Approved, Rejected, Completed
    arrivedAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(), // 8 minutes ago
    gateNumber: 'Main Gate (Gate 1)',
    guardName: 'Ramesh Singh (Guard ID #42)',
    decisionBy: null,
    decidedAt: null,
    decisionNote: null,
    itemsToLeave: '2 Parcels'
  },
  {
    id: 'VIS-902',
    name: 'Swiggy Food Delivery',
    visitorType: 'Food Delivery',
    category: 'Food Delivery',
    company: 'Swiggy',
    phone: '+91 98112 34567',
    vehicleNumber: 'KA 05 ER 9012',
    purpose: 'Lunch order delivery',
    photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=250',
    status: 'Pending',
    arrivedAt: new Date(Date.now() - 1000 * 60 * 2).toISOString(), // 2 minutes ago
    gateNumber: 'Tower A Entrance',
    guardName: 'Sunil Nair (Guard ID #18)',
    decisionBy: null,
    decidedAt: null,
    decisionNote: null,
    itemsToLeave: 'Food container bag'
  },
  {
    id: 'VIS-903',
    name: 'Amit Sharma & Family',
    visitorType: 'Friends',
    category: 'Friends',
    company: '',
    phone: '+91 97654 32109',
    vehicleNumber: 'KA 51 MB 1024',
    purpose: 'Weekend tea and social visit',
    photo: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=250',
    status: 'Approved',
    arrivedAt: new Date(Date.now() - 1000 * 60 * 65).toISOString(),
    gateNumber: 'Main Gate (Gate 1)',
    guardName: 'Ramesh Singh (Guard ID #42)',
    decisionBy: 'Rajesh Kumar',
    decidedAt: new Date(Date.now() - 1000 * 60 * 64).toISOString(),
    decisionNote: 'Authorized for Flat 1204 entry'
  },
  {
    id: 'VIS-904',
    name: 'Urban Company Electrician',
    visitorType: 'Service Technician',
    category: 'Service Technician',
    company: 'Urban Company',
    phone: '+91 99001 12233',
    vehicleNumber: 'KA 01 AB 7788',
    purpose: 'Balcony light wiring inspection',
    photo: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&q=80&w=250',
    status: 'Completed',
    arrivedAt: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    completedAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    gateNumber: 'Service Gate (Gate 3)',
    guardName: 'Gopal Verma (Guard ID #09)',
    decisionBy: 'Priya Kumar',
    decidedAt: new Date(Date.now() - 1000 * 60 * 179).toISOString(),
    decisionNote: 'Allowed with tool bag'
  },
  {
    id: 'VIS-905',
    name: 'Unverified Sales Rep',
    visitorType: 'Other',
    category: 'Other',
    company: 'Direct Marketing',
    phone: '+91 98888 77777',
    vehicleNumber: 'None (Walk-in)',
    purpose: 'Credit card promotions',
    photo: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=250',
    status: 'Rejected',
    arrivedAt: new Date(Date.now() - 1000 * 60 * 360).toISOString(),
    gateNumber: 'Main Gate (Gate 1)',
    guardName: 'Ramesh Singh (Guard ID #42)',
    decisionBy: 'Rajesh Kumar',
    decidedAt: new Date(Date.now() - 1000 * 60 * 358).toISOString(),
    decisionNote: 'Resident denied unsolicited sales entry'
  }
];

export const INITIAL_SERVICE_REQUESTS = [
  {
    id: 'TKT-2026-745',
    category: 'Air Conditioning',
    title: 'Master Bedroom AC cooling low & filter cleaning',
    description: 'Daikin 1.5 ton split AC in master bedroom not cooling effectively. Might need gas pressure check and general seasonal servicing.',
    urgency: 'Normal',
    status: 'Submitted',
    preferredDate: '2026-11-14',
    preferredTimeSlot: 'Afternoon (12:00 PM - 03:00 PM)',
    confirmedDate: null,
    confirmedTimeSlot: null,
    technician: null,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    createdBy: 'Rajesh Kumar',
    photos: [],
    history: [
      { status: 'Submitted', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(), note: 'Request submitted by Rajesh Kumar' }
    ]
  },
  {
    id: 'TKT-2026-819',
    category: 'Plumbing',
    title: 'Kitchen sink pipe dripping water',
    description: 'The drainage pipe beneath the kitchen sink has a slow leak at the U-joint. Water accumulates on the cabinet floor.',
    urgency: 'High',
    status: 'Assigned',
    preferredDate: '2026-11-13',
    preferredTimeSlot: 'Morning (09:00 AM - 12:00 PM)',
    confirmedDate: '2026-11-13',
    confirmedTimeSlot: '11:00 AM',
    technician: {
      name: 'Mohammad Farooq',
      phone: '+91 98450 12345',
      agency: 'Society Maintenance Facility',
      rating: 4.8
    },
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    createdBy: 'Priya Kumar',
    photos: [],
    history: [
      { status: 'Submitted', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), note: 'Request submitted by Priya Kumar' },
      { status: 'Assigned', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(), note: 'Technician Mohammad Farooq assigned for 13 Nov, 11:00 AM' }
    ]
  },
  {
    id: 'TKT-2026-902',
    category: 'Painting',
    title: 'Balcony safety grill touch-up & rust proofing',
    description: 'Balcony railing iron bars showing corrosion marks after monsoon rains.',
    urgency: 'Normal',
    status: 'In Progress',
    preferredDate: '2026-11-13',
    preferredTimeSlot: 'Morning (09:00 AM - 12:00 PM)',
    confirmedDate: '2026-11-13',
    confirmedTimeSlot: '10:00 AM',
    technician: {
      name: 'Arjun Das',
      phone: '+91 97412 88990',
      agency: 'Bee Hive Resident Services',
      rating: 4.7
    },
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(),
    createdBy: 'Rajesh Kumar',
    photos: [],
    history: [
      { status: 'Submitted', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(), note: 'Request submitted' },
      { status: 'Assigned', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 20).toISOString(), note: 'Technician Arjun Das assigned' },
      { status: 'In Progress', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), note: 'Work commenced on site' }
    ]
  },
  {
    id: 'TKT-2026-612',
    category: 'Electrical Repairs',
    title: 'Living room chandelier switch sparking',
    description: 'Switch box on North living room wall makes buzzing/sparking noise when turned on. Repaired immediately for safety.',
    urgency: 'Urgent',
    status: 'Completed',
    preferredDate: '2026-11-10',
    preferredTimeSlot: 'Morning (09:00 AM - 12:00 PM)',
    confirmedDate: '2026-11-10',
    confirmedTimeSlot: '11:00 AM',
    technician: {
      name: 'Ravi Teja',
      phone: '+91 98800 55443',
      agency: 'Bee Hive Resident Services',
      rating: 4.9
    },
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    completedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    createdBy: 'Rajesh Kumar',
    photos: [],
    history: [
      { status: 'Submitted', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(), note: 'Request logged' },
      { status: 'Assigned', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 68).toISOString(), note: 'Ravi Teja assigned' },
      { status: 'In Progress', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(), note: 'Technician on premise' },
      { status: 'Completed', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(), note: 'Replaced rocker switch and tightened MCB terminal' }
    ]
  },
  {
    id: 'TKT-2026-508',
    category: 'Water Pump and Motor',
    title: 'Water filter cartridge & RO membrane change',
    description: 'Scheduled semi-annual RO service and sediment pre-filter replacement.',
    urgency: 'Normal',
    status: 'Closed',
    preferredDate: '2026-11-05',
    preferredTimeSlot: 'Afternoon (12:00 PM - 03:00 PM)',
    confirmedDate: '2026-11-05',
    confirmedTimeSlot: '01:30 PM',
    technician: {
      name: 'Karthik Rao',
      phone: '+91 99011 44556',
      agency: 'PureWater Solutions',
      rating: 5.0
    },
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 160).toISOString(),
    completedAt: new Date(Date.now() - 1000 * 60 * 60 * 140).toISOString(),
    closedAt: new Date(Date.now() - 1000 * 60 * 60 * 130).toISOString(),
    createdBy: 'Priya Kumar',
    photos: [],
    history: [
      { status: 'Submitted', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 160).toISOString(), note: 'Request logged' },
      { status: 'Assigned', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 155).toISOString(), note: 'Technician assigned' },
      { status: 'In Progress', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 145).toISOString(), note: 'Filter replacement executed' },
      { status: 'Completed', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 140).toISOString(), note: 'Service concluded' },
      { status: 'Closed', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 130).toISOString(), note: 'Resident signed completion receipt' }
    ]
  },
  {
    id: 'TKT-2026-441',
    category: 'Apartment Issues',
    title: 'Bathroom geyser heating coil replacement',
    description: 'Guest bathroom geyser tripping MCB whenever switched on. Heating element needs replacement.',
    urgency: 'High',
    status: 'On Hold',
    holdReason: 'Waiting for original OEM 2kW heating element delivery from distributor',
    preferredDate: '2026-11-11',
    preferredTimeSlot: 'Morning (09:00 AM - 12:00 PM)',
    confirmedDate: '2026-11-11',
    confirmedTimeSlot: '11:30 AM',
    technician: {
      name: 'Ravi Teja',
      phone: '+91 98800 55443',
      agency: 'Bee Hive Resident Services',
      rating: 4.9
    },
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    createdBy: 'Rajesh Kumar',
    photos: [],
    history: [
      { status: 'Submitted', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(), note: 'Request submitted' },
      { status: 'Assigned', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 40).toISOString(), note: 'Technician Ravi Teja assigned' },
      { status: 'On Hold', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 20).toISOString(), note: 'Placed on hold: Waiting for OEM 2kW heating coil' }
    ]
  },
  {
    id: 'TKT-2026-319',
    category: 'Cleaning',
    title: 'Sofa upholstery deep shampooing',
    description: 'Living room 5-seater fabric sofa dry foam cleaning.',
    urgency: 'Normal',
    status: 'Cancelled',
    preferredDate: '2026-11-08',
    preferredTimeSlot: 'Morning (09:00 AM - 12:00 PM)',
    confirmedDate: null,
    confirmedTimeSlot: null,
    technician: null,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 120).toISOString(),
    cancelledAt: new Date(Date.now() - 1000 * 60 * 60 * 115).toISOString(),
    createdBy: 'Rajesh Kumar',
    photos: [],
    history: [
      { status: 'Submitted', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 120).toISOString(), note: 'Request logged' },
      { status: 'Cancelled', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 115).toISOString(), note: 'Cancelled by resident' }
    ]
  }
];

export const INITIAL_PRE_APPROVED_PASSES = [
  {
    id: 'BEE-PASS-84920',
    guestName: 'Vikram & Ananya Malhotra',
    guestPhone: '+91 99112 23344',
    category: 'Guest / Family',
    purpose: 'Sunday dinner gathering at Flat 1204',
    expectedDate: '2026-10-25',
    expectedTime: '07:30 PM',
    validUntil: '2026-10-25T23:59:00.000Z',
    validityLabel: 'Valid for 6 hours on 25 Oct 2026',
    vehicleNumber: 'KA 04 MM 5566',
    otp: '482910',
    qrPayload: 'BEE-PASS-84920|FLAT1204|482910|MALHOTRA',
    instructions: 'Please park in visitor slot V-12 near Clubhouse.',
    status: 'Active', // Active, Used, Expired, Cancelled
    createdBy: 'Rajesh Kumar',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString()
  },
  {
    id: 'BEE-PASS-73201',
    guestName: 'Deepak Verma (Interior Stylist)',
    guestPhone: '+91 98223 34455',
    category: 'Contractor',
    purpose: 'Measurements for study room bookshelf',
    expectedDate: '2026-10-24',
    expectedTime: '03:00 PM',
    validUntil: '2026-10-24T18:00:00.000Z',
    validityLabel: 'Valid 3:00 PM - 6:00 PM on 24 Oct 2026',
    vehicleNumber: 'KA 03 JL 1122',
    otp: '719304',
    qrPayload: 'BEE-PASS-73201|FLAT1204|719304|VERMA',
    instructions: 'Service entry allowed with tape & catalog.',
    status: 'Active',
    createdBy: 'Priya Kumar',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 20).toISOString()
  },
  {
    id: 'BEE-PASS-61049',
    guestName: 'Kavita Menon (Doctor visit)',
    guestPhone: '+91 97334 45566',
    category: 'Guest / Family',
    purpose: 'Home wellness checkup for mother',
    expectedDate: '2026-10-22',
    expectedTime: '11:00 AM',
    validUntil: '2026-10-22T14:00:00.000Z',
    validityLabel: 'Used at Gate 1 on 22 Oct 2026',
    vehicleNumber: 'KA 01 EK 9900',
    otp: '839214',
    qrPayload: 'BEE-PASS-61049|FLAT1204|839214|MENON',
    instructions: 'Direct elevator access to 12th floor.',
    status: 'Used',
    usedAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    createdBy: 'Rajesh Kumar',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString()
  }
];

export const INITIAL_VEHICLES = [
  {
    id: 'VEH-001',
    type: 'Car', // Car, Two-Wheeler, Electric Vehicle, Other
    registrationNumber: 'KA 01 MJ 4521',
    makeModel: 'Tata Nexon EV Max',
    color: 'Intense Teal',
    ownerId: 'USR-001',
    ownerName: 'Rajesh Kumar',
    parkingSlot: 'B2-P46 (EV)',
    rfidTag: 'BEE-RFID-9941',
    status: 'Active',
    verifiedAt: '2023-04-20',
    photo: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&q=80&w=300'
  },
  {
    id: 'VEH-002',
    type: 'Two-Wheeler',
    registrationNumber: 'KA 03 EK 8812',
    makeModel: 'Ather 450X Gen 3',
    color: 'Space Grey',
    ownerId: 'USR-002',
    ownerName: 'Priya Kumar',
    parkingSlot: 'B2-P45',
    rfidTag: 'BEE-RFID-8120',
    status: 'Active',
    verifiedAt: '2023-05-10',
    photo: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&q=80&w=300'
  },
  {
    id: 'VEH-003',
    type: 'Car',
    registrationNumber: 'KA 51 Z 1904',
    makeModel: 'Hyundai i20 Asta',
    color: 'Polar White',
    ownerId: 'USR-001',
    ownerName: 'Rajesh Kumar',
    parkingSlot: 'B2-P45',
    rfidTag: 'BEE-RFID-6321',
    status: 'Active',
    verifiedAt: '2023-04-20',
    photo: 'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&q=80&w=300'
  }
];

export const INITIAL_NOTIFICATIONS = [
  {
    id: 'NOTIF-101',
    title: 'Visitor Request Pending Approval',
    message: 'Amazon Delivery is waiting at Main Gate (Gate 1) with 2 parcels for Flat 1204.',
    category: 'Visitors', // Visitors, Services, Community, System
    timestamp: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
    isRead: false,
    priority: 'High',
    relatedType: 'visitor',
    relatedId: 'VIS-901',
    link: '/visitors'
  },
  {
    id: 'NOTIF-102',
    title: 'Visitor Request Pending Approval',
    message: 'Swiggy Food Delivery has arrived at Tower A Entrance for Flat 1204.',
    category: 'Visitors',
    timestamp: new Date(Date.now() - 1000 * 60 * 2).toISOString(),
    isRead: false,
    priority: 'High',
    relatedType: 'visitor',
    relatedId: 'VIS-902',
    link: '/visitors'
  },
  {
    id: 'NOTIF-103',
    title: 'Service Request Scheduled',
    message: 'Technician Mohammad Farooq has been assigned for Plumbing ticket TKT-2026-819 on 24 Oct at 10:30 AM.',
    category: 'Services',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    isRead: false,
    priority: 'Normal',
    relatedType: 'service',
    relatedId: 'TKT-2026-819',
    link: '/services'
  },
  {
    id: 'NOTIF-104',
    title: 'Water Supply Notice (Tower A & B)',
    message: 'Overhead tank cleaning scheduled tomorrow from 10:00 AM to 02:00 PM. Please store sufficient water.',
    category: 'Community',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 22).toISOString(),
    isRead: true,
    priority: 'Normal',
    relatedType: 'announcement',
    relatedId: 'ANN-301',
    link: '/notifications'
  },
  {
    id: 'NOTIF-105',
    title: 'Guest Pass Created',
    message: 'Digital pass BEE-PASS-84920 generated for Vikram & Ananya Malhotra for 25 Oct.',
    category: 'Visitors',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
    isRead: true,
    priority: 'Low',
    relatedType: 'pass',
    relatedId: 'BEE-PASS-84920',
    link: '/visitors?tab=pre-approved'
  }
];

export const INITIAL_ANNOUNCEMENTS = [
  {
    id: 'ANN-301',
    title: 'Water Supply Maintenance & Tank Disinfection',
    date: '2026-10-24',
    badge: 'Facility Notice',
    severity: 'Warning',
    summary: 'Planned water cutoff in Tower A & B between 10:00 AM and 02:00 PM for bi-monthly sanitization.',
    details: 'The Estate Management team will conduct thorough mechanical scrubbing and UV disinfection of the overhead water reservoirs for Towers A and B. Please store domestic water for morning requirements. Sump supply will resume promptly by 2:15 PM.'
  },
  {
    id: 'ANN-302',
    title: 'Diwali Mela & Annual General Meeting (AGM) 2026',
    date: '2026-10-31',
    badge: 'Community Event',
    severity: 'Info',
    summary: 'Join us at the Central Amphitheatre for food stalls, cultural dances, and society financial review.',
    details: 'All residents and owners are cordially invited to celebrate the Festival of Lights together. Stall registration for home bakers and artisans is open at the Clubhouse front desk. The formal AGM will begin at 4:30 PM followed by light displays and music.'
  },
  {
    id: 'ANN-303',
    title: 'EV Charging Bay Expansion in Basement 2',
    date: '2026-11-05',
    badge: 'Infrastructure',
    severity: 'Success',
    summary: '8 new 7.4 kW Level-2 AC chargers installed and activated near Pillar 45-52.',
    details: 'Residents with registered electric 4-wheelers and 2-wheelers can now activate RFID card tap-and-charge at the newly commissioned stations. Sub-metered billing will reflect on your monthly maintenance invoice.'
  }
];

export const INITIAL_ACTIVITY_LOGS = [
  {
    id: 'LOG-001',
    actorName: 'Priya Kumar',
    actorRole: 'MEMBER',
    action: 'Logged service request for Kitchen plumbing leak (TKT-2026-819)',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
    icon: 'wrench'
  },
  {
    id: 'LOG-002',
    actorName: 'Rajesh Kumar',
    actorRole: 'HEAD',
    action: 'Approved guest entry for Amit Sharma & Family at Gate 1',
    timestamp: new Date(Date.now() - 1000 * 60 * 65).toISOString(),
    icon: 'user-check'
  },
  {
    id: 'LOG-003',
    actorName: 'Rajesh Kumar',
    actorRole: 'HEAD',
    action: 'Created advance visitor pass BEE-PASS-84920 for Vikram Malhotra',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
    icon: 'ticket'
  },
  {
    id: 'LOG-004',
    actorName: 'Priya Kumar',
    actorRole: 'MEMBER',
    action: 'Verified technician Urban Company entry at Service Gate 3',
    timestamp: new Date(Date.now() - 1000 * 60 * 179).toISOString(),
    icon: 'shield-check'
  }
];

export const EMERGENCY_CONTACTS = [
  { title: 'Main Gate Security Intercom', phone: '101 / +91 80 4455 0101', role: '24x7 Security' },
  { title: 'Tower A Lobby Concierge', phone: '102 / +91 80 4455 0102', role: 'Lobby Desk' },
  { title: 'Estate Facility Manager (Arvind Rao)', phone: '+91 99887 76655', role: 'Maintenance & Repairs' },
  { title: 'Bee Hive Society Helpdesk', phone: '+91 80 4455 0000', role: 'Administrative Queries' },
  { title: 'Local Police Station (Bellandur)', phone: '112 / +91 80 2294 2568', role: 'Emergency Services' },
  { title: 'Sakra World Hospital Ambulance', phone: '108 / +91 80 4969 4969', role: 'Medical Emergency' }
];

export const INITIAL_PETS = [
  {
    id: 'PET-001',
    name: 'Bruno',
    species: 'Dog',
    breed: 'Golden Retriever',
    age: '2.5 Years',
    gender: 'Male',
    photo: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&q=80&w=400',
    tagNumber: 'BEE-PET-1204-A',
    microchipId: '985141002345678',
    vaccinated: true,
    vaccineExpiry: '15 Mar 2027',
    notes: 'Friendly with children. Cleared for society pet park access.'
  },
  {
    id: 'PET-002',
    name: 'Milo',
    species: 'Cat',
    breed: 'Persian Blue',
    age: '1.5 Years',
    gender: 'Female',
    photo: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&q=80&w=400',
    tagNumber: 'BEE-PET-1204-B',
    microchipId: '985141009876543',
    vaccinated: true,
    vaccineExpiry: '20 Jan 2027',
    notes: 'Indoor apartment cat. Fully vaccinated against rabies and FPV.'
  }
];

export const INITIAL_AMENITIES = [
  {
    id: 'AMN-001',
    name: 'Grand Banquet & Function Hall',
    category: 'Hall',
    capacity: '150 Guests',
    location: 'Clubhouse, Level 1',
    timings: '09:00 AM – 11:00 PM',
    rate: '₹ 5,000 / slot + refundable deposit',
    image: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&q=80&w=600',
    description: 'Air-conditioned multi-purpose banquet hall with stage, AV sound system, banquet seating, and food catering pantry.',
    rules: 'Music allowed until 10:00 PM. Outside catering allowed. Cleaning deposit applies.',
    slotDuration: 'Half Day / Full Day',
    slots: ['Morning (09:00 AM – 03:00 PM)', 'Evening (05:00 PM – 11:00 PM)', 'Full Day (09:00 AM – 11:00 PM)']
  },
  {
    id: 'AMN-002',
    name: 'Party Lawn & Gazebo Deck',
    category: 'Lawn',
    capacity: '80 Guests',
    location: 'Clubhouse Gardens',
    timings: '04:00 PM – 10:30 PM',
    rate: '₹ 2,500 / slot',
    image: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&q=80&w=600',
    description: 'Open-air lush manicured lawn with ambient fairy lights, barbecue counter, and shaded pavilion.',
    rules: 'Ideal for get-togethers and birthday celebrations. Moderate acoustic sound levels.',
    slotDuration: 'Evening Slot',
    slots: ['Evening (04:00 PM – 07:30 PM)', 'Night (07:30 PM – 10:30 PM)']
  },
  {
    id: 'AMN-003',
    name: 'Indoor Badminton Court',
    category: 'Sports',
    capacity: '4 Players',
    location: 'Clubhouse, Level 2',
    timings: '06:00 AM – 10:00 PM',
    rate: 'Free for Residents (1 hr/day)',
    image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&q=80&w=600',
    description: 'BWF standard synthetic wooden court with professional LED glare-free lighting and air cooling.',
    rules: 'Non-marking sports shoes mandatory. Max 2 slots per flat per week.',
    slotDuration: '1 Hour Slots',
    slots: ['06:00 AM – 07:00 AM', '07:00 AM – 08:00 AM', '06:00 PM – 07:00 PM', '07:00 PM – 08:00 PM', '08:00 PM – 09:00 PM']
  },
  {
    id: 'AMN-004',
    name: 'Rooftop Infinity Swimming Pool',
    category: 'Aquatics',
    capacity: '25 Swimmers',
    location: 'Clubhouse Rooftop, Level 4',
    timings: '06:30 AM – 09:30 PM',
    rate: 'Resident Pass Included',
    image: 'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&q=80&w=600',
    description: 'Temperature-regulated infinity swimming pool with separate kids splash pool, sun loungers, and lifeguard on duty.',
    rules: 'Proper synthetic nylon swimwear required. Shower before entering.',
    slotDuration: 'Open Access / Lane Booking',
    slots: ['Morning Slot (06:30 AM – 10:00 AM)', 'Afternoon Slot (04:00 PM – 07:00 PM)', 'Evening Slot (07:00 PM – 09:30 PM)']
  },
  {
    id: 'AMN-005',
    name: 'Private Mini Theatre',
    category: 'Entertainment',
    capacity: '24 Seats',
    location: 'Clubhouse, Level 2',
    timings: '10:00 AM – 11:00 PM',
    rate: '₹ 1,200 / 3 hr screening',
    image: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&q=80&w=600',
    description: '4K laser projection screening room with Dolby Atmos surround sound, luxury recliners, and streaming setup (Netflix/Hotstar/AppleTV).',
    rules: 'No heavy greasy snacks inside. Maximum 24 occupants.',
    slotDuration: '3 Hours',
    slots: ['Matinee (11:00 AM – 02:00 PM)', 'Evening Show (04:00 PM – 07:00 PM)', 'Night Show (08:00 PM – 11:00 PM)']
  },
  {
    id: 'AMN-006',
    name: 'Clubhouse Health & Fitness Gym',
    category: 'Fitness',
    capacity: '20 Persons',
    location: 'Clubhouse, Level 1',
    timings: '05:30 AM – 10:30 PM',
    rate: 'Resident Access',
    image: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&q=80&w=600',
    description: 'Fully equipped fitness center with LifeFitness treadmills, ellipticals, free weights, resistance machines, and stretch mats.',
    rules: 'Carry gym towel and water bottle. Clean machines after use.',
    slotDuration: 'Open Resident Access',
    slots: ['Morning (05:30 AM – 11:00 AM)', 'Evening (05:00 PM – 10:30 PM)']
  }
];

export const INITIAL_AMENITY_BOOKINGS = [
  {
    id: 'BKG-001',
    amenityId: 'AMN-001',
    amenityName: 'Grand Banquet & Function Hall',
    bookedBy: 'Rajesh Kumar',
    flatNumber: 'Flat 1204',
    date: '2026-11-21',
    slot: 'Evening (05:00 PM – 11:00 PM)',
    purpose: 'Aarav Birthday Celebration (50 guests)',
    status: 'Confirmed',
    guestCount: 50,
    bookingRef: 'BEE-HALL-8492',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 36).toISOString()
  },
  {
    id: 'BKG-002',
    amenityId: 'AMN-003',
    amenityName: 'Indoor Badminton Court',
    bookedBy: 'Priya Kumar',
    flatNumber: 'Flat 1204',
    date: '2026-11-14',
    slot: '07:00 AM – 08:00 AM',
    purpose: 'Morning practice session',
    status: 'Confirmed',
    guestCount: 2,
    bookingRef: 'BEE-SPRT-1093',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString()
  }
];
