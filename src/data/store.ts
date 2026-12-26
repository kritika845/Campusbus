import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DATA_DIR = path.resolve(__dirname);
export const DATA_FILE = path.join(DATA_DIR, 'campusbus_data.json');

// Authentic English-only CDGI Indore yellow bus & uniformed student image paths
export const CDGI_HERO_IMG = '/src/assets/images/cdgi_yellow_bus_hero_1798289357599.jpg';
export const CDGI_BUS_12_IMG = '/src/assets/images/cdgi_bus_12_windshield_1798292101970.jpg';
export const CDGI_BUS_11_IMG = '/src/assets/images/cdgi_bus_11_windshield_1798292100656.jpg';
export const CDGI_BUS_9_IMG = '/src/assets/images/cdgi_bus_9_windshield_1798292102262.jpg';
export const CDGI_BUS_8_IMG = '/src/assets/images/cdgi_bus_8_windshield_1798292101882.jpg';
export const CDGI_STUDENTS_IMG = '/src/assets/images/cdgi_students_boarding_bus12_1798292103657.jpg';
export const CDGI_DRIVER_IMG_1 = '/src/assets/images/driver_avatar_1_1798191961013.jpg';
export const CDGI_DRIVER_IMG_2 = '/src/assets/images/driver_avatar_2_1798191960252.jpg';

export interface DbDriver {
  id: number;
  employeeCode: string;
  name: string;
  phone: string;
  email: string;
  licenseNumber: string;
  experienceYears: number;
  photoUrl: string;
  status: string;
  isDeleted: boolean;
  createdAt: string;
}

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  passwordHash: string;
  role: 'student' | 'faculty' | 'driver' | 'admin';
  driverId: number | null;
  emailVerified: boolean;
  preferredLang: 'en' | 'hi';
  createdAt: string;
}

export interface DbSession {
  tokenHash: string;
  userId: number;
  createdAt: string;
  expiresAt: string;
}

export interface DbRoute {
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
  isDeleted: boolean;
  createdAt: string;
}

export interface DbRouteStopSnapshot {
  id: number;
  name: string;
  nameHi: string;
  landmark: string;
  sequenceOrder: number;
  arrivalTime: string;
  distanceKm?: number;
}

export interface DbRouteChangeLog {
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
  previousStops: DbRouteStopSnapshot[];
  newDepartureTime: string;
  newArrivalTime: string;
  newStops: DbRouteStopSnapshot[];
  reverted: boolean;
  revertedAt?: string;
  createdAt: string;
}

export interface DbCampusGateLog {
  id: number;
  busId: number;
  displayNumber: string;
  vehicleNumberPlate: string;
  busNumber: string;
  action: 'entered' | 'left' | 'reset_entry' | 'reset_exit';
  statusLabel: string;
  date: string;
  time: string;
  timestamp: string;
  markedBy: string;
}

export interface DbBus {
  id: number;
  displayNumber: string;       // Front windshield number, e.g. "12"
  vehicleNumberPlate: string;  // Legal registration plate, e.g. "MP09AB1234"
  busNumber: string;           // Canonical display string: "Bus No. 12"
  vehicleId: string;           // Synced with legal vehicleNumberPlate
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
  campusStatus: 'Not Yet Entered' | 'Entered Campus' | 'Left Campus';
  status: string;
  isDeleted: boolean;
  createdAt: string;
}

export interface DbStop {
  id: number;
  routeId: number;
  name: string;
  nameHi: string;
  landmark: string;
  sequenceOrder: number;
  distanceKm?: number;
  arrivalTime: string;
  isDeleted: boolean;
  createdAt: string;
}

export interface DbSeat {
  id: number;
  busId: number;
  side: 'Left' | 'Right' | string;
  rowNumber: number;
  seatNumber: number;
  label: string;
  seatLocation: string;
  status: 'available' | 'occupied' | 'damaged' | string;
  damageNote: string;
}

export interface DbRegistration {
  id: number;
  userId: number | null;
  passengerType: 'student' | 'faculty';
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
  allowPassengerSeatChoice: boolean;
  registrationDate: string;
  graduationDate: string;
  expiryDate: string;
  status: 'active' | 'extra_waitlist' | 'expired' | 'cancelled';
  previousStatus: string;
  previousBusId: number | null;
  previousRouteId: number | null;
  previousSeatId: number | null;
  previousAllowSeatChoice: boolean;
  isDeleted: boolean;
  expiryNotice: string;
  createdAt: string;
}

export interface DbGroupMessage {
  id: number;
  routeId: number;
  busId: number | null;
  senderName: string;
  senderRole: string;
  category: string;
  message: string;
  isDeleted: boolean;
  createdAt: string;
}

export interface DbNotification {
  id: number;
  targetRole: string;
  userId: number | null;
  driverId: number | null;
  routeId: number | null;
  registrationId: number | null;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface DbSupportRequest {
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
}

export interface CampusBusDatabase {
  meta: {
    institution: string;
    city: string;
    dataNotice: string;
    version: number;
    updatedAt: string;
  };
  counters: Record<string, number>;
  drivers: DbDriver[];
  users: DbUser[];
  sessions: DbSession[];
  routes: DbRoute[];
  buses: DbBus[];
  stops: DbStop[];
  seats: DbSeat[];
  registrations: DbRegistration[];
  groupMessages: DbGroupMessage[];
  notifications: DbNotification[];
  supportRequests: DbSupportRequest[];
  routeChangeLogs: DbRouteChangeLog[];
  campusLogs: DbCampusGateLog[];
}

export function hashPasswordLocal(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordLocal(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysISO(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayBusLabel(displayNumber: string): string {
  const clean = String(displayNumber || '').trim().replace(/^bus\s*no\.?\s*/i, '');
  return clean ? `Bus No. ${clean}` : 'Bus';
}

export function computeCampusStatus(
  entryStatus: 'not_entered' | 'entered',
  exitStatus: 'not_left' | 'left',
): 'Not Yet Entered' | 'Entered Campus' | 'Left Campus' {
  if (exitStatus === 'left') return 'Left Campus';
  if (entryStatus === 'entered') return 'Entered Campus';
  return 'Not Yet Entered';
}

export function makeSeatLabel(side: string, rowNumber: number, seatNumber: number): string {
  const prefix = side === 'Left' ? 'L' : 'R';
  return `${prefix}${rowNumber}-${seatNumber}`;
}

export function formatSeatLocation(side: string, rowNumber: number, seatNumber: number): string {
  const sideLabel = side === 'Right' ? 'Right Side' : 'Left Side';
  return `${sideLabel} – Row ${rowNumber} – Seat ${seatNumber}`;
}

// Left Side seats numbered from 1, Right Side seats numbered from 5 (e.g. Left 1, 2 & Right 5, 6)
function generateSeatsForBus(
  startId: number,
  busId: number,
  rowsCount: number,
  leftSeatsPerRow: number,
  rightSeatsPerRow: number,
): { seats: DbSeat[]; nextId: number } {
  const list: DbSeat[] = [];
  let id = startId;
  for (let row = 1; row <= rowsCount; row += 1) {
    for (let idx = 1; idx <= leftSeatsPerRow; idx += 1) {
      const seatNumber = idx;
      list.push({
        id: id++,
        busId,
        side: 'Left',
        rowNumber: row,
        seatNumber,
        label: makeSeatLabel('Left', row, seatNumber),
        seatLocation: formatSeatLocation('Left', row, seatNumber),
        status: 'available',
        damageNote: '',
      });
    }
    for (let idx = 1; idx <= rightSeatsPerRow; idx += 1) {
      const seatNumber = 4 + idx; // 5, 6, ...
      list.push({
        id: id++,
        busId,
        side: 'Right',
        rowNumber: row,
        seatNumber,
        label: makeSeatLabel('Right', row, seatNumber),
        seatLocation: formatSeatLocation('Right', row, seatNumber),
        status: 'available',
        damageNote: '',
      });
    }
  }
  return { seats: list, nextId: id };
}

function buildSeedData(): CampusBusDatabase {
  const now = new Date();
  const nowIso = now.toISOString();
  const today = todayISO();
  const nextYear = addDaysISO(365);
  const grad2027 = '2027-06-30';
  const grad2028 = '2028-06-30';
  const yesterday = addDaysISO(-5);

  const sampleEntryDate1 = new Date(now.getTime() - 25 * 60 * 1000);
  const sampleEntryDate3 = new Date(now.getTime() - 18 * 60 * 1000);

  const fmtTime = (d: Date) =>
    d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  const drivers: DbDriver[] = [
    {
      id: 1,
      employeeCode: 'CDGI-DRV-101',
      name: 'Rajesh Sharma',
      phone: '9826011001',
      email: 'driver@cdgi.edu.in',
      licenseNumber: 'MP09-2016-004112',
      experienceYears: 10,
      photoUrl: CDGI_DRIVER_IMG_2,
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 2,
      employeeCode: 'CDGI-DRV-102',
      name: 'Mahesh Verma',
      phone: '9826011002',
      email: 'mahesh.verma@cdgi.edu.in',
      licenseNumber: 'MP09-2017-008921',
      experienceYears: 8,
      photoUrl: CDGI_DRIVER_IMG_1,
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 3,
      employeeCode: 'CDGI-DRV-103',
      name: 'Suresh Patidar',
      phone: '9826011003',
      email: 'suresh.patidar@cdgi.edu.in',
      licenseNumber: 'MP09-2018-011234',
      experienceYears: 7,
      photoUrl: CDGI_DRIVER_IMG_2,
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 4,
      employeeCode: 'CDGI-DRV-104',
      name: 'Dinesh Solanki',
      phone: '9826011004',
      email: 'dinesh.solanki@cdgi.edu.in',
      licenseNumber: 'MP09-2019-015678',
      experienceYears: 6,
      photoUrl: CDGI_DRIVER_IMG_1,
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 5,
      employeeCode: 'CDGI-DRV-105',
      name: 'Ramesh Choudhary',
      phone: '9826011005',
      email: 'ramesh.choudhary@cdgi.edu.in',
      licenseNumber: 'MP09-2015-002345',
      experienceYears: 12,
      photoUrl: CDGI_DRIVER_IMG_2,
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
  ];

  // Realistic Indore road routes ending at Chameli Devi Group of Institutions, Umrikheda, Near Toll Booth, Khandwa Road, Indore 452020
  const routes: DbRoute[] = [
    {
      id: 1,
      routeCode: 'RT-01',
      name: 'Vijay Nagar – Palasia – Khandwa Road – CDGI Campus',
      nameHi: 'विजय नगर – पलासिया – खंडवा रोड – सीडीजीआई परिसर',
      description: 'AB Road & Khandwa Road corridor via LIG, Palasia, Geeta Bhawan, Navlakha, Bhawarkua, and IT Park to CDGI Umrikheda (~22 km).',
      startPoint: 'Vijay Nagar Square',
      endPoint: 'CDGI Campus, Umrikheda, Khandwa Road',
      departureTime: '07:45',
      arrivalTime: '08:40',
      estimatedDuration: '55 mins',
      totalDistanceKm: 22.0,
      operationalNote: '',
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 2,
      routeCode: 'RT-02',
      name: 'Rajwada – Sapna Sangeeta – Bhawarkua – CDGI Campus',
      nameHi: 'राजवाड़ा – सपना संगीता – भंवरकुआं – सीडीजीआई परिसर',
      description: 'Central Indore corridor via Regal Square, Shivaji Vatika, Sapna Sangeeta, Bhawarkua, and Tejaji Nagar Bypass to CDGI (~17.5 km).',
      startPoint: 'Rajwada Circle',
      endPoint: 'CDGI Campus, Umrikheda, Khandwa Road',
      departureTime: '07:55',
      arrivalTime: '08:40',
      estimatedDuration: '45 mins',
      totalDistanceKm: 17.5,
      operationalNote: '',
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 3,
      routeCode: 'RT-03',
      name: 'Annapurna – Ring Road – IT Park – CDGI Campus',
      nameHi: 'अन्नपूर्णा – रिंग रोड – आईटी पार्क – सीडीजीआई परिसर',
      description: 'West/South corridor via Footi Kothi, Chanakya Puri, Choithram Mandi, and IT Park Square to CDGI (~15.5 km). Demo: Bus No. 9 is FULL with 1 waitlisted student.',
      startPoint: 'Annapurna Mandir Square',
      endPoint: 'CDGI Campus, Umrikheda, Khandwa Road',
      departureTime: '08:00',
      arrivalTime: '08:40',
      estimatedDuration: '40 mins',
      totalDistanceKm: 15.5,
      operationalNote: '',
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 4,
      routeCode: 'RT-04',
      name: 'Rau Circle – Bypass – Umrikheda – CDGI Campus',
      nameHi: 'राऊ सर्कल – बायपास – उमरीखेड़ा – सीडीजीआई परिसर',
      description: 'Southern bypass shuttle via Rajendra Nagar, Bicholi Mardana Link, Tejaji Nagar Square, and Umrikheda Toll Booth (~16.5 km).',
      startPoint: 'Rau Circle',
      endPoint: 'CDGI Campus, Umrikheda, Khandwa Road',
      departureTime: '08:02',
      arrivalTime: '08:40',
      estimatedDuration: '38 mins',
      totalDistanceKm: 16.5,
      operationalNote: '',
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
  ];

  // Realistic road-ordered stops with cumulative road distances (km) & realistic arrival times
  const stops: DbStop[] = [
    // RT-01: Vijay Nagar → AB Road → Khandwa Road → CDGI Campus (22.0 km, 55 mins)
    { id: 1, routeId: 1, name: 'Vijay Nagar Square', nameHi: 'विजय नगर चौराहा', landmark: 'Near Apollo Tower, AB Road', sequenceOrder: 1, distanceKm: 0.0, arrivalTime: '07:45', isDeleted: false, createdAt: nowIso },
    { id: 2, routeId: 1, name: 'LIG Square', nameHi: 'एलआईजी चौराहा', landmark: 'AB Road BRTS Stop', sequenceOrder: 2, distanceKm: 3.5, arrivalTime: '07:54', isDeleted: false, createdAt: nowIso },
    { id: 3, routeId: 1, name: 'Palasia Square', nameHi: 'पलासिया चौराहा', landmark: 'Old Palasia Signal', sequenceOrder: 3, distanceKm: 6.2, arrivalTime: '08:02', isDeleted: false, createdAt: nowIso },
    { id: 4, routeId: 1, name: 'Geeta Bhawan Square', nameHi: 'गीता भवन चौराहा', landmark: 'Near Geeta Bhawan Mandir', sequenceOrder: 4, distanceKm: 7.4, arrivalTime: '08:06', isDeleted: false, createdAt: nowIso },
    { id: 5, routeId: 1, name: 'Navlakha Square', nameHi: 'नवलखा चौराहा', landmark: 'Navlakha Bus Stand Crossing', sequenceOrder: 5, distanceKm: 9.8, arrivalTime: '08:13', isDeleted: false, createdAt: nowIso },
    { id: 6, routeId: 1, name: 'Bhawarkua Square', nameHi: 'भंवरकुआं चौराहा', landmark: 'Near Apple Hospital', sequenceOrder: 6, distanceKm: 11.8, arrivalTime: '08:19', isDeleted: false, createdAt: nowIso },
    { id: 7, routeId: 1, name: 'IT Park Square, Khandwa Road', nameHi: 'आईटी पार्क चौराहा, खंडवा रोड', landmark: 'Crystal IT Park Signal', sequenceOrder: 7, distanceKm: 14.5, arrivalTime: '08:26', isDeleted: false, createdAt: nowIso },
    { id: 8, routeId: 1, name: 'CDGI Campus, Umrikheda', nameHi: 'सीडीजीआई परिसर, उमरीखेड़ा', landmark: 'Near Toll Booth, Khandwa Road', sequenceOrder: 8, distanceKm: 22.0, arrivalTime: '08:40', isDeleted: false, createdAt: nowIso },

    // RT-02: Rajwada → Regal → Sapna Sangeeta → Bhawarkua → Tejaji Nagar → CDGI (17.5 km, 45 mins)
    { id: 9, routeId: 2, name: 'Rajwada Circle', nameHi: 'राजवाड़ा सर्कल', landmark: 'Central Square Pickup', sequenceOrder: 1, distanceKm: 0.0, arrivalTime: '07:55', isDeleted: false, createdAt: nowIso },
    { id: 10, routeId: 2, name: 'Regal Square', nameHi: 'रीगल चौराहा', landmark: 'Near Gandhi Hall', sequenceOrder: 2, distanceKm: 2.1, arrivalTime: '08:02', isDeleted: false, createdAt: nowIso },
    { id: 11, routeId: 2, name: 'Shivaji Vatika', nameHi: 'शिवाजी वाटिका', landmark: 'Collectorate Link Road', sequenceOrder: 3, distanceKm: 4.0, arrivalTime: '08:08', isDeleted: false, createdAt: nowIso },
    { id: 12, routeId: 2, name: 'Sapna Sangeeta Road', nameHi: 'सपना संगीता रोड', landmark: 'Main Cinema Signal', sequenceOrder: 4, distanceKm: 6.5, arrivalTime: '08:15', isDeleted: false, createdAt: nowIso },
    { id: 13, routeId: 2, name: 'Bhawarkua Square', nameHi: 'भंवरकुआं चौराहा', landmark: 'Bholaram Ustad Marg Turn', sequenceOrder: 5, distanceKm: 8.2, arrivalTime: '08:20', isDeleted: false, createdAt: nowIso },
    { id: 14, routeId: 2, name: 'Tejaji Nagar Bypass', nameHi: 'तेजाजी नगर बायपास', landmark: 'Khandwa Road Junction', sequenceOrder: 6, distanceKm: 12.8, arrivalTime: '08:30', isDeleted: false, createdAt: nowIso },
    { id: 15, routeId: 2, name: 'CDGI Campus, Umrikheda', nameHi: 'सीडीजीआई परिसर, उमरीखेड़ा', landmark: 'Academic Block Gate', sequenceOrder: 7, distanceKm: 17.5, arrivalTime: '08:40', isDeleted: false, createdAt: nowIso },

    // RT-03: Annapurna → Footi Kothi → Choithram → IT Park → CDGI (15.5 km, 40 mins)
    { id: 16, routeId: 3, name: 'Annapurna Mandir Square', nameHi: 'अन्नपूर्णा मंदिर चौराहा', landmark: 'Main Temple Gate', sequenceOrder: 1, distanceKm: 0.0, arrivalTime: '08:00', isDeleted: false, createdAt: nowIso },
    { id: 17, routeId: 3, name: 'Footi Kothi Square', nameHi: 'फूटी कोठी चौराहा', landmark: 'Ring Road Crossing', sequenceOrder: 2, distanceKm: 2.2, arrivalTime: '08:06', isDeleted: false, createdAt: nowIso },
    { id: 18, routeId: 3, name: 'Chanakya Puri Square', nameHi: 'चाणक्यपुरी चौराहा', landmark: 'West Ring Road Stop', sequenceOrder: 3, distanceKm: 4.8, arrivalTime: '08:13', isDeleted: false, createdAt: nowIso },
    { id: 19, routeId: 3, name: 'Choithram Mandi Circle', nameHi: 'चोइथराम मंडी सर्कल', landmark: 'Near Choithram Hospital', sequenceOrder: 4, distanceKm: 7.2, arrivalTime: '08:20', isDeleted: false, createdAt: nowIso },
    { id: 20, routeId: 3, name: 'IT Park Square, Khandwa Road', nameHi: 'आईटी पार्क चौराहा, खंडवा रोड', landmark: 'Khandwa Road Flyover', sequenceOrder: 5, distanceKm: 9.8, arrivalTime: '08:27', isDeleted: false, createdAt: nowIso },
    { id: 21, routeId: 3, name: 'CDGI Campus, Umrikheda', nameHi: 'सीडीजीआई परिसर, उमरीखेड़ा', landmark: 'Main Parking Bay', sequenceOrder: 6, distanceKm: 15.5, arrivalTime: '08:40', isDeleted: false, createdAt: nowIso },

    // RT-04: Rau → Rajendra Nagar → Bicholi Mardana → Tejaji Nagar → Umrikheda Toll → CDGI (16.5 km, 38 mins)
    { id: 22, routeId: 4, name: 'Rau Circle', nameHi: 'राऊ सर्कल', landmark: 'AB Road Highway Point', sequenceOrder: 1, distanceKm: 0.0, arrivalTime: '08:02', isDeleted: false, createdAt: nowIso },
    { id: 23, routeId: 4, name: 'Rajendra Nagar Square', nameHi: 'राजेंद्र नगर चौराहा', landmark: 'Main AB Road Stop', sequenceOrder: 2, distanceKm: 3.4, arrivalTime: '08:10', isDeleted: false, createdAt: nowIso },
    { id: 24, routeId: 4, name: 'Bicholi Mardana Link', nameHi: 'बिचौली मर्दाना लिंक', landmark: 'Southern Ring Connector', sequenceOrder: 3, distanceKm: 6.5, arrivalTime: '08:17', isDeleted: false, createdAt: nowIso },
    { id: 25, routeId: 4, name: 'Tejaji Nagar Square', nameHi: 'तेजाजी नगर चौराहा', landmark: 'Khandwa Road Turn', sequenceOrder: 4, distanceKm: 10.6, arrivalTime: '08:26', isDeleted: false, createdAt: nowIso },
    { id: 26, routeId: 4, name: 'Umrikheda Toll Booth', nameHi: 'उमरीखेड़ा टोल बूथ', landmark: 'Khandwa Road Toll Plaza', sequenceOrder: 5, distanceKm: 14.2, arrivalTime: '08:34', isDeleted: false, createdAt: nowIso },
    { id: 27, routeId: 4, name: 'CDGI Campus, Umrikheda', nameHi: 'सीडीजीआई परिसर, उमरीखेड़ा', landmark: 'Central Shuttle Bay', sequenceOrder: 6, distanceKm: 16.5, arrivalTime: '08:40', isDeleted: false, createdAt: nowIso },
  ];

  // Separate Bus Display Number (front windshield) and legal Vehicle Number Plate
  const buses: DbBus[] = [
    {
      id: 1,
      displayNumber: '12',
      vehicleNumberPlate: 'MP09AB1234',
      busNumber: 'Bus No. 12',
      vehicleId: 'MP09AB1234',
      modelName: 'Tata Starbus Ultra 40 (Yellow)',
      capacity: 16,
      photoUrl: CDGI_BUS_12_IMG,
      routeId: 1,
      driverId: 1,
      rowsCount: 4,
      leftSeatsPerRow: 2,
      rightSeatsPerRow: 2,
      campusEntryStatus: 'entered',
      campusEnteredAt: sampleEntryDate1.toISOString(),
      campusExitStatus: 'not_left',
      campusExitedAt: null,
      campusStatus: 'Entered Campus',
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 2,
      displayNumber: '11',
      vehicleNumberPlate: 'MP09AB1102',
      busNumber: 'Bus No. 11',
      vehicleId: 'MP09AB1102',
      modelName: 'Ashok Leyland Campus Coach (Yellow)',
      capacity: 16,
      photoUrl: CDGI_BUS_11_IMG,
      routeId: 2,
      driverId: 2,
      rowsCount: 4,
      leftSeatsPerRow: 2,
      rightSeatsPerRow: 2,
      campusEntryStatus: 'not_entered',
      campusEnteredAt: null,
      campusExitStatus: 'not_left',
      campusExitedAt: null,
      campusStatus: 'Not Yet Entered',
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 3,
      displayNumber: '9',
      vehicleNumberPlate: 'MP09CD0908',
      busNumber: 'Bus No. 9',
      vehicleId: 'MP09CD0908',
      modelName: 'Artemisia CDGI Coach (Yellow)',
      capacity: 16,
      photoUrl: CDGI_BUS_9_IMG,
      routeId: 3,
      driverId: 3,
      rowsCount: 4,
      leftSeatsPerRow: 2,
      rightSeatsPerRow: 2,
      campusEntryStatus: 'entered',
      campusEnteredAt: sampleEntryDate3.toISOString(),
      campusExitStatus: 'not_left',
      campusExitedAt: null,
      campusStatus: 'Entered Campus',
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 4,
      displayNumber: '8',
      vehicleNumberPlate: 'MP09EF0815',
      busNumber: 'Bus No. 8',
      vehicleId: 'MP09EF0815',
      modelName: 'Tata Starbus Campus Shuttle (Yellow)',
      capacity: 16,
      photoUrl: CDGI_BUS_8_IMG,
      routeId: 4,
      driverId: 4,
      rowsCount: 4,
      leftSeatsPerRow: 2,
      rightSeatsPerRow: 2,
      campusEntryStatus: 'not_entered',
      campusEnteredAt: null,
      campusExitStatus: 'not_left',
      campusExitedAt: null,
      campusStatus: 'Not Yet Entered',
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 5,
      displayNumber: '10',
      vehicleNumberPlate: 'MP09GH1020',
      busNumber: 'Bus No. 10',
      vehicleId: 'MP09GH1020',
      modelName: 'Tata Starbus Reserve (Yellow)',
      capacity: 16,
      photoUrl: CDGI_STUDENTS_IMG,
      routeId: null,
      driverId: 5,
      rowsCount: 4,
      leftSeatsPerRow: 2,
      rightSeatsPerRow: 2,
      campusEntryStatus: 'not_entered',
      campusEnteredAt: null,
      campusExitStatus: 'not_left',
      campusExitedAt: null,
      campusStatus: 'Not Yet Entered',
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 6,
      displayNumber: '14',
      vehicleNumberPlate: 'MP09JK1404',
      busNumber: 'Bus No. 14',
      vehicleId: 'MP09JK1404',
      modelName: 'Ashok Leyland Standby (Yellow)',
      capacity: 16,
      photoUrl: CDGI_HERO_IMG,
      routeId: null,
      driverId: null,
      rowsCount: 4,
      leftSeatsPerRow: 2,
      rightSeatsPerRow: 2,
      campusEntryStatus: 'not_entered',
      campusEnteredAt: null,
      campusExitStatus: 'not_left',
      campusExitedAt: null,
      campusStatus: 'Not Yet Entered',
      status: 'active',
      isDeleted: false,
      createdAt: nowIso,
    },
  ];

  // Generate physical seats for all 6 buses (16 seats each = 96 total)
  // Left Side: Seat 1, 2 · Right Side: Seat 5, 6
  const seats: DbSeat[] = [];
  let seatIdCursor = 1;
  for (const bus of buses) {
    const gen = generateSeatsForBus(
      seatIdCursor,
      bus.id,
      bus.rowsCount,
      bus.leftSeatsPerRow,
      bus.rightSeatsPerRow,
    );
    seats.push(...gen.seats);
    seatIdCursor = gen.nextId;
  }

  // Mark one sample seat damaged on Bus No. 11 (R3-6) for realistic maintenance workflow
  const damagedSeat = seats.find((s) => s.busId === 2 && s.label === 'R3-6');
  if (damagedSeat) {
    damagedSeat.status = 'damaged';
    damagedSeat.damageNote = 'Loose armrest reported during morning inspection.';
  }

  // Demo Login Accounts
  const users: DbUser[] = [
    {
      id: 1,
      uid: 'cdgi_admin_1',
      email: 'admin@cdgi.edu.in',
      displayName: 'CDGI Transport Admin',
      passwordHash: hashPasswordLocal('Admin@123'),
      role: 'admin',
      driverId: null,
      emailVerified: true,
      preferredLang: 'en',
      createdAt: nowIso,
    },
    {
      id: 2,
      uid: 'cdgi_driver_1',
      email: 'driver@cdgi.edu.in',
      displayName: 'Rajesh Sharma',
      passwordHash: hashPasswordLocal('Driver@123'),
      role: 'driver',
      driverId: 1,
      emailVerified: true,
      preferredLang: 'en',
      createdAt: nowIso,
    },
    {
      id: 3,
      uid: 'cdgi_student_1',
      email: 'student@cdgi.edu.in',
      displayName: 'Kritika Chouhan',
      passwordHash: hashPasswordLocal('Student@123'),
      role: 'student',
      driverId: null,
      emailVerified: true,
      preferredLang: 'en',
      createdAt: nowIso,
    },
    {
      id: 4,
      uid: 'cdgi_faculty_1',
      email: 'faculty@cdgi.edu.in',
      displayName: 'Dr. Amit Kulkarni',
      passwordHash: hashPasswordLocal('Faculty@123'),
      role: 'faculty',
      driverId: null,
      emailVerified: true,
      preferredLang: 'en',
      createdAt: nowIso,
    },
  ];

  const markSeat = (busId: number, label: string): number | null => {
    const s = seats.find((st) => st.busId === busId && st.label === label);
    if (!s) return null;
    s.status = 'occupied';
    return s.id;
  };

  const registrations: DbRegistration[] = [
    // --- RT-01 / Bus No. 12 (MP09AB1234) — Open seats available ---
    {
      id: 1,
      userId: 3,
      passengerType: 'student',
      fullName: 'Kritika Chouhan',
      identifier: '0827CS241042',
      collegeId: 'CDGI-ST-24042',
      department: 'CSE',
      designation: '',
      phone: '9826033001',
      email: 'student@cdgi.edu.in',
      address: 'Scheme No. 54, Vijay Nagar, Indore',
      emergencyContact: '9826033999',
      stopId: 1,
      routeId: 1,
      busId: 1,
      seatId: markSeat(1, 'L1-1'),
      allowPassengerSeatChoice: false,
      registrationDate: today,
      graduationDate: grad2028,
      expiryDate: grad2028,
      status: 'active',
      previousStatus: 'active',
      previousBusId: 1,
      previousRouteId: 1,
      previousSeatId: seats.find((s) => s.busId === 1 && s.label === 'L1-1')?.id ?? null,
      previousAllowSeatChoice: false,
      isDeleted: false,
      expiryNotice: '',
      createdAt: nowIso,
    },
    {
      id: 2,
      userId: 4,
      passengerType: 'faculty',
      fullName: 'Dr. Amit Kulkarni',
      identifier: 'EMP-CDGI-014',
      collegeId: '',
      department: 'Computer Science & Engg',
      designation: 'Associate Professor',
      phone: '9826033002',
      email: 'faculty@cdgi.edu.in',
      address: 'Old Palasia, Indore',
      emergencyContact: '9826033888',
      stopId: 3,
      routeId: 1,
      busId: 1,
      seatId: markSeat(1, 'R1-5'),
      allowPassengerSeatChoice: false,
      registrationDate: today,
      graduationDate: '',
      expiryDate: nextYear,
      status: 'active',
      previousStatus: 'active',
      previousBusId: 1,
      previousRouteId: 1,
      previousSeatId: seats.find((s) => s.busId === 1 && s.label === 'R1-5')?.id ?? null,
      previousAllowSeatChoice: false,
      isDeleted: false,
      expiryNotice: '',
      createdAt: nowIso,
    },
    {
      id: 3,
      userId: null,
      passengerType: 'student',
      fullName: 'Aarav Patel',
      identifier: '0827CS231015',
      collegeId: 'CDGI-ST-23015',
      department: 'CSE',
      designation: '',
      phone: '9826033003',
      email: 'aarav.patel@cdgi.edu.in',
      address: 'LIG Colony, Indore',
      emergencyContact: '9826033093',
      stopId: 2,
      routeId: 1,
      busId: 1,
      seatId: markSeat(1, 'L1-2'),
      allowPassengerSeatChoice: false,
      registrationDate: today,
      graduationDate: grad2027,
      expiryDate: grad2027,
      status: 'active',
      previousStatus: 'active',
      previousBusId: 1,
      previousRouteId: 1,
      previousSeatId: seats.find((s) => s.busId === 1 && s.label === 'L1-2')?.id ?? null,
      previousAllowSeatChoice: false,
      isDeleted: false,
      expiryNotice: '',
      createdAt: nowIso,
    },
    // --- RT-02 / Bus No. 11 (MP09AB1102) — Open seats available ---
    {
      id: 4,
      userId: null,
      passengerType: 'student',
      fullName: 'Priya Gupta',
      identifier: '0827IT241019',
      collegeId: 'CDGI-ST-24019',
      department: 'IT',
      designation: '',
      phone: '9826033004',
      email: 'priya.gupta@cdgi.edu.in',
      address: 'Rajwada Area, Indore',
      emergencyContact: '9826033094',
      stopId: 9,
      routeId: 2,
      busId: 2,
      seatId: markSeat(2, 'L1-1'),
      allowPassengerSeatChoice: false,
      registrationDate: today,
      graduationDate: grad2028,
      expiryDate: grad2028,
      status: 'active',
      previousStatus: 'active',
      previousBusId: 2,
      previousRouteId: 2,
      previousSeatId: seats.find((s) => s.busId === 2 && s.label === 'L1-1')?.id ?? null,
      previousAllowSeatChoice: false,
      isDeleted: false,
      expiryNotice: '',
      createdAt: nowIso,
    },
    {
      id: 5,
      userId: null,
      passengerType: 'student',
      fullName: 'Rohan Malhotra',
      identifier: '0827EC231022',
      collegeId: 'CDGI-ST-23022',
      department: 'ECE',
      designation: '',
      phone: '9826033005',
      email: 'rohan.m@cdgi.edu.in',
      address: 'Sapna Sangeeta Road, Indore',
      emergencyContact: '9826033095',
      stopId: 12,
      routeId: 2,
      busId: 2,
      seatId: markSeat(2, 'R1-5'),
      allowPassengerSeatChoice: false,
      registrationDate: today,
      graduationDate: grad2027,
      expiryDate: grad2027,
      status: 'active',
      previousStatus: 'active',
      previousBusId: 2,
      previousRouteId: 2,
      previousSeatId: seats.find((s) => s.busId === 2 && s.label === 'R1-5')?.id ?? null,
      previousAllowSeatChoice: false,
      isDeleted: false,
      expiryNotice: '',
      createdAt: nowIso,
    },
    // --- RT-04 / Bus No. 8 (MP09EF0815) — Open seats available ---
    {
      id: 6,
      userId: null,
      passengerType: 'student',
      fullName: 'Ananya Verma',
      identifier: '0827CS241055',
      collegeId: 'CDGI-ST-24055',
      department: 'CSE',
      designation: '',
      phone: '9826033006',
      email: 'ananya.v@cdgi.edu.in',
      address: 'Rau Circle, Indore',
      emergencyContact: '9826033096',
      stopId: 22,
      routeId: 4,
      busId: 4,
      seatId: markSeat(4, 'L1-1'),
      allowPassengerSeatChoice: false,
      registrationDate: today,
      graduationDate: grad2028,
      expiryDate: grad2028,
      status: 'active',
      previousStatus: 'active',
      previousBusId: 4,
      previousRouteId: 4,
      previousSeatId: seats.find((s) => s.busId === 4 && s.label === 'L1-1')?.id ?? null,
      previousAllowSeatChoice: false,
      isDeleted: false,
      expiryNotice: '',
      createdAt: nowIso,
    },
    {
      id: 7,
      userId: null,
      passengerType: 'student',
      fullName: 'Siddharth Joshi',
      identifier: '0827IT231044',
      collegeId: 'CDGI-ST-23044',
      department: 'IT',
      designation: '',
      phone: '9826033007',
      email: 'siddharth.j@cdgi.edu.in',
      address: 'Rajendra Nagar, Indore',
      emergencyContact: '9826033097',
      stopId: 23,
      routeId: 4,
      busId: 4,
      seatId: markSeat(4, 'R2-5'),
      allowPassengerSeatChoice: false,
      registrationDate: today,
      graduationDate: grad2027,
      expiryDate: grad2027,
      status: 'active',
      previousStatus: 'active',
      previousBusId: 4,
      previousRouteId: 4,
      previousSeatId: seats.find((s) => s.busId === 4 && s.label === 'R2-5')?.id ?? null,
      previousAllowSeatChoice: false,
      isDeleted: false,
      expiryNotice: '',
      createdAt: nowIso,
    },
  ];

  // --- DEMO: Fill ALL 16 seats of Bus No. 9 (MP09CD0908, RT-03 Annapurna) ---
  const bus9FullPassengers = [
    { name: 'Prof. Neha Saxena', id: 'EMP-CDGI-029', type: 'faculty' as const, dept: 'IT', stopId: 16, phone: '9826044001', email: 'neha.saxena@cdgi.edu.in' },
    { name: 'Kunal Deshpande', id: '0827ME231031', type: 'student' as const, dept: 'ME', stopId: 16, phone: '9826044002', email: 'kunal.d@cdgi.edu.in' },
    { name: 'Sneha Jain', id: '0827CS241088', type: 'student' as const, dept: 'CSE', stopId: 17, phone: '9826044003', email: 'sneha.jain@cdgi.edu.in' },
    { name: 'Vikram Rathore', id: '0827CS231041', type: 'student' as const, dept: 'CSE', stopId: 17, phone: '9826044004', email: 'vikram.r@cdgi.edu.in' },
    { name: 'Ishita Sharma', id: '0827IT241052', type: 'student' as const, dept: 'IT', stopId: 18, phone: '9826044005', email: 'ishita.s@cdgi.edu.in' },
    { name: 'Aditya Tiwari', id: '0827EC241016', type: 'student' as const, dept: 'ECE', stopId: 18, phone: '9826044006', email: 'aditya.t@cdgi.edu.in' },
    { name: 'Meera Nair', id: '0827CS241063', type: 'student' as const, dept: 'CSE', stopId: 19, phone: '9826044007', email: 'meera.n@cdgi.edu.in' },
    { name: 'Kabir Mehta', id: '0827CE231018', type: 'student' as const, dept: 'Civil', stopId: 19, phone: '9826044008', email: 'kabir.m@cdgi.edu.in' },
    { name: 'Riya Agrawal', id: '0827IT231071', type: 'student' as const, dept: 'IT', stopId: 16, phone: '9826044009', email: 'riya.a@cdgi.edu.in' },
    { name: 'Devansh Patidar', id: '0827CS231094', type: 'student' as const, dept: 'CSE', stopId: 17, phone: '9826044010', email: 'devansh.p@cdgi.edu.in' },
    { name: 'Pooja Chauhan', id: '0827EC231033', type: 'student' as const, dept: 'ECE', stopId: 18, phone: '9826044011', email: 'pooja.c@cdgi.edu.in' },
    { name: 'Arjun Solanki', id: '0827ME241024', type: 'student' as const, dept: 'ME', stopId: 19, phone: '9826044012', email: 'arjun.s@cdgi.edu.in' },
    { name: 'Nidhi Dubey', id: '0827CS241102', type: 'student' as const, dept: 'CSE', stopId: 20, phone: '9826044013', email: 'nidhi.d@cdgi.edu.in' },
    { name: 'Yashvardhan Singh', id: '0827IT241083', type: 'student' as const, dept: 'IT', stopId: 20, phone: '9826044014', email: 'yash.s@cdgi.edu.in' },
    { name: 'Shreya Malviya', id: '0827CE241029', type: 'student' as const, dept: 'Civil', stopId: 16, phone: '9826044015', email: 'shreya.m@cdgi.edu.in' },
    { name: 'Nikhil Yadav', id: '0827CS231115', type: 'student' as const, dept: 'CSE', stopId: 19, phone: '9826044016', email: 'nikhil.y@cdgi.edu.in' },
  ];

  const bus9Seats = seats.filter((s) => s.busId === 3);
  let nextRegId = registrations.length + 1;
  bus9Seats.forEach((seat, idx) => {
    const p = bus9FullPassengers[idx];
    if (!p) return;
    seat.status = 'occupied';
    registrations.push({
      id: nextRegId++,
      userId: null,
      passengerType: p.type,
      fullName: p.name,
      identifier: p.id,
      collegeId: p.type === 'student' ? `CDGI-ST-${idx + 501}` : '',
      department: p.dept,
      designation: p.type === 'faculty' ? 'Assistant Professor' : '',
      phone: p.phone,
      email: p.email,
      address: 'Annapurna / West Ring Road, Indore',
      emergencyContact: '9826044999',
      stopId: p.stopId,
      routeId: 3,
      busId: 3,
      seatId: seat.id,
      allowPassengerSeatChoice: false,
      registrationDate: today,
      graduationDate: p.type === 'student' ? grad2028 : '',
      expiryDate: p.type === 'student' ? grad2028 : nextYear,
      status: 'active',
      previousStatus: 'active',
      previousBusId: 3,
      previousRouteId: 3,
      previousSeatId: seat.id,
      previousAllowSeatChoice: false,
      isDeleted: false,
      expiryNotice: '',
      createdAt: nowIso,
    });
  });

  // 1 Additional Passenger placed on Waiting List for FULL Bus No. 9 (RT-03 Annapurna)
  const waitlistRegId = nextRegId++;
  registrations.push({
    id: waitlistRegId,
    userId: null,
    passengerType: 'student',
    fullName: 'Harshvardhan Dubey',
    identifier: '0827CS241091',
    collegeId: 'CDGI-ST-24091',
    department: 'CSE',
    designation: '',
    phone: '9826033011',
    email: 'harsh.dubey@cdgi.edu.in',
    address: 'Annapurna Mandir Road, Indore',
    emergencyContact: '9826033101',
    stopId: 16,
    routeId: 3,
    busId: null,
    seatId: null,
    allowPassengerSeatChoice: false,
    registrationDate: today,
    graduationDate: grad2028,
    expiryDate: grad2028,
    status: 'extra_waitlist',
    previousStatus: 'extra_waitlist',
    previousBusId: null,
    previousRouteId: 3,
    previousSeatId: null,
    previousAllowSeatChoice: false,
    isDeleted: false,
    expiryNotice: '',
    createdAt: nowIso,
  });

  // 1 Expired sample record for history/re-registration demonstration
  registrations.push({
    id: nextRegId++,
    userId: null,
    passengerType: 'student',
    fullName: 'Mohit Agrawal',
    identifier: '0827CS211009',
    collegeId: 'CDGI-ST-21009',
    department: 'CSE',
    designation: '',
    phone: '9826033013',
    email: 'mohit.a@cdgi.edu.in',
    address: 'Rajendra Nagar, Indore',
    emergencyContact: '9826033103',
    stopId: 23,
    routeId: 4,
    busId: null,
    seatId: null,
    allowPassengerSeatChoice: false,
    registrationDate: addDaysISO(-400),
    graduationDate: yesterday,
    expiryDate: yesterday,
    status: 'expired',
    previousStatus: 'expired',
    previousBusId: null,
    previousRouteId: 4,
    previousSeatId: null,
    previousAllowSeatChoice: false,
    isDeleted: false,
    expiryNotice: `Graduation date (${yesterday}) passed. Seat released automatically. Please re-register to continue.`,
    createdAt: nowIso,
  });

  const groupMessages: DbGroupMessage[] = [
    {
      id: 1,
      routeId: 1,
      busId: 1,
      senderName: 'Rajesh Sharma',
      senderRole: 'driver',
      category: 'arriving',
      message: 'Bus No. 12 (MP09AB1234) departed Vijay Nagar Square on time at 07:45 AM. Reaching LIG Square by 07:54 AM.',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 2,
      routeId: 2,
      busId: 2,
      senderName: 'Mahesh Verma',
      senderRole: 'driver',
      category: 'update',
      message: 'Bus No. 11 (MP09AB1102) boarding starts at Rajwada Circle at 07:55 AM sharp.',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 3,
      routeId: 3,
      busId: 3,
      senderName: 'Suresh Patidar',
      senderRole: 'driver',
      category: 'update',
      message: 'Bus No. 9 (MP09CD0908) is at full 16/16 capacity today. Reached CDGI Campus safely.',
      isDeleted: false,
      createdAt: nowIso,
    },
    {
      id: 4,
      routeId: 4,
      busId: 4,
      senderName: 'Dinesh Solanki',
      senderRole: 'driver',
      category: 'arriving',
      message: 'Bus No. 8 (MP09EF0815) departs Rau Circle at 08:02 AM via Rajendra Nagar & Tejaji Nagar.',
      isDeleted: false,
      createdAt: nowIso,
    },
  ];

  const notifications: DbNotification[] = [
    {
      id: 1,
      targetRole: 'passenger',
      userId: 3,
      driverId: null,
      routeId: 1,
      registrationId: 1,
      type: 'assignment_update',
      title: 'CDGI Seat Confirmed · Bus No. 12',
      message: 'Your seat Left Side – Row 1 – Seat 1 on Bus No. 12 (MP09AB1234, RT-01 Vijay Nagar → CDGI Campus) is confirmed.',
      isRead: false,
      createdAt: nowIso,
    },
    {
      id: 2,
      targetRole: 'driver',
      userId: null,
      driverId: 1,
      routeId: 1,
      registrationId: 1,
      type: 'new_registration',
      title: 'Passenger Manifest · Bus No. 12',
      message: 'Kritika Chouhan (CSE) boarding at Vijay Nagar Square — Left Side – Row 1 – Seat 1.',
      isRead: false,
      createdAt: nowIso,
    },
    {
      id: 3,
      targetRole: 'admin',
      userId: null,
      driverId: null,
      routeId: 3,
      registrationId: waitlistRegId,
      type: 'waitlist_alert',
      title: 'Waiting List Alert · Bus No. 9 Full (16/16)',
      message: 'Bus No. 9 (MP09CD0908) on RT-03 Annapurna is completely full. Harshvardhan Dubey is on the waiting list.',
      isRead: false,
      createdAt: nowIso,
    },
    {
      id: 4,
      targetRole: 'admin',
      userId: null,
      driverId: null,
      routeId: 2,
      registrationId: null,
      type: 'seat_damaged',
      title: 'Maintenance Alert: Bus No. 11 · Right Side – Row 3 – Seat 6',
      message: 'Right Side – Row 3 – Seat 6 on Bus No. 11 (MP09AB1102) is marked damaged (loose armrest) and excluded from booking.',
      isRead: false,
      createdAt: nowIso,
    },
  ];

  const supportRequests: DbSupportRequest[] = [
    {
      id: 1,
      registrationId: 4,
      passengerName: 'Priya Gupta',
      passengerEmail: 'priya.gupta@cdgi.edu.in',
      busId: 2,
      seatId: damagedSeat?.id ?? null,
      routeId: 2,
      category: 'damaged_seat',
      subject: 'Loose armrest on Right Side – Row 3 – Seat 6',
      description: 'The armrest of Right Side – Row 3 – Seat 6 on Bus No. 11 (MP09AB1102) is loose.',
      status: 'open',
      adminResponse: '',
      resolvedAction: '',
      createdAt: nowIso,
    },
  ];

  const campusLogs: DbCampusGateLog[] = [
    {
      id: 1,
      busId: 1,
      displayNumber: '12',
      vehicleNumberPlate: 'MP09AB1234',
      busNumber: 'Bus No. 12',
      action: 'entered',
      statusLabel: 'Entered Campus',
      date: today,
      time: fmtTime(sampleEntryDate1),
      timestamp: sampleEntryDate1.toISOString(),
      markedBy: 'CDGI Transport Admin',
    },
    {
      id: 2,
      busId: 3,
      displayNumber: '9',
      vehicleNumberPlate: 'MP09CD0908',
      busNumber: 'Bus No. 9',
      action: 'entered',
      statusLabel: 'Entered Campus',
      date: today,
      time: fmtTime(sampleEntryDate3),
      timestamp: sampleEntryDate3.toISOString(),
      markedBy: 'CDGI Transport Admin',
    },
  ];

  return {
    meta: {
      institution: 'Chameli Devi Group of Institutions (CDGI), Indore, Madhya Pradesh',
      city: 'Indore, Madhya Pradesh',
      dataNotice: 'Realistic local JSON demo/sample operational data with Indore road routes — no external database required.',
      version: 2,
      updatedAt: nowIso,
    },
    counters: {
      drivers: drivers.length + 1,
      users: users.length + 1,
      routes: routes.length + 1,
      buses: buses.length + 1,
      stops: stops.length + 1,
      seats: seatIdCursor,
      registrations: nextRegId,
      groupMessages: groupMessages.length + 1,
      notifications: notifications.length + 1,
      supportRequests: supportRequests.length + 1,
      routeChangeLogs: 1,
      campusLogs: campusLogs.length + 1,
    },
    drivers,
    users,
    sessions: [],
    routes,
    buses,
    stops,
    seats,
    registrations,
    groupMessages,
    notifications,
    supportRequests,
    routeChangeLogs: [],
    campusLogs,
  };
}

let cachedDb: CampusBusDatabase | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDb(): CampusBusDatabase {
  if (cachedDb) return cachedDb;
  ensureDir();
  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as CampusBusDatabase;
      if (parsed && Array.isArray(parsed.buses) && Array.isArray(parsed.routes) && parsed.meta?.version >= 2) {
        if (!Array.isArray(parsed.sessions)) parsed.sessions = [];
        if (!Array.isArray(parsed.routeChangeLogs)) parsed.routeChangeLogs = [];
        if (!Array.isArray(parsed.campusLogs)) parsed.campusLogs = [];
        if (!parsed.counters) parsed.counters = {};
        // Ensure every seat carries canonical seatLocation
        for (const s of parsed.seats) {
          if (!s.seatLocation) s.seatLocation = formatSeatLocation(s.side, s.rowNumber, s.seatNumber);
        }
        cachedDb = parsed;
        return cachedDb;
      }
    } catch (err) {
      console.error('Failed to parse campusbus_data.json, re-seeding:', err);
    }
  }
  const seeded = buildSeedData();
  saveDb(seeded);
  cachedDb = seeded;
  return cachedDb;
}

export function saveDb(data: CampusBusDatabase): void {
  ensureDir();
  data.meta.updatedAt = new Date().toISOString();
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DATA_FILE);
  cachedDb = data;
}

export function nextId(
  data: CampusBusDatabase,
  collection:
    | 'drivers'
    | 'users'
    | 'routes'
    | 'buses'
    | 'stops'
    | 'seats'
    | 'registrations'
    | 'groupMessages'
    | 'notifications'
    | 'supportRequests'
    | 'routeChangeLogs'
    | 'campusLogs',
): number {
  const existingMax = data[collection].reduce(
    (max, item) => (item.id > max ? item.id : max),
    0,
  );
  const current = Math.max(data.counters[collection] || 1, existingMax + 1);
  data.counters[collection] = current + 1;
  return current;
}

export function sanitizePhotoUrl(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return trimmed;
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
  return '';
}

export function validateStudentDates(registrationDate: string, graduationDate: string): string | null {
  if (!graduationDate || !/^\d{4}-\d{2}-\d{2}$/.test(graduationDate)) {
    return 'Please select a valid graduation date (YYYY-MM-DD).';
  }
  const [y, m, d] = graduationDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) {
    return 'Invalid calendar graduation date. Month must be 1–12 with a valid day.';
  }
  if (graduationDate <= registrationDate) {
    return 'Graduation date must be after today’s registration date.';
  }
  return null;
}

export function validateFacultyDates(registrationDate: string, expiryDate: string): string | null {
  if (!expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
    return 'Please select a valid expiry date (YYYY-MM-DD).';
  }
  const [y, m, d] = expiryDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) {
    return 'Invalid calendar expiry date. Month must be 1–12 with a valid day.';
  }
  if (expiryDate <= registrationDate) {
    return 'Expiry date must be after today’s registration date.';
  }
  const [ry, rm, rd] = registrationDate.split('-').map(Number);
  const maxDate = new Date(Date.UTC(ry + 2, rm - 1, rd));
  const maxISO = `${maxDate.getUTCFullYear()}-${String(maxDate.getUTCMonth() + 1).padStart(2, '0')}-${String(maxDate.getUTCDate()).padStart(2, '0')}`;
  if (expiryDate > maxISO) {
    return `Faculty seat reservation expiry cannot exceed 2 years from registration date (max ${maxISO}).`;
  }
  return null;
}

export interface RouteCapacitySummary {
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

export function getRouteCapacitySummary(data: CampusBusDatabase, routeId: number): RouteCapacitySummary | null {
  const route = data.routes.find((r) => r.id === routeId && !r.isDeleted);
  if (!route) return null;
  const routeBuses = data.buses.filter((b) => b.routeId === routeId && b.status === 'active' && !b.isDeleted);
  const busIds = new Set(routeBuses.map((b) => b.id));
  const routeSeats = data.seats.filter((s) => busIds.has(s.busId));
  const totalSeats = routeSeats.length;
  const damagedSeats = routeSeats.filter((s) => s.status === 'damaged').length;
  const occupiedSeats = routeSeats.filter((s) => s.status === 'occupied').length;
  const availableSeats = routeSeats.filter((s) => s.status === 'available').length;
  const usableCapacity = totalSeats - damagedSeats;
  const extraRegistrations = data.registrations.filter(
    (r) => !r.isDeleted && r.routeId === routeId && r.status === 'extra_waitlist',
  ).length;
  return {
    routeId,
    routeCode: route.routeCode,
    routeName: route.name,
    totalBuses: routeBuses.length,
    totalSeats,
    usableCapacity,
    occupiedSeats,
    availableSeats,
    damagedSeats,
    extraRegistrations,
    needsAdditionalBus: extraRegistrations > 6,
  };
}

export function syncSeatsForBusLayout(
  data: CampusBusDatabase,
  busId: number,
  rowsCount: number,
  leftSeatsPerRow: number,
  rightSeatsPerRow: number,
): number {
  const existing = data.seats.filter((s) => s.busId === busId);
  const byKey = new Map(existing.map((s) => [`${s.side}:${s.rowNumber}:${s.seatNumber}`, s]));
  const desired = new Set<string>();

  for (let row = 1; row <= rowsCount; row += 1) {
    for (let idx = 1; idx <= leftSeatsPerRow; idx += 1) {
      const seatNumber = idx;
      const key = `Left:${row}:${seatNumber}`;
      desired.add(key);
      if (!byKey.has(key)) {
        data.seats.push({
          id: nextId(data, 'seats'),
          busId,
          side: 'Left',
          rowNumber: row,
          seatNumber,
          label: makeSeatLabel('Left', row, seatNumber),
          seatLocation: formatSeatLocation('Left', row, seatNumber),
          status: 'available',
          damageNote: '',
        });
      }
    }
    for (let idx = 1; idx <= rightSeatsPerRow; idx += 1) {
      const seatNumber = 4 + idx; // 5, 6, ...
      const key = `Right:${row}:${seatNumber}`;
      desired.add(key);
      if (!byKey.has(key)) {
        data.seats.push({
          id: nextId(data, 'seats'),
          busId,
          side: 'Right',
          rowNumber: row,
          seatNumber,
          label: makeSeatLabel('Right', row, seatNumber),
          seatLocation: formatSeatLocation('Right', row, seatNumber),
          status: 'available',
          damageNote: '',
        });
      }
    }
  }

  const removeIds = new Set<number>();
  for (const [key, seat] of byKey.entries()) {
    if (!desired.has(key) && seat.status !== 'occupied') {
      removeIds.add(seat.id);
    }
  }
  if (removeIds.size > 0) {
    data.seats = data.seats.filter((s) => !removeIds.has(s.id));
  }

  const finalCount = data.seats.filter((s) => s.busId === busId).length;
  const bus = data.buses.find((b) => b.id === busId);
  if (bus) bus.capacity = finalCount;
  return finalCount;
}

export function runExpirySweep(data: CampusBusDatabase): { expiredCount: number } {
  const today = todayISO();
  let expiredCount = 0;

  for (const reg of data.registrations) {
    if (reg.isDeleted) continue;
    if ((reg.status === 'active' || reg.status === 'extra_waitlist') && reg.expiryDate && reg.expiryDate < today) {
      if (reg.seatId) {
        const seat = data.seats.find((s) => s.id === reg.seatId);
        if (seat && seat.status === 'occupied') {
          seat.status = 'available';
        }
      }
      reg.previousStatus = reg.status;
      reg.previousBusId = reg.busId;
      reg.previousRouteId = reg.routeId;
      reg.previousSeatId = reg.seatId;
      reg.previousAllowSeatChoice = reg.allowPassengerSeatChoice;
      reg.seatId = null;
      reg.busId = null;
      reg.allowPassengerSeatChoice = false;
      reg.status = 'expired';
      reg.expiryNotice = `Registration expired on ${reg.expiryDate}. Your seat has been released automatically. Please re-register to continue.`;
      expiredCount += 1;

      data.notifications.push({
        id: nextId(data, 'notifications'),
        targetRole: 'passenger',
        userId: reg.userId,
        driverId: null,
        routeId: reg.routeId,
        registrationId: reg.id,
        type: 'expiry',
        title: 'Registration Expired — Seat Released',
        message: reg.expiryNotice,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  if (expiredCount > 0) {
    saveDb(data);
  }
  return { expiredCount };
}

export function notifyDriversOnRoute(
  data: CampusBusDatabase,
  routeId: number,
  type: string,
  title: string,
  message: string,
  registrationId: number | null = null,
) {
  const driverIds = new Set(
    data.buses
      .filter((b) => b.routeId === routeId && !b.isDeleted && b.driverId !== null)
      .map((b) => b.driverId as number),
  );
  for (const driverId of driverIds) {
    data.notifications.push({
      id: nextId(data, 'notifications'),
      targetRole: 'driver',
      userId: null,
      driverId,
      routeId,
      registrationId,
      type,
      title,
      message,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }
}

export function notifyPassenger(
  data: CampusBusDatabase,
  params: {
    userId: number | null;
    registrationId: number | null;
    routeId: number | null;
    type: string;
    title: string;
    message: string;
  },
) {
  data.notifications.push({
    id: nextId(data, 'notifications'),
    targetRole: 'passenger',
    userId: params.userId,
    driverId: null,
    routeId: params.routeId,
    registrationId: params.registrationId,
    type: params.type,
    title: params.title,
    message: params.message,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
}

export function syncRouteCapacityAlerts(data: CampusBusDatabase, routeId: number): RouteCapacitySummary | null {
  const summary = getRouteCapacitySummary(data, routeId);
  if (summary && summary.needsAdditionalBus) {
    const existing = data.notifications.find(
      (n) =>
        n.targetRole === 'admin' &&
        n.type === 'additional_bus_required' &&
        n.routeId === routeId &&
        !n.isRead,
    );
    if (!existing) {
      data.notifications.push({
        id: nextId(data, 'notifications'),
        targetRole: 'admin',
        userId: null,
        driverId: null,
        routeId,
        registrationId: null,
        type: 'additional_bus_required',
        title: `Additional Bus Required: ${summary.routeCode}`,
        message: `${summary.routeName} has ${summary.extraRegistrations} waitlisted passengers (> 6). Please assign another CDGI bus.`,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
  }
  return summary;
}
