// Resident data barrel — all INITIAL_* exports are now empty arrays/objects.
// Live data is loaded from the API via residentApi in HouseholdContext and AuthContext.
// These stubs exist so any legacy import of INITIAL_* doesn't crash the build.

export const INITIAL_HOUSEHOLD = null;
export const INITIAL_USERS = [];
export const INITIAL_VISITORS = [];
export const INITIAL_PRE_APPROVED_PASSES = [];
export const INITIAL_VEHICLES = [];
export const INITIAL_NOTIFICATIONS = [];
export const INITIAL_ANNOUNCEMENTS = [];
export const INITIAL_ACTIVITY_LOGS = [];
export const INITIAL_SERVICE_REQUESTS = [];
export const INITIAL_PETS = [];
export const INITIAL_AMENITIES = [];
export const INITIAL_AMENITY_BOOKINGS = [];
