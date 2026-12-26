export type Lang = 'en' | 'hi';

export type UserRole = 'student' | 'faculty' | 'driver' | 'admin';

export interface AppUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  driverId: number | null;
  emailVerified?: boolean;
  preferredLang: Lang;
}

export interface Driver {
  id: number;
  employeeCode: string;
  name: string;
  phone: string;
  email: string;
  licenseNumber: string;
  experienceYears: number;
  photoUrl: string;
  status: string;
  isDeleted?: boolean;
  hasLoginAccount?: boolean;
  assignedBuses?: {
    id: number;
    displayNumber: string;
    vehicleNumberPlate: string;
    busNumber: string;
    route: RouteInfo | null;
  }[];
}

export interface RouteInfo {
  id: number;
  routeCode: string;
  name: string;
  nameHi: string;
  description: string;
  startPoint: string;
  endPoint: string;
  departureTime?: string;
  arrivalTime?: string;
  estimatedDuration: string;
  totalDistanceKm?: number;
  operationalNote?: string;
  lastUpdatedBy?: string;
  lastUpdatedByRole?: string;
  lastUpdatedAt?: string;
  status: string;
  isDeleted?: boolean;
  stops?: StopInfo[];
  capacity?: RouteCapacity | null;
  busCount?: number;
  primaryBusPhoto?: string;
  primaryBusNumber?: string;
  primaryDisplayNumber?: string;
  primaryVehiclePlate?: string;
  buses?: {
    id: number;
    displayNumber: string;
    vehicleNumberPlate: string;
    busNumber: string;
    modelName?: string;
    photoUrl?: string;
    capacity: number;
    occupiedSeats?: number;
    availableSeats?: number;
    driverName: string;
    driverPhone?: string;
    campusStatus?: string;
    campusEnteredAt?: string | null;
    campusExitedAt?: string | null;
  }[];
}

export interface RouteChangeLogStopSnapshot {
  id: number;
  name: string;
  nameHi: string;
  landmark: string;
  sequenceOrder: number;
  arrivalTime: string;
  distanceKm?: number;
}

export interface RouteChangeLog {
  id: number;
  routeId: number;
  routeCode: string;
  busNumber: string;
  driverId: number | null;
  driverName: string;
  reason: string;
  summary: string;
  previousDepartureTime: string;
  previousArrivalTime: string;
  previousStops: RouteChangeLogStopSnapshot[];
  newDepartureTime: string;
  newArrivalTime: string;
  newStops: RouteChangeLogStopSnapshot[];
  reverted: boolean;
  revertedAt?: string;
  createdAt: string;
}

export interface CampusGateLog {
  id: number;
  busId: number;
  displayNumber: string;
  vehicleNumberPlate: string;
  busNumber: string;
  action: 'entered' | 'left' | 'reset_entry' | 'reset_exit' | string;
  statusLabel: string;
  date: string;
  time: string;
  timestamp: string;
  markedBy: string;
}

export interface StopInfo {
  id: number;
  routeId: number;
  name: string;
  nameHi: string;
  landmark: string;
  sequenceOrder: number;
  distanceKm?: number;
  arrivalTime: string;
  isDeleted?: boolean;
  route?: RouteInfo | null;
}

export interface SeatInfo {
  id: number;
  busId: number;
  side: 'Left' | 'Right' | string;
  rowNumber: number;
  seatNumber: number;
  label: string;
  seatLocation: string;
  status: 'available' | 'occupied' | 'damaged' | string;
  damageNote: string;
  passenger?: {
    id: number;
    fullName: string;
    passengerType: string;
    identifier: string;
    stopName: string;
    expiryDate: string;
    status?: string;
  } | null;
}

export interface BusInfo {
  id: number;
  displayNumber: string;
  vehicleNumberPlate: string;
  busNumber: string;
  vehicleId: string;
  modelName: string;
  capacity: number;
  photoUrl: string;
  routeId: number | null;
  driverId: number | null;
  rowsCount: number;
  leftSeatsPerRow: number;
  rightSeatsPerRow: number;
  campusEntryStatus: 'not_entered' | 'entered';
  campusEnteredAt: string | null;
  campusExitStatus: 'not_left' | 'left';
  campusExitedAt: string | null;
  campusStatus: 'Not Yet Entered' | 'Entered Campus' | 'Left Campus' | string;
  status: string;
  isDeleted?: boolean;
  driver?: Driver | null;
  route?: RouteInfo | null;
  seats?: SeatInfo[];
  totalSeats?: number;
  occupiedSeats?: number;
  availableSeats?: number;
  damagedSeats?: number;
  passengers?: RegistrationInfo[];
}

export interface RouteCapacity {
  routeId: number;
  routeCode: string;
  routeName: string;
  totalBuses: number;
  totalSeats: number;
  usableCapacity: number;
  occupiedSeats: number;
  availableSeats: number;
  damagedSeats: number;
  extraRegistrations: number;
  needsAdditionalBus: boolean;
}

export interface RegistrationInfo {
  id: number;
  userId: number | null;
  passengerType: 'student' | 'faculty' | string;
  fullName: string;
  identifier: string;
  collegeId: string;
  department: string;
  designation: string;
  phone: string;
  email: string;
  address: string;
  emergencyContact: string;
  stopId: number | null;
  routeId: number | null;
  busId: number | null;
  seatId: number | null;
  allowPassengerSeatChoice?: boolean;
  registrationDate: string;
  graduationDate: string;
  expiryDate: string;
  status: 'active' | 'extra_waitlist' | 'expired' | 'cancelled' | string;
  previousStatus?: string;
  previousBusId?: number | null;
  previousRouteId?: number | null;
  previousSeatId?: number | null;
  previousAllowSeatChoice?: boolean;
  isDeleted?: boolean;
  expiryNotice: string;
  route: RouteInfo | null;
  bus: BusInfo | null;
  stop: StopInfo | null;
  seat: SeatInfo | null;
  driver: Driver | null;
}

export interface GroupMessage {
  id: number;
  routeId: number;
  busId: number | null;
  senderName: string;
  senderRole: string;
  category: string;
  message: string;
  isDeleted?: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  targetRole: string;
  userId?: number | null;
  driverId: number | null;
  routeId: number | null;
  registrationId: number | null;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface SupportRequest {
  id: number;
  registrationId: number | null;
  passengerName: string;
  passengerEmail: string;
  busId: number | null;
  seatId: number | null;
  routeId: number | null;
  category: string;
  subject: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved' | string;
  adminResponse: string;
  resolvedAction: string;
  createdAt: string;
  bus?: BusInfo | null;
  seat?: SeatInfo | null;
  route?: RouteInfo | null;
}

export interface AdminOverviewData {
  stats: {
    students: number;
    faculty: number;
    drivers: number;
    buses: number;
    routes: number;
    activeReservations: number;
    occupiedSeats: number;
    availableSeats: number;
    damagedSeats: number;
    extraRegistrations: number;
    expiredRegistrations: number;
    openSupportRequests: number;
    routesRequiringAdditionalBus: number;
    busesEnteredCampus: number;
    busesNotYetEntered: number;
    busesLeftCampus: number;
    busesNotYetLeft: number;
  };
  routes: RouteInfo[];
  stops: StopInfo[];
  drivers: Driver[];
  buses: BusInfo[];
  registrations: RegistrationInfo[];
  supportRequests: SupportRequest[];
  notifications: NotificationItem[];
  additionalBusAlerts: RouteCapacity[];
  groupMessages: GroupMessage[];
  routeChangeLogs?: RouteChangeLog[];
  campusLogs?: CampusGateLog[];
}

export interface DriverPanelData {
  driver: Driver;
  assignedBuses: BusInfo[];
  routes: {
    route: RouteInfo;
    stops: StopInfo[];
    capacity: RouteCapacity | null;
    passengers: RegistrationInfo[];
    messages: GroupMessage[];
  }[];
  notifications: NotificationItem[];
}
