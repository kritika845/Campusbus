import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';
import {
  CDGI_DRIVER_IMG_2,
  CDGI_HERO_IMG,
  computeCampusStatus,
  formatDisplayBusLabel,
  formatSeatLocation,
  getRouteCapacitySummary,
  loadDb,
  makeSeatLabel,
  nextId,
  notifyDriversOnRoute,
  notifyPassenger,
  runExpirySweep,
  sanitizePhotoUrl,
  saveDb,
  syncRouteCapacityAlerts,
  syncSeatsForBusLayout,
  todayISO,
  validateFacultyDates,
  validateStudentDates,
  type CampusBusDatabase,
  type DbSeat,
  type RouteCapacitySummary,
} from './src/data/store.ts';
import {
  createSessionForUser,
  hashPassword,
  requireAdmin,
  requireAuth,
  requireDriverOrAdmin,
  revokeSession,
  toAppUser,
  verifyPassword,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { AVAILABLE_BUS_UNASSIGNED_MESSAGE } from './src/lib/validation.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] || 3000);

app.use(express.json({ limit: '6mb' }));

// Ensure local JSON file exists on startup (zero external DB!)
loadDb();

function parseId(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}


function getEnrichedRegistrations(
  db: CampusBusDatabase,
  filter?: { userId?: number; routeId?: number; includeDeleted?: boolean },
) {
  const routeMap = new Map(db.routes.map((r) => [r.id, r]));
  const busMap = new Map(db.buses.map((b) => [b.id, b]));
  const stopMap = new Map(db.stops.map((s) => [s.id, s]));
  const driverMap = new Map(db.drivers.map((d) => [d.id, d]));
  const seatMap = new Map(db.seats.map((s) => [s.id, s]));

  return db.registrations
    .filter((reg) => {
      if (!filter?.includeDeleted && reg.isDeleted) return false;
      if (filter?.userId !== undefined && reg.userId !== filter.userId) return false;
      if (filter?.routeId !== undefined && reg.routeId !== filter.routeId) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
    .map((reg) => {
      const route = reg.routeId ? routeMap.get(reg.routeId) ?? null : null;
      const bus = reg.busId ? busMap.get(reg.busId) ?? null : null;
      const stop = reg.stopId ? stopMap.get(reg.stopId) ?? null : null;
      const seat = reg.seatId ? seatMap.get(reg.seatId) ?? null : null;
      const driver = bus?.driverId ? driverMap.get(bus.driverId) ?? null : null;
      return { ...reg, route, bus, stop, seat, driver };
    });
}

function enrichSeatsForBus(db: CampusBusDatabase, busId: number) {
  const stopMap = new Map(db.stops.map((s) => [s.id, s]));
  const activeRegs = db.registrations.filter(
    (r) => !r.isDeleted && r.status === 'active' && r.seatId !== null && r.busId === busId,
  );
  const regBySeat = new Map(activeRegs.map((r) => [r.seatId as number, r]));

  return db.seats
    .filter((s) => s.busId === busId)
    .sort((a, b) => a.rowNumber - b.rowNumber || a.side.localeCompare(b.side) || a.seatNumber - b.seatNumber)
    .map((seat) => {
      const occupant = regBySeat.get(seat.id) ?? null;
      return {
        ...seat,
        seatLocation: seat.seatLocation || formatSeatLocation(seat.side, seat.rowNumber, seat.seatNumber),
        passenger: occupant
          ? {
              id: occupant.id,
              fullName: occupant.fullName,
              passengerType: occupant.passengerType,
              identifier: occupant.identifier,
              stopName: occupant.stopId ? stopMap.get(occupant.stopId)?.name ?? '' : '',
              expiryDate: occupant.expiryDate,
              status: occupant.status,
            }
          : null,
      };
    });
}

function resolveBusForRoute(db: CampusBusDatabase, routeId: number) {
  const routeBuses = db.buses
    .filter((b) => b.routeId === routeId && b.status === 'active' && !b.isDeleted)
    .sort((a, b) => a.id - b.id);

  if (routeBuses.length === 0) return { bus: null, availableCount: 0, busSeats: [] };

  const driverMap = new Map(db.drivers.filter((d) => !d.isDeleted).map((d) => [d.id, d]));
  let fallback = null;

  for (const bus of routeBuses) {
    const busSeats = enrichSeatsForBus(db, bus.id);
    const availableCount = busSeats.filter((s) => s.status === 'available').length;
    const enriched = {
      ...bus,
      driver: bus.driverId ? driverMap.get(bus.driverId) ?? null : null,
      seats: busSeats,
      totalSeats: busSeats.length,
      occupiedSeats: busSeats.filter((s) => s.status === 'occupied').length,
      damagedSeats: busSeats.filter((s) => s.status === 'damaged').length,
      availableSeats: availableCount,
    };
    if (availableCount > 0) return { bus: enriched, availableCount, busSeats };
    if (!fallback) fallback = { bus: enriched, availableCount: 0, busSeats };
  }
  return fallback!;
}

// ============================================================
// PUBLIC OVERVIEW & STOP -> ROUTE -> BUS -> SEAT RESOLVER
// ============================================================

app.get('/api/public/overview', (_req, res) => {
  const db = loadDb();
  runExpirySweep(db);

  const activeRoutes = db.routes.filter((r) => !r.isDeleted);
  const activeStops = db.stops.filter((s) => !s.isDeleted);
  const activeBuses = db.buses.filter((b) => !b.isDeleted);
  const activeDrivers = db.drivers.filter((d) => !d.isDeleted);
  const driverMap = new Map(activeDrivers.map((d) => [d.id, d]));

  const busIds = new Set(activeBuses.map((b) => b.id));
  const activeSeats = db.seats.filter((s) => busIds.has(s.busId));

  const routesOut = activeRoutes.map((r) => {
    const rStops = activeStops
      .filter((s) => s.routeId === r.id)
      .sort((a, b) => a.sequenceOrder - b.sequenceOrder);
    const rBuses = activeBuses.filter((b) => b.routeId === r.id).map((b) => {
      const bSeats = db.seats.filter((s) => s.busId === b.id);
      const drv = b.driverId ? driverMap.get(b.driverId) ?? null : null;
      return {
        id: b.id,
        displayNumber: b.displayNumber,
        vehicleNumberPlate: b.vehicleNumberPlate,
        busNumber: b.busNumber,
        modelName: b.modelName,
        photoUrl: b.photoUrl,
        capacity: bSeats.length,
        occupiedSeats: bSeats.filter((s) => s.status === 'occupied').length,
        availableSeats: bSeats.filter((s) => s.status === 'available').length,
        driverName: drv?.name ?? 'Driver unassigned',
        driverPhone: drv?.phone ?? '',
        campusStatus: b.campusStatus || computeCampusStatus(b.campusEntryStatus || 'not_entered', b.campusExitStatus || 'not_left'),
        campusEnteredAt: b.campusEnteredAt ?? null,
        campusExitedAt: b.campusExitedAt ?? null,
      };
    });
    const capacity = getRouteCapacitySummary(db, r.id);
    const departureTime = r.departureTime || rStops[0]?.arrivalTime || '';
    const arrivalTime = r.arrivalTime || rStops[rStops.length - 1]?.arrivalTime || '';
    return {
      ...r,
      departureTime,
      arrivalTime,
      stops: rStops,
      buses: rBuses,
      busCount: rBuses.length,
      primaryBusPhoto: rBuses[0]?.photoUrl ?? CDGI_HERO_IMG,
      primaryBusNumber: rBuses[0]?.busNumber ?? '',
      primaryDisplayNumber: rBuses[0]?.displayNumber ?? '',
      primaryVehiclePlate: rBuses[0]?.vehicleNumberPlate ?? '',
      capacity,
    };
  });

  const routeMap = new Map(activeRoutes.map((r) => [r.id, r]));
  const stopsOut = activeStops
    .map((s) => ({ ...s, route: routeMap.get(s.routeId) ?? null }))
    .sort((a, b) => a.routeId - b.routeId || a.sequenceOrder - b.sequenceOrder);

  res.json({
    stats: {
      routes: activeRoutes.length,
      stops: activeStops.length,
      buses: activeBuses.length,
      drivers: activeDrivers.length,
      totalSeats: activeSeats.length,
      occupiedSeats: activeSeats.filter((s) => s.status === 'occupied').length,
      availableSeats: activeSeats.filter((s) => s.status === 'available').length,
      damagedSeats: activeSeats.filter((s) => s.status === 'damaged').length,
    },
    routes: routesOut,
    stops: stopsOut,
  });
});

app.get('/api/stops/:stopId/resolve', (req, res) => {
  const stopId = parseId(req.params.stopId);
  if (!stopId) {
    res.status(400).json({ error: 'Invalid stop ID.' });
    return;
  }
  const db = loadDb();
  runExpirySweep(db);

  const stop = db.stops.find((s) => s.id === stopId && !s.isDeleted);
  if (!stop) {
    res.status(404).json({ error: 'Stop not found.' });
    return;
  }
  const route = db.routes.find((r) => r.id === stop.routeId && !r.isDeleted);
  if (!route) {
    res.status(404).json({ error: 'Route not found for selected stop.' });
    return;
  }

  const driverMap = new Map(db.drivers.filter((d) => !d.isDeleted).map((d) => [d.id, d]));
  const busesList = db.buses
    .filter((b) => b.routeId === route.id && b.status === 'active' && !b.isDeleted)
    .map((b) => {
      const bSeats = enrichSeatsForBus(db, b.id);
      return {
        ...b,
        driver: b.driverId ? driverMap.get(b.driverId) ?? null : null,
        seats: bSeats,
        totalSeats: bSeats.length,
        occupiedSeats: bSeats.filter((s) => s.status === 'occupied').length,
        availableSeats: bSeats.filter((s) => s.status === 'available').length,
        damagedSeats: bSeats.filter((s) => s.status === 'damaged').length,
      };
    });

  const resolved = resolveBusForRoute(db, route.id);
  const capacity = getRouteCapacitySummary(db, route.id);
  const isFull = (capacity?.availableSeats ?? 0) === 0;

  res.json({
    stop,
    route,
    capacity,
    recommendedBus: resolved.bus,
    buses: busesList,
    seats: resolved.busSeats,
    isFull,
  });
});

// ============================================================
// LOCAL JSON AUTHENTICATION (No Email Verification, No DB!)
// ============================================================

app.post('/api/auth/register-admin', (req, res) => {
  const schema = z.object({
    fullName: z.string().trim().min(2, 'Please enter your full name.'),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: z.string().min(4, 'Password must be at least 4 characters.'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin details.' });
    return;
  }

  const db = loadDb();
  const email = parsed.data.email.toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
    return;
  }

  const id = nextId(db, 'users');
  db.users.push({
    id,
    uid: `cdgi_admin_${id}`,
    email,
    displayName: parsed.data.fullName,
    passwordHash: hashPassword(parsed.data.password),
    role: 'admin',
    driverId: null,
    emailVerified: true,
    preferredLang: 'en',
    createdAt: new Date().toISOString(),
  });
  saveDb(db);

  res.status(201).json({
    ok: true,
    email,
    fullName: parsed.data.fullName,
    message: 'Admin account registered locally! You can now log in directly.',
  });
});

app.post('/api/auth/register-driver', (_req, res) => {
  res.status(403).json({
    error: 'Driver accounts are created and managed only by the CDGI Transport Admin. Please contact Admin to receive your login credentials.',
  });
});

app.post('/api/auth/register-passenger', (req, res) => {
  const schema = z.object({
    passengerType: z.enum(['student', 'faculty']),
    fullName: z.string().trim().min(2, 'Please enter your full name.'),
    identifier: z.string().trim().min(2, 'Please enter your Enrollment / Employee ID.'),
    collegeId: z.string().trim().optional().default(''),
    department: z.string().trim().optional().default('CSE'),
    designation: z.string().trim().optional().default(''),
    phone: z.string().trim().min(7, 'Please enter a valid phone number.'),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: z.string().min(4, 'Password must be at least 4 characters.'),
    address: z.string().trim().optional().default(''),
    emergencyContact: z.string().trim().optional().default(''),
    stopId: z.number().int().positive().optional().nullable(),
    busId: z.number().int().positive().optional().nullable(),
    seatId: z.number().int().positive().optional().nullable(),
    graduationDate: z.string().trim().optional().default(''),
    expiryDate: z.string().trim().optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }

  const db = loadDb();
  runExpirySweep(db);
  const input = parsed.data;
  const email = input.email.toLowerCase();
  const normIdentifier = input.identifier.trim().toLowerCase();

  // Requirement 19: Prevent duplicate registration by Email OR Enrollment/Employee ID against local JSON
  const emailExists =
    db.users.some((u) => u.email.toLowerCase() === email) ||
    db.registrations.some((r) => !r.isDeleted && r.email.toLowerCase() === email);
  const idExists = db.registrations.some(
    (r) => !r.isDeleted && r.identifier.trim().toLowerCase() === normIdentifier,
  );
  if (emailExists || idExists) {
    const label = input.passengerType === 'faculty' ? 'This faculty member' : 'This student';
    res.status(409).json({
      code: 'DUPLICATE_REGISTRATION',
      error: `${label} is already registered. Please log in using your existing credentials.`,
    });
    return;
  }

  const regDate = todayISO();
  let finalExpiry = input.passengerType === 'faculty' ? input.expiryDate : input.graduationDate;
  if (input.passengerType === 'student' && finalExpiry) {
    const err = validateStudentDates(regDate, finalExpiry);
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
  } else if (input.passengerType === 'faculty' && finalExpiry) {
    const err = validateFacultyDates(regDate, finalExpiry);
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
  } else {
    finalExpiry = `${new Date().getFullYear() + 1}-06-30`;
  }

  const userId = nextId(db, 'users');
  db.users.push({
    id: userId,
    uid: `cdgi_${input.passengerType}_${userId}`,
    email,
    displayName: input.fullName,
    passwordHash: hashPassword(input.password),
    role: input.passengerType,
    driverId: null,
    emailVerified: true,
    preferredLang: 'en',
    createdAt: new Date().toISOString(),
  });

  const stop = input.stopId ? db.stops.find((s) => s.id === input.stopId && !s.isDeleted) : null;
  const routeId = stop?.routeId ?? null;
  let seatLabel: string | null = null;
  let seatObj: DbSeat | null = null;
  let busId: number | null = input.busId ?? null;
  let regStatus: 'active' | 'extra_waitlist' = 'extra_waitlist';

  // Requirement 6: Seat Available -> Assign Passenger; All seats occupied -> Waiting List
  if (input.seatId) {
    const candidate = db.seats.find((s) => s.id === input.seatId);
    if (candidate && candidate.status === 'available') {
      candidate.status = 'occupied';
      seatObj = candidate;
      busId = candidate.busId;
      seatLabel = candidate.seatLocation || formatSeatLocation(candidate.side, candidate.rowNumber, candidate.seatNumber);
      regStatus = 'active';
    } else if (routeId) {
      const resolved = resolveBusForRoute(db, routeId);
      const firstOpen = resolved.busSeats.find((s) => s.status === 'available');
      if (firstOpen) {
        const dbSeat = db.seats.find((s) => s.id === firstOpen.id);
        if (dbSeat) {
          dbSeat.status = 'occupied';
          seatObj = dbSeat;
          busId = dbSeat.busId;
          seatLabel = dbSeat.seatLocation || formatSeatLocation(dbSeat.side, dbSeat.rowNumber, dbSeat.seatNumber);
          regStatus = 'active';
        }
      } else {
        regStatus = 'extra_waitlist';
        busId = null;
      }
    }
  } else if (routeId) {
    const resolved = resolveBusForRoute(db, routeId);
    const firstOpen = resolved.busSeats.find((s) => s.status === 'available');
    if (firstOpen && resolved.availableCount > 0) {
      const dbSeat = db.seats.find((s) => s.id === firstOpen.id);
      if (dbSeat) {
        dbSeat.status = 'occupied';
        seatObj = dbSeat;
        busId = dbSeat.busId;
        seatLabel = dbSeat.seatLocation || formatSeatLocation(dbSeat.side, dbSeat.rowNumber, dbSeat.seatNumber);
        regStatus = 'active';
      }
    } else {
      regStatus = 'extra_waitlist';
      busId = null;
    }
  } else {
    regStatus = 'active';
  }

  const regId = nextId(db, 'registrations');
  db.registrations.push({
    id: regId,
    userId,
    passengerType: input.passengerType,
    fullName: input.fullName,
    identifier: input.identifier,
    collegeId: input.passengerType === 'student' ? input.collegeId : '',
    department: input.department,
    designation: input.passengerType === 'faculty' ? input.designation : '',
    phone: input.phone,
    email,
    address: input.address,
    emergencyContact: input.emergencyContact,
    stopId: stop?.id ?? null,
    routeId,
    busId,
    seatId: seatObj?.id ?? null,
    allowPassengerSeatChoice: false,
    registrationDate: regDate,
    graduationDate: input.passengerType === 'student' ? finalExpiry : '',
    expiryDate: finalExpiry,
    status: regStatus,
    previousStatus: regStatus,
    previousBusId: busId,
    previousRouteId: routeId,
    previousSeatId: seatObj?.id ?? null,
    previousAllowSeatChoice: false,
    isDeleted: false,
    expiryNotice: '',
    createdAt: new Date().toISOString(),
  });

  if (routeId) {
    notifyDriversOnRoute(
      db,
      routeId,
      'new_registration',
      `New CDGI ${input.passengerType === 'student' ? 'Student' : 'Faculty'}`,
      `${input.fullName} registered at ${stop?.name || 'campus stop'}${seatLabel ? ` (Seat ${seatLabel})` : ' (Waiting list)'}.`,
      regId,
    );
    syncRouteCapacityAlerts(db, routeId);
  }

  notifyPassenger(db, {
    userId,
    registrationId: regId,
    routeId,
    type: 'assignment_update',
    title: seatLabel ? 'CDGI Reservation Confirmed' : 'Registration Received',
    message: seatLabel
      ? `Your physical seat ${seatLabel} is confirmed on CDGI Bus Service.`
      : 'Your registration is saved locally in JSON. Admin can assign a bus/seat if needed.',
  });

  saveDb(db);

  res.status(201).json({
    ok: true,
    email,
    identifier: input.identifier,
    seatLabel,
    status: regStatus,
    message: 'Registration successful! No email verification required — please log in.',
  });
});

app.post('/api/auth/login', (req, res) => {
  const schema = z.object({
    identifier: z.string().trim().min(1, 'Please enter your email or enrollment/employee ID.'),
    password: z.string().min(1, 'Please enter your password.'),
    panel: z.enum(['passenger', 'driver', 'admin']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter credentials.' });
    return;
  }

  const db = loadDb();
  const rawId = parsed.data.identifier.trim();
  const lowerId = rawId.toLowerCase();

  let user = db.users.find((u) => u.email.toLowerCase() === lowerId);

  // Allow passengers to log in using Enrollment / Employee ID
  if (!user && parsed.data.panel === 'passenger') {
    const reg = db.registrations.find(
      (r) => !r.isDeleted && r.identifier.toLowerCase() === lowerId,
    );
    if (reg?.userId) {
      user = db.users.find((u) => u.id === reg.userId);
    } else if (reg?.email) {
      user = db.users.find((u) => u.email.toLowerCase() === reg.email.toLowerCase());
    }
  }

  if (!user) {
    res.status(401).json({ error: 'Account not found in local JSON store. Please register or use a demo account.' });
    return;
  }

  if (!verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: 'Incorrect password. Check the demo credentials shown on the Login page.' });
    return;
  }

  if (parsed.data.panel === 'admin' && user.role !== 'admin') {
    res.status(403).json({ error: 'This account does not have Admin access. Use admin@cdgi.edu.in.' });
    return;
  }
  if (parsed.data.panel === 'driver' && user.role !== 'driver') {
    res.status(403).json({ error: 'This account is not a Driver account. Use driver@cdgi.edu.in.' });
    return;
  }
  if (parsed.data.panel === 'passenger' && user.role !== 'student' && user.role !== 'faculty') {
    res.status(403).json({ error: 'Use a Student or Faculty account for the Passenger Dashboard.' });
    return;
  }

  const token = createSessionForUser(user.id);
  res.json({ ok: true, token, user: toAppUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    revokeSession(authHeader.slice('Bearer '.length).trim());
  }
  res.json({ ok: true });
});

// Forgot Password (Local JSON reset without losing existing account/bus/seat data)
app.post('/api/auth/forgot-password', (req, res) => {
  const schema = z.object({
    email: z.string().trim().email('Please enter your registered email address.'),
    identifier: z.string().trim().optional().default(''),
    newPassword: z.string().min(4, 'New password must be at least 4 characters.'),
    panel: z.enum(['passenger', 'driver', 'admin']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password reset request.' });
    return;
  }

  const db = loadDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    res.status(404).json({ error: 'No existing account found with this email address.' });
    return;
  }

  if (parsed.data.panel === 'passenger') {
    const expectedId = parsed.data.identifier.trim().toLowerCase();
    const reg = db.registrations.find(
      (r) => !r.isDeleted && (r.userId === user.id || r.email.toLowerCase() === email),
    );
    if (!expectedId || (reg && reg.identifier.trim().toLowerCase() !== expectedId)) {
      res.status(400).json({
        error: 'Please enter the exact Enrollment / Employee ID associated with this registered email.',
      });
      return;
    }
  } else if (parsed.data.panel === 'driver' && user.role !== 'driver') {
    res.status(403).json({ error: 'This email does not belong to a Driver account.' });
    return;
  } else if (parsed.data.panel === 'admin' && user.role !== 'admin') {
    res.status(403).json({ error: 'This email does not belong to an Admin account.' });
    return;
  }

  user.passwordHash = hashPassword(parsed.data.newPassword);
  saveDb(db);
  res.json({
    ok: true,
    email,
    message: 'Password updated successfully! Your existing registration, bus, route, and seat remain unchanged.',
  });
});

// ============================================================
// AUTHENTICATED PASSENGER PROFILE, SEAT SELECTION & RE-REGISTRATION
// ============================================================

app.get('/api/me', requireAuth, (req: AuthRequest, res) => {
  const db = loadDb();
  runExpirySweep(db);
  const user = req.appUser!;
  const myRegs = getEnrichedRegistrations(db, { userId: user.id, includeDeleted: false });
  const latestReg = myRegs[0] ?? null;
  const regIds = new Set(myRegs.map((r) => r.id));

  const myNotifications = db.notifications
    .filter(
      (n) =>
        n.targetRole === 'passenger' &&
        (n.userId === user.id || (n.registrationId !== null && regIds.has(n.registrationId))),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const routeGroupMessages = latestReg?.routeId
    ? db.groupMessages
        .filter((m) => !m.isDeleted && m.routeId === latestReg.routeId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    : [];

  res.json({
    user,
    registration: latestReg,
    registrations: myRegs,
    notifications: myNotifications,
    groupMessages: routeGroupMessages,
  });
});

app.patch('/api/me/language', requireAuth, (req: AuthRequest, res) => {
  const parsed = z.object({ lang: z.enum(['en', 'hi']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid language selection.' });
    return;
  }
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.appUser!.id);
  if (user) {
    user.preferredLang = parsed.data.lang;
    saveDb(db);
  }
  res.json({ lang: parsed.data.lang });
});

app.get('/api/me/assignable-bus-seats', requireAuth, (req: AuthRequest, res) => {
  const db = loadDb();
  const myRegs = getEnrichedRegistrations(db, { userId: req.appUser!.id, includeDeleted: false });
  const latest = myRegs[0];
  if (!latest || !latest.busId || !latest.allowPassengerSeatChoice || latest.seatId) {
    res.json({ bus: null, seats: [] });
    return;
  }
  const bus = db.buses.find((b) => b.id === latest.busId) ?? null;
  const seats = bus ? enrichSeatsForBus(db, bus.id) : [];
  res.json({ bus, seats });
});

app.post('/api/me/select-seat', requireAuth, (req: AuthRequest, res) => {
  const seatId = parseId(String(req.body?.seatId ?? ''));
  if (!seatId) {
    res.status(400).json({ error: 'Please select a valid seat.' });
    return;
  }
  const db = loadDb();
  const reg = db.registrations.find(
    (r) => !r.isDeleted && r.userId === req.appUser!.id && r.allowPassengerSeatChoice && !r.seatId,
  );
  if (!reg || !reg.busId) {
    res.status(400).json({ error: 'Self seat selection is not enabled for your account right now.' });
    return;
  }
  const seat = db.seats.find((s) => s.id === seatId && s.busId === reg.busId);
  if (!seat || seat.status !== 'available') {
    res.status(409).json({ error: 'That seat is no longer available. Please pick another seat.' });
    return;
  }
  seat.status = 'occupied';
  reg.seatId = seat.id;
  reg.allowPassengerSeatChoice = false;
  reg.status = 'active';
  saveDb(db);

  res.json({ ok: true, seat });
});

app.post('/api/registrations', requireAuth, (req: AuthRequest, res) => {
  const schema = z.object({
    passengerType: z.enum(['student', 'faculty']),
    fullName: z.string().trim().min(2),
    identifier: z.string().trim().min(2),
    collegeId: z.string().trim().optional().default(''),
    department: z.string().trim().optional().default(''),
    designation: z.string().trim().optional().default(''),
    phone: z.string().trim().min(7),
    stopId: z.number().int().positive(),
    busId: z.number().int().positive().optional(),
    seatId: z.number().int().positive().optional().nullable(),
    graduationDate: z.string().trim().optional().default(''),
    expiryDate: z.string().trim().optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }

  const db = loadDb();
  const input = parsed.data;
  const user = req.appUser!;
  const regDate = todayISO();

  let finalExpiry = '';
  if (input.passengerType === 'student') {
    const err = validateStudentDates(regDate, input.graduationDate);
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
    finalExpiry = input.graduationDate;
  } else {
    const err = validateFacultyDates(regDate, input.expiryDate);
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
    finalExpiry = input.expiryDate;
  }

  const stop = db.stops.find((s) => s.id === input.stopId && !s.isDeleted);
  if (!stop) {
    res.status(404).json({ error: 'Selected stop does not exist.' });
    return;
  }

  // Release any previous seat held by this user
  const prev = db.registrations.find(
    (r) => !r.isDeleted && r.userId === user.id && r.status === 'active' && r.seatId !== null,
  );
  if (prev?.seatId) {
    const oldSeat = db.seats.find((s) => s.id === prev.seatId);
    if (oldSeat) oldSeat.status = 'available';
    prev.seatId = null;
    prev.status = 'cancelled';
  }

  let assignedSeat: DbSeat | null = null;
  let assignedBusId: number | null = input.busId ?? null;
  let regStatus: 'active' | 'extra_waitlist' = 'extra_waitlist';

  if (input.seatId) {
    const seat = db.seats.find((s) => s.id === input.seatId);
    if (!seat || seat.status !== 'available') {
      res.status(409).json({ error: 'Selected seat is no longer available.' });
      return;
    }
    seat.status = 'occupied';
    assignedSeat = seat;
    assignedBusId = seat.busId;
    regStatus = 'active';
  } else {
    const resolved = resolveBusForRoute(db, stop.routeId);
    if (resolved.availableCount === 0) {
      regStatus = 'extra_waitlist';
    } else {
      res.status(400).json({ error: 'Seats are available on this route. Please pick a physical seat.' });
      return;
    }
  }

  const regId = nextId(db, 'registrations');
  const created = {
    id: regId,
    userId: user.id,
    passengerType: input.passengerType,
    fullName: input.fullName,
    identifier: input.identifier,
    collegeId: input.passengerType === 'student' ? input.collegeId : '',
    department: input.department,
    designation: input.passengerType === 'faculty' ? input.designation : '',
    phone: input.phone,
    email: user.email,
    address: '',
    emergencyContact: '',
    stopId: stop.id,
    routeId: stop.routeId,
    busId: assignedBusId,
    seatId: assignedSeat?.id ?? null,
    allowPassengerSeatChoice: false,
    registrationDate: regDate,
    graduationDate: input.passengerType === 'student' ? finalExpiry : '',
    expiryDate: finalExpiry,
    status: regStatus,
    previousStatus: regStatus,
    previousBusId: assignedBusId,
    previousRouteId: stop.routeId,
    previousSeatId: assignedSeat?.id ?? null,
    previousAllowSeatChoice: false,
    isDeleted: false,
    expiryNotice: '',
    createdAt: new Date().toISOString(),
  };
  db.registrations.push(created);
  syncRouteCapacityAlerts(db, stop.routeId);
  saveDb(db);

  res.status(201).json({ ok: true, registration: created });
});

app.post('/api/registrations/:id/cancel', requireAuth, (req: AuthRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid registration ID.' });
    return;
  }
  const db = loadDb();
  const reg = db.registrations.find((r) => r.id === id && !r.isDeleted);
  if (!reg) {
    res.status(404).json({ error: 'Registration not found.' });
    return;
  }
  if (req.appUser!.role !== 'admin' && reg.userId !== req.appUser!.id) {
    res.status(403).json({ error: 'Not allowed to cancel this registration.' });
    return;
  }
  reg.previousStatus = reg.status;
  reg.previousBusId = reg.busId;
  reg.previousRouteId = reg.routeId;
  reg.previousSeatId = reg.seatId;
  if (reg.seatId) {
    const seat = db.seats.find((s) => s.id === reg.seatId);
    if (seat) seat.status = 'available';
    reg.seatId = null;
  }
  reg.status = 'cancelled';
  saveDb(db);

  res.json({ ok: true, registration: reg });
});

// ============================================================
// ROUTE GROUP MESSAGES & SUPPORT
// ============================================================

app.get('/api/groups/:routeId/messages', requireAuth, (req, res) => {
  const routeId = parseId(req.params.routeId);
  if (!routeId) {
    res.status(400).json({ error: 'Invalid route ID.' });
    return;
  }
  const db = loadDb();
  const includeDeleted = req.query.includeDeleted === 'true';
  const messages = db.groupMessages
    .filter((m) => m.routeId === routeId && (includeDeleted || !m.isDeleted))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  res.json({ messages });
});

app.post('/api/groups/:routeId/messages', requireAuth, (req: AuthRequest, res) => {
  const routeId = parseId(req.params.routeId);
  if (!routeId) {
    res.status(400).json({ error: 'Invalid route ID.' });
    return;
  }
  const schema = z.object({
    category: z.string().trim().min(1).default('update'),
    message: z.string().trim().min(1, 'Message cannot be empty.').max(1000),
    busId: z.number().int().positive().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message.' });
    return;
  }
  const db = loadDb();
  const msg = {
    id: nextId(db, 'groupMessages'),
    routeId,
    busId: parsed.data.busId ?? null,
    senderName: req.appUser!.displayName,
    senderRole: req.appUser!.role,
    category: parsed.data.category,
    message: parsed.data.message,
    isDeleted: false,
    createdAt: new Date().toISOString(),
  };
  db.groupMessages.push(msg);
  saveDb(db);
  res.status(201).json({ message: msg });
});

app.delete('/api/admin/messages/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid message ID.' });
    return;
  }
  const db = loadDb();
  const msg = db.groupMessages.find((m) => m.id === id);
  if (!msg) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  msg.isDeleted = true;
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/messages/:id/restore', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid message ID.' });
    return;
  }
  const db = loadDb();
  const msg = db.groupMessages.find((m) => m.id === id);
  if (!msg) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  msg.isDeleted = false;
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/support/my', requireAuth, (req: AuthRequest, res) => {
  const db = loadDb();
  const user = req.appUser!;
  const busMap = new Map(db.buses.map((b) => [b.id, b]));
  const seatMap = new Map(db.seats.map((s) => [s.id, s]));
  const routeMap = new Map(db.routes.map((r) => [r.id, r]));

  const requests = db.supportRequests
    .filter((sr) => sr.passengerEmail.toLowerCase() === user.email.toLowerCase())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((sr) => ({
      ...sr,
      bus: sr.busId ? busMap.get(sr.busId) ?? null : null,
      seat: sr.seatId ? seatMap.get(sr.seatId) ?? null : null,
      route: sr.routeId ? routeMap.get(sr.routeId) ?? null : null,
    }));
  res.json({ requests });
});

app.post('/api/support', requireAuth, (req: AuthRequest, res) => {
  const schema = z.object({
    category: z.string().trim().min(1),
    subject: z.string().trim().min(2).max(160),
    description: z.string().trim().min(3).max(1200),
    busId: z.number().int().positive().nullable().optional(),
    seatId: z.number().int().positive().nullable().optional(),
    routeId: z.number().int().positive().nullable().optional(),
    registrationId: z.number().int().positive().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid support request.' });
    return;
  }
  const db = loadDb();
  const user = req.appUser!;
  const reqObj = {
    id: nextId(db, 'supportRequests'),
    registrationId: parsed.data.registrationId ?? null,
    passengerName: user.displayName,
    passengerEmail: user.email,
    busId: parsed.data.busId ?? null,
    seatId: parsed.data.seatId ?? null,
    routeId: parsed.data.routeId ?? null,
    category: parsed.data.category,
    subject: parsed.data.subject,
    description: parsed.data.description,
    status: 'open',
    adminResponse: '',
    resolvedAction: '',
    createdAt: new Date().toISOString(),
  };
  db.supportRequests.push(reqObj);
  db.notifications.push({
    id: nextId(db, 'notifications'),
    targetRole: 'admin',
    userId: null,
    driverId: null,
    routeId: reqObj.routeId,
    registrationId: reqObj.registrationId,
    type: 'support_request',
    title: `Support Ticket: ${reqObj.subject}`,
    message: `${user.displayName} reported (${reqObj.category}): ${reqObj.description}`,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  saveDb(db);
  res.status(201).json({ request: reqObj });
});

// ============================================================
// DRIVER PANEL
// ============================================================

app.get('/api/driver/panel', requireAuth, requireDriverOrAdmin, (req: AuthRequest, res) => {
  const db = loadDb();
  runExpirySweep(db);
  const user = req.appUser!;
  const activeDrivers = db.drivers.filter((d) => !d.isDeleted);
  const driver =
    (user.driverId ? activeDrivers.find((d) => d.id === user.driverId) : null) ??
    activeDrivers[0] ??
    null;

  if (!driver) {
    res.json({
      driver: {
        id: 0,
        employeeCode: 'CDGI-DRV-000',
        name: user.displayName,
        phone: '',
        email: user.email,
        licenseNumber: '',
        experienceYears: 0,
        photoUrl: CDGI_DRIVER_IMG_2,
        status: 'active',
      },
      assignedBuses: [],
      routes: [],
      notifications: [],
    });
    return;
  }

  const routeMap = new Map(db.routes.filter((r) => !r.isDeleted).map((r) => [r.id, r]));
  const assignedBuses = db.buses
    .filter((b) => !b.isDeleted && b.driverId === driver.id)
    .map((b) => {
      const bSeats = db.seats.filter((s) => s.busId === b.id);
      return {
        ...b,
        campusStatus: b.campusStatus || computeCampusStatus(b.campusEntryStatus || 'not_entered', b.campusExitStatus || 'not_left'),
        route: b.routeId ? routeMap.get(b.routeId) ?? null : null,
        totalSeats: bSeats.length,
        occupiedSeats: bSeats.filter((s) => s.status === 'occupied').length,
        availableSeats: bSeats.filter((s) => s.status === 'available').length,
        damagedSeats: bSeats.filter((s) => s.status === 'damaged').length,
      };
    });

  const busIds = new Set(assignedBuses.map((b) => b.id));
  const routeIds = [...new Set(assignedBuses.map((b) => b.routeId).filter((id): id is number => id !== null))];

  const routesOut = routeIds
    .map((rId) => {
      const route = routeMap.get(rId);
      if (!route) return null;
      const rStops = db.stops
        .filter((s) => !s.isDeleted && s.routeId === rId)
        .sort((a, b) => a.sequenceOrder - b.sequenceOrder);
      const capacity = getRouteCapacitySummary(db, rId);
      const passengers = getEnrichedRegistrations(db, { routeId: rId, includeDeleted: false }).filter(
        (p) => (p.busId !== null && busIds.has(p.busId) && p.status === 'active') || (p.status === 'extra_waitlist' && p.routeId === rId),
      );
      const messages = db.groupMessages
        .filter((m) => !m.isDeleted && m.routeId === rId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return { route, stops: rStops, capacity, passengers, messages };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const notifications = db.notifications
    .filter((n) => n.targetRole === 'driver' && (n.driverId === driver.id || (n.routeId !== null && routeIds.includes(n.routeId))))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({
    driver,
    assignedBuses,
    routes: routesOut,
    notifications,
  });
});

// Requirement 23, 24 & 25: Driver limited operational route management (assigned bus ONLY)
app.put('/api/driver/routes/:routeId/operational', requireAuth, requireDriverOrAdmin, (req: AuthRequest, res) => {
  const routeId = parseId(req.params.routeId);
  if (!routeId) {
    res.status(400).json({ error: 'Invalid route ID.' });
    return;
  }

  const schema = z.object({
    departureTime: z.string().trim().min(3).max(20),
    arrivalTime: z.string().trim().min(3).max(20),
    reason: z.string().trim().max(300).optional().default('Operational timing update'),
    stops: z
      .array(
        z.object({
          id: z.number().int().positive().optional(),
          name: z.string().trim().min(2).max(120),
          nameHi: z.string().trim().max(120).optional().default(''),
          landmark: z.string().trim().max(160).optional().default(''),
          arrivalTime: z.string().trim().min(3).max(20),
        }),
      )
      .min(1, 'At least one stop is required.'),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid operational route update.' });
    return;
  }

  const db = loadDb();
  const user = req.appUser!;
  const route = db.routes.find((r) => r.id === routeId && !r.isDeleted);
  if (!route) {
    res.status(404).json({ error: 'Route not found.' });
    return;
  }

  // Enforce strict ownership: Driver can ONLY edit routes of their own assigned bus
  const activeDriver =
    user.role === 'driver'
      ? db.drivers.find((d) => !d.isDeleted && (d.id === user.driverId || d.email.toLowerCase() === user.email.toLowerCase()))
      : null;

  const assignedBusForDriver =
    user.role === 'admin'
      ? db.buses.find((b) => !b.isDeleted && b.routeId === routeId)
      : activeDriver
        ? db.buses.find((b) => !b.isDeleted && b.driverId === activeDriver.id && b.routeId === routeId)
        : null;

  if (user.role === 'driver' && !assignedBusForDriver) {
    res.status(403).json({
      error: 'Permission denied. You can only modify the operational route of the bus assigned to you.',
    });
    return;
  }

  const existingStops = db.stops
    .filter((s) => s.routeId === routeId && !s.isDeleted)
    .sort((a, b) => a.sequenceOrder - b.sequenceOrder);

  const prevDeparture = route.departureTime || existingStops[0]?.arrivalTime || '';
  const prevArrival = route.arrivalTime || existingStops[existingStops.length - 1]?.arrivalTime || '';
  const previousStopsSnapshot = existingStops.map((s) => ({
    id: s.id,
    name: s.name,
    nameHi: s.nameHi,
    landmark: s.landmark,
    sequenceOrder: s.sequenceOrder,
    arrivalTime: s.arrivalTime,
  }));

  const prevById = new Map(existingStops.map((s) => [s.id, s]));
  const keptStopIds = new Set<number>();
  const changedStopSummaries: string[] = [];
  const newStopsSnapshot = [];

  for (let i = 0; i < parsed.data.stops.length; i += 1) {
    const incoming = parsed.data.stops[i];
    const seq = i + 1;
    if (incoming.id && prevById.has(incoming.id)) {
      const target = prevById.get(incoming.id)!;
      if (target.arrivalTime !== incoming.arrivalTime) {
        changedStopSummaries.push(
          `${target.name} at ${incoming.arrivalTime} instead of ${target.arrivalTime}`,
        );
      } else if (target.sequenceOrder !== seq) {
        changedStopSummaries.push(`${target.name} moved to stop #${seq}`);
      } else if (target.name !== incoming.name) {
        changedStopSummaries.push(`renamed ${target.name} → ${incoming.name}`);
      }
      target.name = incoming.name;
      target.nameHi = incoming.nameHi || target.nameHi;
      target.landmark = incoming.landmark;
      target.arrivalTime = incoming.arrivalTime;
      target.sequenceOrder = seq;
      keptStopIds.add(target.id);
      newStopsSnapshot.push({
        id: target.id,
        name: target.name,
        nameHi: target.nameHi,
        landmark: target.landmark,
        sequenceOrder: seq,
        arrivalTime: target.arrivalTime,
      });
    } else {
      const newStopId = nextId(db, 'stops');
      const created = {
        id: newStopId,
        routeId,
        name: incoming.name,
        nameHi: incoming.nameHi || '',
        landmark: incoming.landmark || '',
        sequenceOrder: seq,
        arrivalTime: incoming.arrivalTime,
        isDeleted: false,
        createdAt: new Date().toISOString(),
      };
      db.stops.push(created);
      keptStopIds.add(newStopId);
      changedStopSummaries.push(`added stop ${created.name} (${created.arrivalTime})`);
      newStopsSnapshot.push({
        id: newStopId,
        name: created.name,
        nameHi: created.nameHi,
        landmark: created.landmark,
        sequenceOrder: seq,
        arrivalTime: created.arrivalTime,
      });
    }
  }

  for (const old of existingStops) {
    if (!keptStopIds.has(old.id)) {
      old.isDeleted = true;
      changedStopSummaries.push(`removed stop ${old.name}`);
    }
  }

  route.departureTime = parsed.data.departureTime;
  route.arrivalTime = parsed.data.arrivalTime;
  route.operationalNote = parsed.data.reason;
  route.lastUpdatedBy = activeDriver?.name || user.displayName;
  route.lastUpdatedByRole = user.role;
  route.lastUpdatedAt = new Date().toISOString();

  const busLabel = assignedBusForDriver?.busNumber || `Route ${route.routeCode}`;
  if (prevDeparture !== route.departureTime) {
    changedStopSummaries.unshift(`departure ${route.departureTime} (was ${prevDeparture || '—'})`);
  }
  if (prevArrival !== route.arrivalTime) {
    changedStopSummaries.push(`arrival ${route.arrivalTime} (was ${prevArrival || '—'})`);
  }

  const summary =
    changedStopSummaries.length > 0
      ? `Bus ${busLabel} will reach ${changedStopSummaries.join('; ')} today.`
      : `Bus ${busLabel} operational route details confirmed (${route.departureTime} → ${route.arrivalTime}).`;

  const logEntry = {
    id: nextId(db, 'routeChangeLogs'),
    routeId,
    routeCode: route.routeCode,
    busNumber: assignedBusForDriver?.busNumber || '—',
    driverId: activeDriver?.id ?? null,
    driverName: activeDriver?.name || user.displayName,
    reason: parsed.data.reason || 'Operational timing update',
    summary,
    previousDepartureTime: prevDeparture,
    previousArrivalTime: prevArrival,
    previousStops: previousStopsSnapshot,
    newDepartureTime: route.departureTime,
    newArrivalTime: route.arrivalTime,
    newStops: newStopsSnapshot,
    reverted: false,
    createdAt: new Date().toISOString(),
  };
  db.routeChangeLogs.push(logEntry);

  // Notify all affected active & waitlisted passengers on this route
  const affectedRegs = db.registrations.filter(
    (r) => !r.isDeleted && r.routeId === routeId && (r.status === 'active' || r.status === 'extra_waitlist'),
  );
  for (const reg of affectedRegs) {
    notifyPassenger(db, {
      userId: reg.userId,
      registrationId: reg.id,
      routeId,
      type: 'route_timing_update',
      title: `Route Timing Update · ${busLabel}`,
      message: `${summary}${parsed.data.reason ? ` Reason: ${parsed.data.reason}` : ''}`,
    });
  }

  // Notify Admin so Admin can review / revert driver changes
  db.notifications.push({
    id: nextId(db, 'notifications'),
    targetRole: 'admin',
    userId: null,
    driverId: activeDriver?.id ?? null,
    routeId,
    registrationId: null,
    type: 'driver_route_change',
    title: `Driver Updated Route ${route.routeCode} (${busLabel})`,
    message: `${logEntry.driverName}: ${summary} Reason: ${logEntry.reason}`,
    isRead: false,
    createdAt: new Date().toISOString(),
  });

  // Post live update to Route Group Chat
  db.groupMessages.push({
    id: nextId(db, 'groupMessages'),
    routeId,
    busId: assignedBusForDriver?.id ?? null,
    senderName: logEntry.driverName,
    senderRole: user.role,
    category: 'delay',
    message: `${summary}${parsed.data.reason ? ` (${parsed.data.reason})` : ''}`,
    isDeleted: false,
    createdAt: new Date().toISOString(),
  });

  saveDb(db);
  res.json({
    ok: true,
    route,
    changeLog: logEntry,
    notifiedPassengers: affectedRegs.length,
    summary,
  });
});

app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid notification ID.' });
    return;
  }
  const db = loadDb();
  const notif = db.notifications.find((n) => n.id === id);
  if (notif) {
    notif.isRead = true;
    saveDb(db);
  }
  res.json({ ok: true });
});

// ============================================================
// ADMIN OVERVIEW & FULL CRUD (Buses, Routes, Stops, Drivers, Boarding Staff, Seats, Passengers, Support)
// ============================================================

app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
  const db = loadDb();
  runExpirySweep(db);

  const routeMap = new Map(db.routes.map((r) => [r.id, r]));
  const driverMap = new Map(db.drivers.map((d) => [d.id, d]));

  const routesOut = db.routes.map((r) => {
    const rStops = db.stops
      .filter((s) => s.routeId === r.id && !s.isDeleted)
      .sort((a, b) => a.sequenceOrder - b.sequenceOrder);
    const rBuses = db.buses
      .filter((b) => !b.isDeleted && b.routeId === r.id)
      .map((b) => {
        const bSeats = db.seats.filter((s) => s.busId === b.id);
        const drv = b.driverId ? driverMap.get(b.driverId) ?? null : null;
        return {
          id: b.id,
          displayNumber: b.displayNumber,
          vehicleNumberPlate: b.vehicleNumberPlate,
          busNumber: b.busNumber,
          modelName: b.modelName,
          photoUrl: b.photoUrl,
          capacity: bSeats.length,
          occupiedSeats: bSeats.filter((s) => s.status === 'occupied').length,
          availableSeats: bSeats.filter((s) => s.status === 'available').length,
          driverName: drv?.name ?? 'Driver unassigned',
          driverPhone: drv?.phone ?? '',
          campusStatus: b.campusStatus || computeCampusStatus(b.campusEntryStatus || 'not_entered', b.campusExitStatus || 'not_left'),
          campusEnteredAt: b.campusEnteredAt ?? null,
          campusExitedAt: b.campusExitedAt ?? null,
        };
      });
    return {
      ...r,
      departureTime: r.departureTime || rStops[0]?.arrivalTime || '',
      arrivalTime: r.arrivalTime || rStops[rStops.length - 1]?.arrivalTime || '',
      stops: rStops,
      buses: rBuses,
      busCount: rBuses.length,
      primaryBusPhoto: rBuses[0]?.photoUrl ?? CDGI_HERO_IMG,
      primaryBusNumber: rBuses[0]?.busNumber ?? '',
      primaryDisplayNumber: rBuses[0]?.displayNumber ?? '',
      primaryVehiclePlate: rBuses[0]?.vehicleNumberPlate ?? '',
      capacity: r.isDeleted ? null : getRouteCapacitySummary(db, r.id),
    };
  });

  const driversOut = db.drivers.map((d) => ({
    ...d,
    hasLoginAccount: db.users.some((u) => u.driverId === d.id || u.email.toLowerCase() === d.email.toLowerCase()),
    assignedBuses: db.buses
      .filter((b) => !b.isDeleted && b.driverId === d.id)
      .map((b) => ({
        id: b.id,
        displayNumber: b.displayNumber,
        vehicleNumberPlate: b.vehicleNumberPlate,
        busNumber: b.busNumber,
        route: b.routeId ? routeMap.get(b.routeId) ?? null : null,
      })),
  }));

  const busesOut = db.buses.map((b) => {
    const bSeats = enrichSeatsForBus(db, b.id);
    const passengers = getEnrichedRegistrations(db, { includeDeleted: false }).filter(
      (r) => r.busId === b.id && r.status === 'active',
    );
    return {
      ...b,
      campusStatus: b.campusStatus || computeCampusStatus(b.campusEntryStatus || 'not_entered', b.campusExitStatus || 'not_left'),
      driver: b.driverId ? driverMap.get(b.driverId) ?? null : null,
      route: b.routeId ? routeMap.get(b.routeId) ?? null : null,
      seats: bSeats,
      totalSeats: bSeats.length,
      occupiedSeats: bSeats.filter((s) => s.status === 'occupied').length,
      availableSeats: bSeats.filter((s) => s.status === 'available').length,
      damagedSeats: bSeats.filter((s) => s.status === 'damaged').length,
      passengers,
    };
  });

  const stopsOut = db.stops
    .map((s) => ({ ...s, route: routeMap.get(s.routeId) ?? null }))
    .sort((a, b) => a.routeId - b.routeId || a.sequenceOrder - b.sequenceOrder);

  const registrationsOut = getEnrichedRegistrations(db, { includeDeleted: true });
  const activeRegs = registrationsOut.filter((r) => !r.isDeleted);
  const busMap = new Map(db.buses.map((b) => [b.id, b]));
  const seatMap = new Map(db.seats.map((s) => [s.id, s]));

  const supportOut = db.supportRequests
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((sr) => ({
      ...sr,
      bus: sr.busId ? busMap.get(sr.busId) ?? null : null,
      seat: sr.seatId ? seatMap.get(sr.seatId) ?? null : null,
      route: sr.routeId ? routeMap.get(sr.routeId) ?? null : null,
    }));

  const activeBuses = busesOut.filter((b) => !b.isDeleted);
  const additionalBusAlerts: RouteCapacitySummary[] = routesOut
    .filter((r) => !r.isDeleted && r.capacity && r.capacity.needsAdditionalBus)
    .map((r) => r.capacity as RouteCapacitySummary);

  const busesEnteredCampus = activeBuses.filter((b) => b.campusEntryStatus === 'entered').length;
  const busesNotYetEntered = activeBuses.filter((b) => b.campusEntryStatus !== 'entered').length;
  const busesLeftCampus = activeBuses.filter((b) => b.campusExitStatus === 'left').length;
  const busesNotYetLeft = activeBuses.filter((b) => b.campusExitStatus !== 'left').length;

  res.json({
    stats: {
      students: activeRegs.filter((r) => r.passengerType === 'student').length,
      faculty: activeRegs.filter((r) => r.passengerType === 'faculty').length,
      drivers: db.drivers.filter((d) => !d.isDeleted).length,
      buses: activeBuses.length,
      routes: db.routes.filter((r) => !r.isDeleted).length,
      activeReservations: activeRegs.filter((r) => r.status === 'active').length,
      occupiedSeats: activeBuses.reduce((s, b) => s + b.occupiedSeats, 0),
      availableSeats: activeBuses.reduce((s, b) => s + b.availableSeats, 0),
      damagedSeats: activeBuses.reduce((s, b) => s + b.damagedSeats, 0),
      extraRegistrations: activeRegs.filter((r) => r.status === 'extra_waitlist').length,
      expiredRegistrations: activeRegs.filter((r) => r.status === 'expired').length,
      openSupportRequests: db.supportRequests.filter((sr) => sr.status !== 'resolved').length,
      routesRequiringAdditionalBus: additionalBusAlerts.length,
      busesEnteredCampus,
      busesNotYetEntered,
      busesLeftCampus,
      busesNotYetLeft,
    },
    routes: routesOut,
    stops: stopsOut,
    drivers: driversOut,
    buses: busesOut,
    registrations: registrationsOut,
    supportRequests: supportOut,
    notifications: db.notifications.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    additionalBusAlerts,
    groupMessages: db.groupMessages.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    routeChangeLogs: (db.routeChangeLogs || []).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    campusLogs: (db.campusLogs || []).slice().sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
  });
});

// Requirement 25: Admin Revert Driver Route Change
app.post('/api/admin/route-changes/:logId/revert', requireAuth, requireAdmin, (req, res) => {
  const logId = parseId(req.params.logId);
  if (!logId) {
    res.status(400).json({ error: 'Invalid route change log ID.' });
    return;
  }
  const db = loadDb();
  const log = (db.routeChangeLogs || []).find((l) => l.id === logId);
  if (!log) {
    res.status(404).json({ error: 'Route change log entry not found.' });
    return;
  }
  if (log.reverted) {
    res.status(400).json({ error: 'This change has already been reverted.' });
    return;
  }
  const route = db.routes.find((r) => r.id === log.routeId);
  if (!route) {
    res.status(404).json({ error: 'Associated route not found.' });
    return;
  }

  // Restore exact previous stops snapshot
  const prevIds = new Set(log.previousStops.map((s) => s.id));
  for (const existing of db.stops) {
    if (existing.routeId === log.routeId && !prevIds.has(existing.id)) {
      existing.isDeleted = true;
    }
  }
  for (const snap of log.previousStops) {
    const existing = db.stops.find((s) => s.id === snap.id);
    if (existing) {
      existing.name = snap.name;
      existing.nameHi = snap.nameHi;
      existing.landmark = snap.landmark;
      existing.sequenceOrder = snap.sequenceOrder;
      existing.arrivalTime = snap.arrivalTime;
      existing.isDeleted = false;
    } else {
      db.stops.push({
        id: snap.id,
        routeId: log.routeId,
        name: snap.name,
        nameHi: snap.nameHi,
        landmark: snap.landmark,
        sequenceOrder: snap.sequenceOrder,
        arrivalTime: snap.arrivalTime,
        isDeleted: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  route.departureTime = log.previousDepartureTime;
  route.arrivalTime = log.previousArrivalTime;
  route.operationalNote = '';
  route.lastUpdatedBy = 'CDGI Admin (Reverted)';
  route.lastUpdatedByRole = 'admin';
  route.lastUpdatedAt = new Date().toISOString();

  log.reverted = true;
  log.revertedAt = new Date().toISOString();

  // Notify driver and passengers
  if (log.driverId) {
    db.notifications.push({
      id: nextId(db, 'notifications'),
      targetRole: 'driver',
      userId: null,
      driverId: log.driverId,
      routeId: log.routeId,
      registrationId: null,
      type: 'admin_revert',
      title: `Admin Reverted Route ${log.routeCode}`,
      message: `CDGI Admin reverted ${log.busNumber} schedule back to ${log.previousDepartureTime} → ${log.previousArrivalTime}.`,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }
  const affectedRegs = db.registrations.filter(
    (r) => !r.isDeleted && r.routeId === log.routeId && (r.status === 'active' || r.status === 'extra_waitlist'),
  );
  for (const reg of affectedRegs) {
    notifyPassenger(db, {
      userId: reg.userId,
      registrationId: reg.id,
      routeId: log.routeId,
      type: 'route_timing_update',
      title: `Schedule Restored · ${log.busNumber}`,
      message: `Admin restored ${log.routeCode} (${log.busNumber}) to the regular schedule (${log.previousDepartureTime} → ${log.previousArrivalTime}).`,
    });
  }

  saveDb(db);
  res.json({ ok: true, log, route });
});

app.post('/api/admin/run-expiry-check', requireAuth, requireAdmin, (_req, res) => {
  const db = loadDb();
  const result = runExpirySweep(db);
  res.json({ ok: true, expiredCount: result.expiredCount });
});

// ---- DRIVERS CRUD ----
app.post('/api/admin/drivers', requireAuth, requireAdmin, (req, res) => {
  const schema = z.object({
    employeeCode: z.string().trim().min(2),
    name: z.string().trim().min(2),
    phone: z.string().trim().min(7),
    email: z.string().trim().email(),
    licenseNumber: z.string().trim().min(3),
    experienceYears: z.coerce.number().int().min(0).max(50).default(1),
    password: z.string().optional().default(''),
    busId: z.coerce.number().int().positive().nullable().optional(),
    photoUrl: z.string().optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid driver data.' });
    return;
  }
  const db = loadDb();
  const d = parsed.data;
  const email = d.email.toLowerCase();
  if (db.drivers.some((x) => !x.isDeleted && x.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'A driver with this email already exists.' });
    return;
  }
  const id = nextId(db, 'drivers');
  const driver = {
    id,
    employeeCode: d.employeeCode,
    name: d.name,
    phone: d.phone,
    email,
    licenseNumber: d.licenseNumber,
    experienceYears: d.experienceYears,
    photoUrl: sanitizePhotoUrl(d.photoUrl) || CDGI_DRIVER_IMG_2,
    status: 'active',
    isDeleted: false,
    createdAt: new Date().toISOString(),
  };
  db.drivers.push(driver);

  if (d.password && d.password.length >= 4) {
    const uid = nextId(db, 'users');
    db.users.push({
      id: uid,
      uid: `cdgi_driver_${uid}`,
      email,
      displayName: d.name,
      passwordHash: hashPassword(d.password),
      role: 'driver',
      driverId: id,
      emailVerified: true,
      preferredLang: 'en',
      createdAt: new Date().toISOString(),
    });
  }

  if (d.busId) {
    const bus = db.buses.find((b) => b.id === d.busId && !b.isDeleted);
    if (bus) bus.driverId = id;
  }
  saveDb(db);
  res.status(201).json({ driver });
});

app.put('/api/admin/drivers/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid driver ID.' });
    return;
  }
  const db = loadDb();
  const driver = db.drivers.find((d) => d.id === id);
  if (!driver) {
    res.status(404).json({ error: 'Driver not found.' });
    return;
  }
  const body = req.body || {};
  if (body.employeeCode) driver.employeeCode = String(body.employeeCode).trim();
  if (body.name) driver.name = String(body.name).trim();
  if (body.phone) driver.phone = String(body.phone).trim();
  if (body.email) driver.email = String(body.email).trim().toLowerCase();
  if (body.licenseNumber) driver.licenseNumber = String(body.licenseNumber).trim();
  if (body.experienceYears !== undefined) driver.experienceYears = Number(body.experienceYears) || 0;
  if (body.status) driver.status = String(body.status);
  if (body.photoUrl) driver.photoUrl = sanitizePhotoUrl(body.photoUrl) || driver.photoUrl;

  if (body.password && String(body.password).length >= 4) {
    let user = db.users.find((u) => u.driverId === id || u.email.toLowerCase() === driver.email);
    if (user) {
      user.passwordHash = hashPassword(String(body.password));
      user.displayName = driver.name;
      user.email = driver.email;
      user.driverId = id;
    } else {
      const uid = nextId(db, 'users');
      db.users.push({
        id: uid,
        uid: `cdgi_driver_${uid}`,
        email: driver.email,
        displayName: driver.name,
        passwordHash: hashPassword(String(body.password)),
        role: 'driver',
        driverId: id,
        emailVerified: true,
        preferredLang: 'en',
        createdAt: new Date().toISOString(),
      });
    }
  }

  if (body.busId !== undefined) {
    const newBusId = body.busId ? Number(body.busId) : null;
    for (const b of db.buses) {
      if (b.driverId === id && b.id !== newBusId) b.driverId = null;
    }
    if (newBusId) {
      const target = db.buses.find((b) => b.id === newBusId && !b.isDeleted);
      if (target) target.driverId = id;
    }
  }
  saveDb(db);
  res.json({ driver });
});

app.delete('/api/admin/drivers/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid driver ID.' });
    return;
  }
  const db = loadDb();
  const driver = db.drivers.find((d) => d.id === id);
  if (!driver) {
    res.status(404).json({ error: 'Driver not found.' });
    return;
  }
  driver.isDeleted = true;
  for (const b of db.buses) {
    if (b.driverId === id) b.driverId = null;
  }
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/drivers/:id/restore', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid driver ID.' });
    return;
  }
  const db = loadDb();
  const driver = db.drivers.find((d) => d.id === id);
  if (!driver) {
    res.status(404).json({ error: 'Driver not found.' });
    return;
  }
  driver.isDeleted = false;
  saveDb(db);
  res.json({ ok: true });
});


// ---- ROUTES CRUD ----
app.post('/api/admin/routes', requireAuth, requireAdmin, (req, res) => {
  const schema = z.object({
    routeCode: z.string().trim().min(2),
    name: z.string().trim().min(2),
    nameHi: z.string().trim().optional().default(''),
    description: z.string().trim().optional().default(''),
    startPoint: z.string().trim().min(2),
    endPoint: z.string().trim().default('CDGI Campus, Indore'),
    departureTime: z.string().trim().optional().default('07:30'),
    arrivalTime: z.string().trim().optional().default('08:15'),
    estimatedDuration: z.string().trim().default('45 mins'),
    assignedBusId: z.coerce.number().int().positive().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid route data.' });
    return;
  }
  const db = loadDb();
  const { assignedBusId, ...routeFields } = parsed.data;
  const route = {
    id: nextId(db, 'routes'),
    ...routeFields,
    operationalNote: '',
    status: 'active',
    isDeleted: false,
    createdAt: new Date().toISOString(),
  };
  db.routes.push(route);
  if (assignedBusId) {
    const bus = db.buses.find((b) => b.id === assignedBusId && !b.isDeleted);
    if (bus) bus.routeId = route.id;
  }
  saveDb(db);
  res.status(201).json({ route });
});

app.put('/api/admin/routes/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid route ID.' });
    return;
  }
  const db = loadDb();
  const route = db.routes.find((r) => r.id === id);
  if (!route) {
    res.status(404).json({ error: 'Route not found.' });
    return;
  }
  const body = req.body || {};
  if (body.routeCode) route.routeCode = String(body.routeCode).trim();
  if (body.name) route.name = String(body.name).trim();
  if (body.nameHi !== undefined) route.nameHi = String(body.nameHi).trim();
  if (body.description !== undefined) route.description = String(body.description).trim();
  if (body.startPoint) route.startPoint = String(body.startPoint).trim();
  if (body.endPoint) route.endPoint = String(body.endPoint).trim();
  if (body.departureTime !== undefined) route.departureTime = String(body.departureTime).trim();
  if (body.arrivalTime !== undefined) route.arrivalTime = String(body.arrivalTime).trim();
  if (body.estimatedDuration) route.estimatedDuration = String(body.estimatedDuration).trim();
  if (body.status) route.status = String(body.status);
  if (body.assignedBusId !== undefined && body.assignedBusId) {
    const bus = db.buses.find((b) => b.id === Number(body.assignedBusId) && !b.isDeleted);
    if (bus) bus.routeId = route.id;
  }
  route.lastUpdatedBy = 'CDGI Admin';
  route.lastUpdatedByRole = 'admin';
  route.lastUpdatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ route });
});

app.delete('/api/admin/routes/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid route ID.' });
    return;
  }
  const db = loadDb();
  const route = db.routes.find((r) => r.id === id);
  if (!route) {
    res.status(404).json({ error: 'Route not found.' });
    return;
  }
  route.isDeleted = true;
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/routes/:id/restore', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid route ID.' });
    return;
  }
  const db = loadDb();
  const route = db.routes.find((r) => r.id === id);
  if (!route) {
    res.status(404).json({ error: 'Route not found.' });
    return;
  }
  route.isDeleted = false;
  saveDb(db);
  res.json({ ok: true });
});

// ---- STOPS CRUD ----
app.post('/api/admin/stops', requireAuth, requireAdmin, (req, res) => {
  const schema = z.object({
    routeId: z.coerce.number().int().positive(),
    name: z.string().trim().min(2),
    nameHi: z.string().trim().optional().default(''),
    landmark: z.string().trim().optional().default(''),
    sequenceOrder: z.coerce.number().int().min(1).default(1),
    distanceKm: z.coerce.number().min(0).max(500).optional(),
    arrivalTime: z.string().trim().min(3),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stop data.' });
    return;
  }
  const db = loadDb();
  const stop = {
    id: nextId(db, 'stops'),
    ...parsed.data,
    isDeleted: false,
    createdAt: new Date().toISOString(),
  };
  db.stops.push(stop);
  saveDb(db);
  res.status(201).json({ stop });
});

app.put('/api/admin/stops/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid stop ID.' });
    return;
  }
  const db = loadDb();
  const stop = db.stops.find((s) => s.id === id);
  if (!stop) {
    res.status(404).json({ error: 'Stop not found.' });
    return;
  }
  const body = req.body || {};
  if (body.routeId !== undefined) stop.routeId = Number(body.routeId);
  if (body.name) stop.name = String(body.name).trim();
  if (body.nameHi !== undefined) stop.nameHi = String(body.nameHi).trim();
  if (body.landmark !== undefined) stop.landmark = String(body.landmark).trim();
  if (body.sequenceOrder !== undefined) stop.sequenceOrder = Number(body.sequenceOrder);
  if (body.distanceKm !== undefined && body.distanceKm !== '') stop.distanceKm = Number(body.distanceKm);
  if (body.arrivalTime) stop.arrivalTime = String(body.arrivalTime).trim();
  saveDb(db);
  res.json({ stop });
});

app.delete('/api/admin/stops/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid stop ID.' });
    return;
  }
  const db = loadDb();
  const stop = db.stops.find((s) => s.id === id);
  if (!stop) {
    res.status(404).json({ error: 'Stop not found.' });
    return;
  }
  stop.isDeleted = true;
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/stops/:id/restore', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid stop ID.' });
    return;
  }
  const db = loadDb();
  const stop = db.stops.find((s) => s.id === id);
  if (!stop) {
    res.status(404).json({ error: 'Stop not found.' });
    return;
  }
  stop.isDeleted = false;
  saveDb(db);
  res.json({ ok: true });
});

// ---- STOPS CRUD (distanceKm included) ----
// ---- BUSES CRUD (Separated Display Number & Vehicle Number Plate + Digital Campus Entry/Exit) ----
app.post('/api/admin/buses', requireAuth, requireAdmin, (req, res) => {
  const schema = z.object({
    displayNumber: z.string().trim().optional().default(''),
    vehicleNumberPlate: z.string().trim().optional().default(''),
    busNumber: z.string().trim().optional().default(''),
    vehicleId: z.string().trim().optional().default(''),
    modelName: z.string().trim().default('Tata Starbus Ultra (Yellow)'),
    routeId: z.coerce.number().int().positive().nullable().optional(),
    driverId: z.coerce.number().int().positive().nullable().optional(),
    rowsCount: z.coerce.number().int().min(1).max(20).default(4),
    leftSeatsPerRow: z.coerce.number().int().min(1).max(4).default(2),
    rightSeatsPerRow: z.coerce.number().int().min(1).max(4).default(2),
    photoUrl: z.string().optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid bus data.' });
    return;
  }
  const db = loadDb();
  const d = parsed.data;

  const rawDisplay = (d.displayNumber || d.busNumber || '').trim().replace(/^bus\s*no\.?\s*/i, '');
  const rawPlate = (d.vehicleNumberPlate || d.vehicleId || '').trim().toUpperCase();
  if (!rawDisplay) {
    res.status(400).json({ error: 'Bus Display Number is required (e.g. 12).' });
    return;
  }
  if (!rawPlate || rawPlate.length < 4) {
    res.status(400).json({ error: 'Vehicle Number Plate is required (e.g. MP09AB1234).' });
    return;
  }

  // Prevent duplicate bus by Bus Display Number OR Vehicle Number Plate
  const duplicateBus = db.buses.find(
    (b) =>
      !b.isDeleted &&
      (b.displayNumber.trim().toLowerCase() === rawDisplay.toLowerCase() ||
        b.vehicleNumberPlate.trim().toLowerCase() === rawPlate.toLowerCase() ||
        b.busNumber.trim().toLowerCase() === formatDisplayBusLabel(rawDisplay).toLowerCase()),
  );
  if (duplicateBus) {
    res.status(409).json({ error: 'This bus is already registered.' });
    return;
  }
  const id = nextId(db, 'buses');
  const bus = {
    id,
    displayNumber: rawDisplay,
    vehicleNumberPlate: rawPlate,
    busNumber: formatDisplayBusLabel(rawDisplay),
    vehicleId: rawPlate,
    modelName: d.modelName,
    capacity: d.rowsCount * (d.leftSeatsPerRow + d.rightSeatsPerRow),
    photoUrl: sanitizePhotoUrl(d.photoUrl) || CDGI_HERO_IMG,
    routeId: d.routeId ?? null,
    driverId: d.driverId ?? null,
    rowsCount: d.rowsCount,
    leftSeatsPerRow: d.leftSeatsPerRow,
    rightSeatsPerRow: d.rightSeatsPerRow,
    campusEntryStatus: 'not_entered' as const,
    campusEnteredAt: null,
    campusExitStatus: 'not_left' as const,
    campusExitedAt: null,
    campusStatus: 'Not Yet Entered' as const,
    status: 'active',
    isDeleted: false,
    createdAt: new Date().toISOString(),
  };
  db.buses.push(bus);
  syncSeatsForBusLayout(db, id, d.rowsCount, d.leftSeatsPerRow, d.rightSeatsPerRow);
  saveDb(db);
  res.status(201).json({ bus });
});

app.put('/api/admin/buses/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid bus ID.' });
    return;
  }
  const db = loadDb();
  const bus = db.buses.find((b) => b.id === id);
  if (!bus) {
    res.status(404).json({ error: 'Bus not found.' });
    return;
  }
  const body = req.body || {};
  if (body.displayNumber !== undefined && String(body.displayNumber).trim()) {
    const clean = String(body.displayNumber).trim().replace(/^bus\s*no\.?\s*/i, '');
    const dup = db.buses.find((b) => b.id !== id && !b.isDeleted && b.displayNumber.toLowerCase() === clean.toLowerCase());
    if (dup) {
      res.status(409).json({ error: 'This bus is already registered.' });
      return;
    }
    bus.displayNumber = clean;
    bus.busNumber = formatDisplayBusLabel(clean);
  }
  if (body.vehicleNumberPlate !== undefined && String(body.vehicleNumberPlate).trim()) {
    const plate = String(body.vehicleNumberPlate).trim().toUpperCase();
    const dup = db.buses.find((b) => b.id !== id && !b.isDeleted && b.vehicleNumberPlate.toLowerCase() === plate.toLowerCase());
    if (dup) {
      res.status(409).json({ error: 'This bus is already registered.' });
      return;
    }
    bus.vehicleNumberPlate = plate;
    bus.vehicleId = plate;
  } else if (body.vehicleId) {
    const plate = String(body.vehicleId).trim().toUpperCase();
    bus.vehicleNumberPlate = plate;
    bus.vehicleId = plate;
  }
  if (body.modelName) bus.modelName = String(body.modelName).trim();
  if (body.routeId !== undefined) bus.routeId = body.routeId ? Number(body.routeId) : null;
  if (body.driverId !== undefined) bus.driverId = body.driverId ? Number(body.driverId) : null;
  if (body.status) bus.status = String(body.status);
  if (body.photoUrl) bus.photoUrl = sanitizePhotoUrl(body.photoUrl) || bus.photoUrl;

  const rows = body.rowsCount ? Number(body.rowsCount) : bus.rowsCount;
  const left = body.leftSeatsPerRow ? Number(body.leftSeatsPerRow) : bus.leftSeatsPerRow;
  const right = body.rightSeatsPerRow ? Number(body.rightSeatsPerRow) : bus.rightSeatsPerRow;
  bus.rowsCount = rows;
  bus.leftSeatsPerRow = left;
  bus.rightSeatsPerRow = right;
  syncSeatsForBusLayout(db, id, rows, left, right);
  saveDb(db);
  res.json({ bus });
});

// Requirement 10: Digitalize Campus Bus Entry & Exit
app.patch('/api/admin/buses/:id/campus-status', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid bus ID.' });
    return;
  }
  const db = loadDb();
  const bus = db.buses.find((b) => b.id === id && !b.isDeleted);
  if (!bus) {
    res.status(404).json({ error: 'Bus not found.' });
    return;
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const dateStr = todayISO();
  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  const markedBy = req.appUser?.displayName || 'CDGI Transport Admin';

  const { entered, left } = req.body || {};
  let action: 'entered' | 'left' | 'reset_entry' | 'reset_exit' | null = null;

  if (typeof entered === 'boolean') {
    if (entered) {
      bus.campusEntryStatus = 'entered';
      bus.campusEnteredAt = nowIso;
      action = 'entered';
    } else {
      bus.campusEntryStatus = 'not_entered';
      bus.campusEnteredAt = null;
      bus.campusExitStatus = 'not_left';
      bus.campusExitedAt = null;
      action = 'reset_entry';
    }
  }

  if (typeof left === 'boolean') {
    if (left) {
      if (bus.campusEntryStatus !== 'entered') {
        bus.campusEntryStatus = 'entered';
        bus.campusEnteredAt = nowIso;
      }
      bus.campusExitStatus = 'left';
      bus.campusExitedAt = nowIso;
      action = 'left';
    } else {
      bus.campusExitStatus = 'not_left';
      bus.campusExitedAt = null;
      action = 'reset_exit';
    }
  }

  bus.campusStatus = computeCampusStatus(bus.campusEntryStatus, bus.campusExitStatus);

  if (!Array.isArray(db.campusLogs)) db.campusLogs = [];
  if (action) {
    db.campusLogs.push({
      id: nextId(db, 'campusLogs'),
      busId: bus.id,
      displayNumber: bus.displayNumber,
      vehicleNumberPlate: bus.vehicleNumberPlate,
      busNumber: bus.busNumber,
      action,
      statusLabel: bus.campusStatus,
      date: dateStr,
      time: timeStr,
      timestamp: nowIso,
      markedBy,
    });
  }

  // Notify passengers & driver when bus enters or leaves campus
  if (action === 'entered' || action === 'left') {
    const title = action === 'entered' ? `${bus.busNumber} Entered Campus` : `${bus.busNumber} Left Campus`;
    const msg = `${bus.busNumber} (${bus.vehicleNumberPlate}) ${action === 'entered' ? 'entered CDGI Campus' : 'left CDGI Campus'} at ${timeStr} on ${dateStr}.`;
    const busRegs = db.registrations.filter((r) => !r.isDeleted && r.busId === bus.id && r.status === 'active');
    for (const reg of busRegs) {
      notifyPassenger(db, {
        userId: reg.userId,
        registrationId: reg.id,
        routeId: bus.routeId,
        type: action === 'entered' ? 'campus_entry' : 'campus_exit',
        title,
        message: msg,
      });
    }
    if (bus.driverId) {
      db.notifications.push({
        id: nextId(db, 'notifications'),
        targetRole: 'driver',
        userId: null,
        driverId: bus.driverId,
        routeId: bus.routeId,
        registrationId: null,
        type: action === 'entered' ? 'campus_entry' : 'campus_exit',
        title,
        message: msg,
        isRead: false,
        createdAt: nowIso,
      });
    }
  }

  saveDb(db);
  res.json({ ok: true, bus });
});

app.delete('/api/admin/buses/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid bus ID.' });
    return;
  }
  const db = loadDb();
  const bus = db.buses.find((b) => b.id === id);
  if (!bus) {
    res.status(404).json({ error: 'Bus not found.' });
    return;
  }
  bus.isDeleted = true;
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/buses/:id/restore', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid bus ID.' });
    return;
  }
  const db = loadDb();
  const bus = db.buses.find((b) => b.id === id);
  if (!bus) {
    res.status(404).json({ error: 'Bus not found.' });
    return;
  }
  bus.isDeleted = false;
  saveDb(db);
  res.json({ ok: true });
});

// ---- SEATS CRUD ----
app.post('/api/admin/buses/:busId/seats', requireAuth, requireAdmin, (req, res) => {
  const busId = parseId(req.params.busId);
  if (!busId) {
    res.status(400).json({ error: 'Invalid bus ID.' });
    return;
  }
  const db = loadDb();
  const bus = db.buses.find((b) => b.id === busId);
  if (!bus) {
    res.status(404).json({ error: 'Bus not found.' });
    return;
  }
  const side = req.body?.side === 'Right' ? 'Right' : 'Left';
  const rowNumber = Number(req.body?.rowNumber) || bus.rowsCount + 1;
  const seatNumber = Number(req.body?.seatNumber) || 1;
  const label = makeSeatLabel(side, rowNumber, seatNumber);

  if (db.seats.some((s) => s.busId === busId && s.label === label)) {
    res.status(409).json({ error: `Seat ${label} already exists on ${bus.busNumber}.` });
    return;
  }
  const seat = {
    id: nextId(db, 'seats'),
    busId,
    side,
    rowNumber,
    seatNumber,
    label,
    seatLocation: formatSeatLocation(side, rowNumber, seatNumber),
    status: 'available',
    damageNote: '',
  };
  db.seats.push(seat);
  bus.capacity = db.seats.filter((s) => s.busId === busId).length;
  saveDb(db);
  res.status(201).json({ seat });
});

app.patch('/api/admin/seats/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid seat ID.' });
    return;
  }
  const db = loadDb();
  const seat = db.seats.find((s) => s.id === id);
  if (!seat) {
    res.status(404).json({ error: 'Seat not found.' });
    return;
  }
  const { status, damageNote, assignRegistrationId } = req.body || {};

  if (assignRegistrationId) {
    const reg = db.registrations.find((r) => r.id === Number(assignRegistrationId) && !r.isDeleted);
    if (!reg) {
      res.status(404).json({ error: 'Passenger registration not found.' });
      return;
    }
    if (reg.seatId && reg.seatId !== seat.id) {
      const old = db.seats.find((s) => s.id === reg.seatId);
      if (old) old.status = 'available';
    }
    seat.status = 'occupied';
    seat.damageNote = '';
    reg.busId = seat.busId;
    reg.seatId = seat.id;
    const bus = db.buses.find((b) => b.id === seat.busId);
    if (bus?.routeId) reg.routeId = bus.routeId;
    reg.status = 'active';
    reg.allowPassengerSeatChoice = false;
    notifyPassenger(db, {
      userId: reg.userId,
      registrationId: reg.id,
      routeId: reg.routeId,
      type: 'assignment_update',
      title: 'Seat Assigned',
      message: `Admin assigned seat ${seat.label} on bus ${bus?.busNumber || ''} to you.`,
    });
    saveDb(db);
    res.json({ seat });
    return;
  }

  if (status) {
    if (status !== 'occupied') {
      const occ = db.registrations.find((r) => !r.isDeleted && r.seatId === seat.id);
      if (occ) {
        occ.seatId = null;
        if (occ.status === 'active') occ.status = 'extra_waitlist';
      }
    }
    seat.status = status;
  }
  if (damageNote !== undefined) seat.damageNote = String(damageNote);
  saveDb(db);
  res.json({ seat });
});

// ---- PASSENGER REGISTRATIONS: REALLOCATE / DELETE / RESTORE / ALERT ----
app.patch('/api/admin/registrations/:id/reallocate', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid registration ID.' });
    return;
  }
  const db = loadDb();
  const reg = db.registrations.find((r) => r.id === id);
  if (!reg) {
    res.status(404).json({ error: 'Registration not found.' });
    return;
  }
  const { busId, seatId, status, allowPassengerSeatChoice, note } = req.body || {};
  const newBusId = busId ? Number(busId) : null;
  const newSeatId = seatId ? Number(seatId) : null;

  if (reg.seatId && reg.seatId !== newSeatId) {
    const oldSeat = db.seats.find((s) => s.id === reg.seatId);
    if (oldSeat) oldSeat.status = 'available';
  }

  if (newSeatId) {
    const targetSeat = db.seats.find((s) => s.id === newSeatId);
    if (!targetSeat || (targetSeat.status !== 'available' && targetSeat.id !== reg.seatId)) {
      res.status(409).json({ error: 'Target seat is not available.' });
      return;
    }
    targetSeat.status = 'occupied';
    reg.seatId = targetSeat.id;
    reg.busId = targetSeat.busId;
    reg.allowPassengerSeatChoice = false;
  } else {
    reg.seatId = null;
    reg.busId = newBusId;
    reg.allowPassengerSeatChoice = Boolean(allowPassengerSeatChoice && newBusId);
  }

  const bus = reg.busId ? db.buses.find((b) => b.id === reg.busId) : null;
  if (bus?.routeId) reg.routeId = bus.routeId;
  if (status) reg.status = status;

  notifyPassenger(db, {
    userId: reg.userId,
    registrationId: reg.id,
    routeId: reg.routeId,
    type: 'assignment_update',
    title: 'Bus Assignment Updated',
    message: note || `Your CDGI bus assignment has been updated by Admin (${bus?.busNumber || 'Waitlist'}).`,
  });

  saveDb(db);
  res.json({ ok: true, registration: reg });
});

app.delete('/api/admin/registrations/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid registration ID.' });
    return;
  }
  const db = loadDb();
  const reg = db.registrations.find((r) => r.id === id);
  if (!reg) {
    res.status(404).json({ error: 'Registration not found.' });
    return;
  }
  reg.previousStatus = reg.status;
  reg.previousBusId = reg.busId;
  reg.previousRouteId = reg.routeId;
  reg.previousSeatId = reg.seatId;
  reg.previousAllowSeatChoice = reg.allowPassengerSeatChoice;
  if (reg.seatId) {
    const seat = db.seats.find((s) => s.id === reg.seatId);
    if (seat) seat.status = 'available';
    reg.seatId = null;
  }
  reg.isDeleted = true;
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/registrations/:id/restore', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid registration ID.' });
    return;
  }
  const db = loadDb();
  const reg = db.registrations.find((r) => r.id === id);
  if (!reg) {
    res.status(404).json({ error: 'Registration not found.' });
    return;
  }
  reg.isDeleted = false;
  reg.busId = reg.previousBusId;
  reg.routeId = reg.previousRouteId;
  reg.status = (reg.previousStatus as typeof reg.status) || 'extra_waitlist';
  reg.allowPassengerSeatChoice = reg.previousAllowSeatChoice;

  if (reg.previousSeatId) {
    const prevSeat = db.seats.find((s) => s.id === reg.previousSeatId);
    if (prevSeat && prevSeat.status === 'available') {
      prevSeat.status = 'occupied';
      reg.seatId = prevSeat.id;
      reg.status = 'active';
    } else {
      reg.seatId = null;
      if (reg.status === 'active') reg.status = 'extra_waitlist';
    }
  }
  saveDb(db);
  res.json({ ok: true, registration: reg });
});

app.post('/api/admin/registrations/:id/alert', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid registration ID.' });
    return;
  }
  const db = loadDb();
  const reg = db.registrations.find((r) => r.id === id && !r.isDeleted);
  if (!reg) {
    res.status(404).json({ error: 'Registration not found.' });
    return;
  }
  const { alertType, busId, message } = req.body || {};
  const bus = busId ? db.buses.find((b) => b.id === Number(busId) && !b.isDeleted) : null;
  let body = String(message || '').trim();
  if (!body) {
    if (alertType === 'available_bus') body = AVAILABLE_BUS_UNASSIGNED_MESSAGE;
    else if (alertType === 'another_bus') body = 'Another suitable CDGI bus is available for your route.';
    else body = 'Please check your CDGI CampusBus dashboard for an important transport update.';
  }
  if (bus) {
    const avail = db.seats.filter((s) => s.busId === bus.id && s.status === 'available').length;
    body = `${body} [Bus ${bus.busNumber} · ${avail} seats available]`;
  }
  notifyPassenger(db, {
    userId: reg.userId,
    registrationId: reg.id,
    routeId: bus?.routeId ?? reg.routeId,
    type: alertType || 'bus_alert',
    title:
      alertType === 'available_bus'
        ? 'Bus Available Alert'
        : alertType === 'another_bus'
          ? 'Alternative Bus Available'
          : 'Admin Alert',
    message: body,
  });
  saveDb(db);
  res.json({ ok: true, message: body });
});

// ---- SUPPORT RESOLUTION ----
app.patch('/api/admin/support/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid support ticket ID.' });
    return;
  }
  const db = loadDb();
  const ticket = db.supportRequests.find((sr) => sr.id === id);
  if (!ticket) {
    res.status(404).json({ error: 'Support request not found.' });
    return;
  }
  const { status, adminResponse, markSeatDamaged, newSeatId, alertBusId } = req.body || {};
  if (status) ticket.status = status;
  if (adminResponse !== undefined) ticket.adminResponse = String(adminResponse);

  const actions: string[] = [];
  if (markSeatDamaged && ticket.seatId) {
    const seat = db.seats.find((s) => s.id === ticket.seatId);
    if (seat) {
      seat.status = 'damaged';
      seat.damageNote = ticket.subject;
      actions.push(`marked_seat_${seat.label}_damaged`);
    }
  }
  if (newSeatId && ticket.registrationId) {
    const reg = db.registrations.find((r) => r.id === ticket.registrationId);
    const target = db.seats.find((s) => s.id === Number(newSeatId) && s.status === 'available');
    if (reg && target) {
      if (reg.seatId) {
        const old = db.seats.find((s) => s.id === reg.seatId);
        if (old && old.status === 'occupied') old.status = 'available';
      }
      target.status = 'occupied';
      reg.seatId = target.id;
      reg.busId = target.busId;
      reg.status = 'active';
      actions.push(`reassigned_to_${target.label}`);
    }
  }
  if (alertBusId && ticket.registrationId) {
    const reg = db.registrations.find((r) => r.id === ticket.registrationId);
    const bus = db.buses.find((b) => b.id === Number(alertBusId));
    if (reg && bus) {
      notifyPassenger(db, {
        userId: reg.userId,
        registrationId: reg.id,
        routeId: bus.routeId ?? reg.routeId,
        type: 'support_update',
        title: `Support Update: ${ticket.subject}`,
        message: `${ticket.adminResponse || 'Alternative bus suggested.'} [Bus ${bus.busNumber}]`,
      });
      actions.push(`alerted_bus_${bus.busNumber}`);
    }
  }
  if (actions.length > 0) ticket.resolvedAction = actions.join(', ');
  saveDb(db);
  res.json({ request: ticket });
});

// ============================================================
// VITE MIDDLEWARE (DEV) OR STATIC BUILD (PROD)
// ============================================================

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const assetsPath = path.resolve(__dirname, 'src/assets');
    if (fs.existsSync(assetsPath)) {
      app.use('/src/assets', express.static(assetsPath));
    }
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CDGI Indore CampusBus (JSON Storage) running on http://localhost:${PORT}`);
  });
}

startServer();
