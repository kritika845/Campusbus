import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Armchair,
  Bell,
  Bus,
  Check,
  Download,
  FileBarChart2,
  LayoutGrid,
  LifeBuoy,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Route,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminOverviewData,
  BusInfo,
  Driver,
  Lang,
  RegistrationInfo,
  RouteInfo,
  SeatInfo,
  StopInfo,
  SupportRequest,
} from '../types.ts';
import { apiFetch } from '../lib/authClient.ts';
import { formatCategoryLabel, formatRoleLabel, formatStatusLabel, t } from '../i18n/translations.ts';
import { SeatMap } from './SeatMap.tsx';
import { GroupChat } from './GroupChat.tsx';
import {
  AVAILABLE_BUS_UNASSIGNED_MESSAGE,
  validateBusNumber,
  validateDisplayNumber,
  validateEmailAddress,
  validateEmployeeId,
  validateLicenseNumber,
  validatePasswordStrength,
  validatePersonName,
  validatePhone10,
  validateRouteCode,
  validateTimeHHMM,
} from '../lib/validation.ts';

type AdminModule =
  | 'overview'
  | 'students'
  | 'faculty'
  | 'waiting_list'
  | 'drivers'
  | 'buses'
  | 'add_bus'
  | 'routes'
  | 'stops'
  | 'seats'
  | 'allotted'
  | 'reservations'
  | 'support'
  | 'notifications'
  | 'reports';

interface AdminPanelProps {
  lang: Lang;
  currentUserName?: string;
}

export function AdminPanel({ lang, currentUserName = 'Transport Admin' }: AdminPanelProps) {
  const [module, setModule] = useState<AdminModule>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showDeleted, setShowDeleted] = useState(false);

  // Drivers Form
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [drvCode, setDrvCode] = useState('');
  const [drvName, setDrvName] = useState('');
  const [drvPhone, setDrvPhone] = useState('');
  const [drvEmail, setDrvEmail] = useState('');
  const [drvPassword, setDrvPassword] = useState('');
  const [drvShowPassword, setDrvShowPassword] = useState(false);
  const [drvLicense, setDrvLicense] = useState('');
  const [drvExp, setDrvExp] = useState(3);
  const [drvBusId, setDrvBusId] = useState('');
  const [drvConflict, setDrvConflict] = useState('');

  // Add/Edit Bus Form
  const [editingBus, setEditingBus] = useState<BusInfo | null>(null);
  const [displayNumber, setDisplayNumber] = useState('');
  const [vehicleNumberPlate, setVehicleNumberPlate] = useState('');
  const [modelName, setModelName] = useState('Tata Starbus AC');
  const [busRouteId, setBusRouteId] = useState('');
  const [busDriverId, setBusDriverId] = useState('');
  const [rowsCount, setRowsCount] = useState(4);
  const [leftPerRow, setLeftPerRow] = useState(2);
  const [rightPerRow, setRightPerRow] = useState(2);
  const [busPhotoData, setBusPhotoData] = useState('');
  const [busConflict, setBusConflict] = useState('');

  // Route Form
  const [editingRoute, setEditingRoute] = useState<RouteInfo | null>(null);
  const [rtCode, setRtCode] = useState('');
  const [rtName, setRtName] = useState('');
  const [rtNameHi, setRtNameHi] = useState('');
  const [rtStart, setRtStart] = useState('');
  const [rtEnd, setRtEnd] = useState('CDGI Campus, Indore');
  const [rtDepTime, setRtDepTime] = useState('07:30');
  const [rtArrTime, setRtArrTime] = useState('08:15');
  const [rtDuration, setRtDuration] = useState('45 mins');
  const [rtBusId, setRtBusId] = useState('');

  // Stop Form
  const [editingStop, setEditingStop] = useState<StopInfo | null>(null);
  const [stRouteId, setStRouteId] = useState('');
  const [stName, setStName] = useState('');
  const [stNameHi, setStNameHi] = useState('');
  const [stLandmark, setStLandmark] = useState('');
  const [stSeq, setStSeq] = useState(1);
  const [stDistanceKm, setStDistanceKm] = useState('');
  const [stTime, setStTime] = useState('08:00');

  // Seat Management
  const [seatBusId, setSeatBusId] = useState<number | null>(null);
  const [selectedSeat, setSelectedSeat] = useState<SeatInfo | null>(null);
  const [seatDamageNote, setSeatDamageNote] = useState('');
  const [assignRegId, setAssignRegId] = useState('');
  const [addSeatSide, setAddSeatSide] = useState<'Left' | 'Right'>('Left');
  const [addSeatRow, setAddSeatRow] = useState(5);
  const [addSeatNum, setAddSeatNum] = useState(1);

  // Passenger Manage / Reallocate Panel
  const [managingReg, setManagingReg] = useState<RegistrationInfo | null>(null);
  const [mngBusId, setMngBusId] = useState('');
  const [mngSeatId, setMngSeatId] = useState('');
  const [mngAssignMode, setMngAssignMode] = useState<'specific_seat' | 'passenger_choice'>('specific_seat');
  const [mngStatus, setMngStatus] = useState<'active' | 'extra_waitlist' | 'expired' | 'cancelled'>('active');
  const [mngNote, setMngNote] = useState('');

  // Passenger Alert Panel (Waiting List / Alternative Bus)
  const [alertingReg, setAlertingReg] = useState<RegistrationInfo | null>(null);
  const [alertType, setAlertType] = useState<'available_bus' | 'another_bus' | 'custom'>('available_bus');
  const [alertBusId, setAlertBusId] = useState('');
  const [alertMessage, setAlertMessage] = useState('');

  // Support Resolution
  const [activeSupport, setActiveSupport] = useState<SupportRequest | null>(null);
  const [supReply, setSupReply] = useState('');
  const [supStatus, setSupStatus] = useState<'open' | 'in_progress' | 'resolved'>('in_progress');
  const [supMarkDamaged, setSupMarkDamaged] = useState(false);
  const [supNewSeatId, setSupNewSeatId] = useState('');
  const [supAlertBusId, setSupAlertBusId] = useState('');

  // Group Chat selector
  const [activeGroupRouteId, setActiveGroupRouteId] = useState<number | null>(null);

  const notifyToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/admin/overview');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load admin dashboard.');
      setData(json as AdminOverviewData);
      const activeBuses = (json.buses || []).filter((b: BusInfo) => !b.isDeleted);
      const activeRoutes = (json.routes || []).filter((r: RouteInfo) => !r.isDeleted);
      if (!seatBusId && activeBuses.length) setSeatBusId(activeBuses[0].id);
      if (!stRouteId && activeRoutes.length) setStRouteId(String(activeRoutes[0].id));
      if (!activeGroupRouteId && activeRoutes.length) setActiveGroupRouteId(activeRoutes[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please upload a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Bus photo must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setBusPhotoData(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleRunExpiryCheck = async () => {
    setError('');
    const res = await apiFetch('/api/admin/run-expiry-check', { method: 'POST' });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Expiry check failed.');
      return;
    }
    notifyToast(`Expiry check completed (${json.expiredCount} newly expired).`);
    await loadData();
  };

  const resetDriverForm = () => {
    setEditingDriver(null);
    setDrvCode('');
    setDrvName('');
    setDrvPhone('');
    setDrvEmail('');
    setDrvPassword('');
    setDrvShowPassword(false);
    setDrvLicense('');
    setDrvExp(3);
    setDrvBusId('');
    setDrvConflict('');
  };

  const submitDriver = async (confirmReassign = false) => {
    setError('');
    setDrvConflict('');
    const codeErr = validateEmployeeId(drvCode, 'Employee code');
    if (codeErr) { setError(codeErr); return; }
    const nameErr = validatePersonName(drvName, 'Driver name');
    if (nameErr) { setError(nameErr); return; }
    const phoneErr = validatePhone10(drvPhone, 'Driver phone');
    if (phoneErr) { setError(phoneErr); return; }
    const emailErr = validateEmailAddress(drvEmail);
    if (emailErr) { setError(emailErr); return; }
    const licErr = validateLicenseNumber(drvLicense);
    if (licErr) { setError(licErr); return; }
    if (!editingDriver || drvPassword.trim()) {
      const pwErr = validatePasswordStrength(drvPassword);
      if (pwErr) { setError(pwErr); return; }
    }

    const body: Record<string, unknown> = {
      employeeCode: drvCode.trim(),
      name: drvName.trim(),
      phone: drvPhone.trim(),
      email: drvEmail.trim().toLowerCase(),
      licenseNumber: drvLicense.trim(),
      experienceYears: Number(drvExp),
      assignBusId: drvBusId ? Number(drvBusId) : null,
      confirmReassign,
    };
    if (drvPassword.trim()) {
      body.password = drvPassword;
    }
    const url = editingDriver ? `/api/admin/drivers/${editingDriver.id}` : '/api/admin/drivers';
    const res = await apiFetch(url, {
      method: editingDriver ? 'PUT' : 'POST',
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (res.status === 409 && json.error) {
      setDrvConflict(json.error);
      return;
    }
    if (!res.ok) {
      setError(json.error || 'Failed to save driver.');
      return;
    }
    resetDriverForm();
    notifyToast(
      editingDriver
        ? 'Driver account updated across dashboards.'
        : 'Driver account created with login access.',
    );
    await loadData();
  };

  const handleSaveDriver = async (e: FormEvent) => {
    e.preventDefault();
    await submitDriver(false);
  };

  const handleDeleteRestore = async (
    resource: 'drivers' | 'buses' | 'routes' | 'stops' | 'registrations' | 'messages',
    id: number,
    action: 'delete' | 'restore',
    label: string,
  ) => {
    setError('');
    const url =
      action === 'delete'
        ? `/api/admin/${resource}/${id}`
        : `/api/admin/${resource}/${id}/restore`;
    const res = await apiFetch(url, { method: action === 'delete' ? 'DELETE' : 'POST' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || `Failed to ${action} ${label}.`);
      return;
    }
    notifyToast(
      action === 'delete'
        ? `${label} removed. Switch on "Show Removed" anytime to restore/undo.`
        : `${label} restored successfully.`,
    );
    await loadData();
  };

  const resetBusForm = () => {
    setEditingBus(null);
    setDisplayNumber('');
    setVehicleNumberPlate('');
    setModelName('Tata Starbus AC');
    setBusRouteId('');
    setBusDriverId('');
    setRowsCount(4);
    setLeftPerRow(2);
    setRightPerRow(2);
    setBusPhotoData('');
    setBusConflict('');
  };

  const submitBus = async (confirmReassign = false) => {
    setError('');
    setBusConflict('');
    const dispErr = validateDisplayNumber(displayNumber);
    if (dispErr) { setError(dispErr); return; }
    const plateErr = validateBusNumber(vehicleNumberPlate);
    if (plateErr) { setError(plateErr); return; }
    if (!Number.isInteger(rowsCount) || rowsCount < 1 || rowsCount > 15) {
      setError('Rows must be between 1 and 15.');
      return;
    }
    if (!Number.isInteger(leftPerRow) || leftPerRow < 1 || leftPerRow > 3) {
      setError('Left seats per row must be between 1 and 3.');
      return;
    }
    if (!Number.isInteger(rightPerRow) || rightPerRow < 1 || rightPerRow > 3) {
      setError('Right seats per row must be between 1 and 3.');
      return;
    }
    const body = {
      displayNumber: displayNumber.trim().replace(/^bus\s*no\.?\s*/i, ''),
      vehicleNumberPlate: vehicleNumberPlate.trim().toUpperCase(),
      modelName: modelName.trim(),
      photoUrl: busPhotoData,
      routeId: busRouteId ? Number(busRouteId) : null,
      driverId: busDriverId ? Number(busDriverId) : null,
      rowsCount: Number(rowsCount),
      leftSeatsPerRow: Number(leftPerRow),
      rightSeatsPerRow: Number(rightPerRow),
      confirmReassign,
    };
    const url = editingBus ? `/api/admin/buses/${editingBus.id}` : '/api/admin/buses';
    const res = await apiFetch(url, {
      method: editingBus ? 'PUT' : 'POST',
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (res.status === 409 && json.error) {
      if (String(json.error).toLowerCase().includes('already registered')) {
        setError(json.error);
      } else {
        setBusConflict(json.error);
      }
      return;
    }
    if (!res.ok) {
      setError(json.error || 'Failed to save bus.');
      return;
    }
    resetBusForm();
    notifyToast(editingBus ? 'Bus and seat layout updated across dashboards.' : 'New bus added with physical seat layout.');
    await loadData();
    setModule('buses');
  };

  const handleSaveBus = async (e: FormEvent) => {
    e.preventDefault();
    await submitBus(false);
  };

  const handleCampusGateToggle = async (
    bus: BusInfo,
    field: 'entered' | 'left',
    checked: boolean,
  ) => {
    setError('');
    const res = await apiFetch(`/api/admin/buses/${bus.id}/campus-status`, {
      method: 'PATCH',
      body: JSON.stringify(field === 'entered' ? { entered: checked } : { left: checked }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to update campus entry/exit status.');
      return;
    }
    notifyToast(
      `${bus.busNumber} (${bus.vehicleNumberPlate || bus.vehicleId}) status updated to "${json.bus.campusStatus}".`,
    );
    await loadData();
  };

  const resetRouteForm = () => {
    setEditingRoute(null);
    setRtCode('');
    setRtName('');
    setRtNameHi('');
    setRtStart('');
    setRtEnd('CDGI Campus, Indore');
    setRtDepTime('07:30');
    setRtArrTime('08:15');
    setRtDuration('45 mins');
    setRtBusId('');
  };

  const handleSaveRoute = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const codeErr = validateRouteCode(rtCode);
    if (codeErr) { setError(codeErr); return; }
    if (rtName.trim().length < 2) { setError('Route name is required.'); return; }
    if (rtStart.trim().length < 2 || rtEnd.trim().length < 2) {
      setError('Start point and end point are required.');
      return;
    }
    const body = {
      routeCode: rtCode.trim(),
      name: rtName.trim(),
      nameHi: rtNameHi.trim(),
      startPoint: rtStart.trim(),
      endPoint: rtEnd.trim(),
      departureTime: rtDepTime.trim(),
      arrivalTime: rtArrTime.trim(),
      estimatedDuration: rtDuration.trim(),
      assignedBusId: rtBusId ? Number(rtBusId) : null,
    };
    const url = editingRoute ? `/api/admin/routes/${editingRoute.id}` : '/api/admin/routes';
    const res = await apiFetch(url, {
      method: editingRoute ? 'PUT' : 'POST',
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to save route.');
      return;
    }
    resetRouteForm();
    notifyToast('Route and assigned bus/timings saved across all panels.');
    await loadData();
  };

  const handleRevertRouteChange = async (logId: number) => {
    setError('');
    const res = await apiFetch(`/api/admin/route-changes/${logId}/revert`, { method: 'POST' });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to revert driver route change.');
      return;
    }
    notifyToast('Driver route change reverted! Previous schedule restored & passengers notified.');
    await loadData();
  };

  const resetStopForm = () => {
    setEditingStop(null);
    setStName('');
    setStNameHi('');
    setStLandmark('');
    setStSeq(1);
    setStDistanceKm('');
    setStTime('08:00');
  };

  const handleSaveStop = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!stRouteId) { setError('Please select a route.'); return; }
    if (stName.trim().length < 2) { setError('Stop name is required.'); return; }
    const timeErr = validateTimeHHMM(stTime);
    if (timeErr) { setError(timeErr); return; }
    const body: Record<string, unknown> = {
      routeId: Number(stRouteId),
      name: stName.trim(),
      nameHi: stNameHi.trim(),
      landmark: stLandmark.trim(),
      sequenceOrder: Number(stSeq),
      arrivalTime: stTime.trim(),
    };
    if (stDistanceKm.trim() !== '') body.distanceKm = Number(stDistanceKm);
    const url = editingStop ? `/api/admin/stops/${editingStop.id}` : '/api/admin/stops';
    const res = await apiFetch(url, {
      method: editingStop ? 'PUT' : 'POST',
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to save stop.');
      return;
    }
    resetStopForm();
    notifyToast('Stop saved and assigned driver notified.');
    await loadData();
  };

  const handleSeatAction = async (status: 'available' | 'occupied' | 'damaged') => {
    if (!selectedSeat) return;
    setError('');
    const res = await apiFetch(`/api/admin/seats/${selectedSeat.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        damageNote: status === 'damaged' ? seatDamageNote || 'Marked damaged by Admin' : '',
        assignRegistrationId: status === 'occupied' && assignRegId ? Number(assignRegId) : null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to update seat.');
      return;
    }
    setSelectedSeat(null);
    setSeatDamageNote('');
    setAssignRegId('');
    notifyToast(`Seat updated to ${status}.`);
    await loadData();
  };

  const handleAddSeat = async (e: FormEvent) => {
    e.preventDefault();
    if (!seatBusId) return;
    setError('');
    const res = await apiFetch(`/api/admin/buses/${seatBusId}/seats`, {
      method: 'POST',
      body: JSON.stringify({
        side: addSeatSide,
        rowNumber: Number(addSeatRow),
        seatNumber: Number(addSeatNum),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to add seat.');
      return;
    }
    notifyToast(`Added seat ${json.seat.label}.`);
    await loadData();
  };

  const openManageRegistration = (reg: RegistrationInfo) => {
    setAlertingReg(null);
    setManagingReg(reg);
    setMngBusId(reg.busId ? String(reg.busId) : '');
    setMngSeatId(reg.seatId ? String(reg.seatId) : '');
    setMngAssignMode(reg.allowPassengerSeatChoice && !reg.seatId ? 'passenger_choice' : 'specific_seat');
    setMngStatus(
      reg.status === 'active' ||
        reg.status === 'extra_waitlist' ||
        reg.status === 'expired' ||
        reg.status === 'cancelled'
        ? reg.status
        : 'active',
    );
    setMngNote('');
  };

  const handleSaveReallocation = async (e: FormEvent) => {
    e.preventDefault();
    if (!managingReg) return;
    setError('');
    const payload: Record<string, unknown> = {
      status: mngStatus,
      note: mngNote.trim(),
    };
    if (mngStatus === 'cancelled' || mngStatus === 'expired' || mngStatus === 'extra_waitlist') {
      payload.seatId = null;
      payload.allowPassengerSeatChoice = false;
      payload.busId = mngBusId ? Number(mngBusId) : managingReg.busId;
    } else {
      if (!mngBusId) {
        setError('Please select a bus for an active assignment.');
        return;
      }
      payload.busId = Number(mngBusId);
      if (mngAssignMode === 'passenger_choice') {
        payload.seatId = null;
        payload.allowPassengerSeatChoice = true;
      } else {
        payload.seatId = mngSeatId ? Number(mngSeatId) : null;
        payload.allowPassengerSeatChoice = false;
      }
    }
    const res = await apiFetch(`/api/admin/registrations/${managingReg.id}/reallocate`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to update assignment.');
      return;
    }
    setManagingReg(null);
    notifyToast('Assignment updated and passenger notified.');
    await loadData();
  };

  const handleQuickRelease = async (regId: number) => {
    setError('');
    const res = await apiFetch(`/api/admin/registrations/${regId}/reallocate`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'cancelled', seatId: null, allowPassengerSeatChoice: false }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to release reservation.');
      return;
    }
    notifyToast('Reservation released and seat freed. Use Undo anytime to restore.');
    await loadData();
  };

  const openAlertPassenger = (
    reg: RegistrationInfo,
    defaultType: 'available_bus' | 'another_bus' | 'custom',
  ) => {
    setManagingReg(null);
    setAlertingReg(reg);
    setAlertType(defaultType);
    const defaultBus =
      data?.buses.find((b) => !b.isDeleted && (b.availableSeats ?? 0) > 0) ??
      data?.buses.find((b) => !b.isDeleted);
    setAlertBusId(defaultBus ? String(defaultBus.id) : '');
    setAlertMessage(
      defaultType === 'available_bus'
        ? AVAILABLE_BUS_UNASSIGNED_MESSAGE
        : defaultType === 'another_bus'
          ? `Another suitable bus (${defaultBus?.busNumber || 'check dashboard'}) has available seats. Please review this option in your Passenger Dashboard.`
          : '',
    );
  };

  const handleSendAlert = async (e: FormEvent) => {
    e.preventDefault();
    if (!alertingReg) return;
    setError('');
    const res = await apiFetch(`/api/admin/registrations/${alertingReg.id}/alert`, {
      method: 'POST',
      body: JSON.stringify({
        alertType,
        busId: alertBusId ? Number(alertBusId) : null,
        message: alertMessage.trim(),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to send alert.');
      return;
    }
    setAlertingReg(null);
    setAlertMessage('');
    notifyToast('Alert sent directly to the passenger dashboard.');
    await loadData();
  };

  const handleSupportQuickStatus = async (
    sr: SupportRequest,
    nextStatus: 'open' | 'in_progress' | 'resolved',
    responseText?: string,
  ) => {
    setError('');
    const res = await apiFetch(`/api/admin/support/${sr.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: nextStatus,
        adminResponse: responseText ?? sr.adminResponse ?? '',
        markSeatDamaged: false,
        newSeatId: null,
        alertBusId: null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to update support ticket.');
      return;
    }
    notifyToast(`Ticket #${sr.id} marked as ${nextStatus.replace('_', ' ')}.`);
    await loadData();
  };

  const handleResolveSupport = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeSupport) return;
    setError('');
    const res = await apiFetch(`/api/admin/support/${activeSupport.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: supStatus,
        adminResponse: supReply,
        markSeatDamaged: supMarkDamaged,
        newSeatId: supNewSeatId ? Number(supNewSeatId) : null,
        alertBusId: supAlertBusId ? Number(supAlertBusId) : null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to update support ticket.');
      return;
    }
    setActiveSupport(null);
    setSupReply('');
    setSupMarkDamaged(false);
    setSupNewSeatId('');
    setSupAlertBusId('');
    notifyToast('Support request updated and passenger notified.');
    await loadData();
  };

  const handleMarkNotificationRead = async (id: number) => {
    const res = await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    if (res.ok) {
      notifyToast('Notification marked as read.');
      await loadData();
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    const headers = [
      'ID',
      'Type',
      'Name',
      'Identifier',
      'Phone',
      'Email',
      'Route',
      'Stop',
      'BusDisplayNo',
      'VehicleNumberPlate',
      'SeatLocation',
      'RegistrationDate',
      'ExpiryDate',
      'Status',
      'Removed',
    ];
    const rows = data.registrations.map((r) => [
      r.id,
      r.passengerType,
      `"${r.fullName.replace(/"/g, '""')}"`,
      r.identifier,
      r.phone,
      r.email,
      r.route?.routeCode ?? '',
      `"${(r.stop?.name ?? '').replace(/"/g, '""')}"`,
      r.bus?.busNumber ?? '',
      r.bus?.vehicleNumberPlate || r.bus?.vehicleId || '',
      `"${r.seat?.seatLocation || r.seat?.label || 'Waitlist'}"`,
      r.registrationDate,
      r.expiryDate,
      r.status,
      r.isDeleted ? 'YES' : 'NO',
    ]);
    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campusbus-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !data) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        {t(lang, 'loading')}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 flex items-center justify-between gap-4">
        <span>{error || 'Unable to load admin console.'}</span>
        <button
          type="button"
          onClick={loadData}
          className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800"
        >
          Retry
        </button>
      </div>
    );
  }

  const activeBuses = data.buses.filter((b) => !b.isDeleted);
  const activeRoutes = data.routes.filter((r) => !r.isDeleted);
  const activeDrivers = data.drivers.filter((d) => !d.isDeleted);
  const activeStops = data.stops.filter((s) => !s.isDeleted);
  const waitlistRegs = data.registrations.filter(
    (r) => !r.isDeleted && r.status === 'extra_waitlist',
  );
  const removedWaitlistRegs = data.registrations.filter(
    (r) => r.isDeleted && r.previousStatus === 'extra_waitlist',
  );

  const visibleDrivers = showDeleted ? data.drivers : activeDrivers;
  const visibleBuses = showDeleted ? data.buses : activeBuses;
  const visibleRoutes = showDeleted ? data.routes : activeRoutes;
  const visibleStops = showDeleted ? data.stops : activeStops;

  const navItems: { id: AdminModule; label: string; icon: typeof LayoutGrid; badge?: number }[] = [
    { id: 'overview', label: lang === 'hi' ? 'अवलोकन' : 'Overview', icon: LayoutGrid },
    { id: 'students', label: lang === 'hi' ? 'छात्र' : 'Students', icon: Users, badge: data.stats.students },
    { id: 'faculty', label: lang === 'hi' ? 'फैकल्टी' : 'Faculty', icon: UserCheck, badge: data.stats.faculty },
    { id: 'waiting_list', label: lang === 'hi' ? 'प्रतीक्षा सूची' : 'Waiting List', icon: AlertTriangle, badge: waitlistRegs.length || undefined },
    { id: 'drivers', label: lang === 'hi' ? 'ड्राइवर' : 'Drivers', icon: UserCheck, badge: data.stats.drivers },
    { id: 'buses', label: lang === 'hi' ? 'बसें' : 'Buses', icon: Bus, badge: data.stats.buses },
    { id: 'add_bus', label: lang === 'hi' ? 'नई बस जोड़ें' : 'Add New Bus', icon: Plus },
    { id: 'routes', label: lang === 'hi' ? 'रूट' : 'Routes', icon: Route, badge: data.stats.routes },
    { id: 'stops', label: lang === 'hi' ? 'स्टॉप' : 'Stops', icon: MapPin, badge: activeStops.length },
    { id: 'seats', label: lang === 'hi' ? 'सीट प्रबंधन' : 'Seat Management', icon: Armchair },
    { id: 'allotted', label: lang === 'hi' ? 'आवंटित बसें' : 'Allotted Buses', icon: Bus },
    { id: 'reservations', label: lang === 'hi' ? 'सभी आरक्षण' : 'Reservations', icon: Users, badge: data.stats.activeReservations },
    { id: 'support', label: t(lang, 'support'), icon: LifeBuoy, badge: data.stats.openSupportRequests || undefined },
    { id: 'notifications', label: lang === 'hi' ? 'अलर्ट व ग्रुप' : 'Alerts & Groups', icon: MessageSquare },
    { id: 'reports', label: lang === 'hi' ? 'रिपोर्ट' : 'Reports', icon: FileBarChart2 },
  ];

  const filteredRegs = (list: RegistrationInfo[]) => {
    const base = showDeleted ? list : list.filter((r) => !r.isDeleted);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.identifier.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.stop?.name || '').toLowerCase().includes(q) ||
        (r.route?.routeCode || '').toLowerCase().includes(q) ||
        (r.bus?.busNumber || '').toLowerCase().includes(q) ||
        (r.bus?.vehicleNumberPlate || '').toLowerCase().includes(q),
    );
  };

  const activeSeatBus = activeBuses.find((b) => b.id === seatBusId) ?? activeBuses[0] ?? null;
  const availableSeatsAll = activeBuses.flatMap((b) =>
    (b.seats || [])
      .filter((s) => s.status === 'available')
      .map((s) => ({
        ...s,
        busNumber: b.busNumber,
        vehiclePlate: b.vehicleNumberPlate || b.vehicleId,
        routeCode: b.route?.routeCode || '',
      })),
  );

  const manageBusSeats = (
    activeBuses.find((b) => b.id === Number(mngBusId))?.seats ?? []
  ).filter((s) => s.status === 'available' || s.id === managingReg?.seatId);

  const renderRegTable = (rows: RegistrationInfo[], emptyMessage?: string) => {
    const items = filteredRegs(rows);
    return (
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, ID, bus, stop, or route..."
            className="w-full sm:w-72 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowDeleted((v) => !v)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                showDeleted
                  ? 'border-blue-700 bg-blue-50 text-blue-800'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {showDeleted ? 'Showing Removed' : 'Show Removed / Undo'}
            </button>
            <span className="text-xs font-mono text-slate-500 tabular-nums">{items.length} records</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Passenger</th>
                <th className="px-4 py-2.5 font-medium">ID / Dept</th>
                <th className="px-4 py-2.5 font-medium">Route / Stop</th>
                <th className="px-4 py-2.5 font-medium">Bus / Seat</th>
                <th className="px-4 py-2.5 font-medium">{t(lang, 'validUntil')}</th>
                <th className="px-4 py-2.5 font-medium">{t(lang, 'status')}</th>
                <th className="px-4 py-2.5 font-medium text-right">{t(lang, 'actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                    {emptyMessage || 'No matching records.'}
                  </td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr
                    key={r.id}
                    className={r.isDeleted ? 'bg-slate-50 opacity-75' : 'hover:bg-slate-50'}
                  >
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-slate-900">
                        {r.fullName}
                        {r.isDeleted && (
                          <span className="ml-2 text-[11px] font-semibold text-red-700">
                            (Removed)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {r.phone} · {r.email}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700 tabular-nums">
                      <div>{r.identifier}</div>
                      <div className="font-sans text-slate-500">
                        {formatRoleLabel(r.passengerType, lang)}{' '}
                        {r.department ? `· ${r.department}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      <div>
                        {r.route?.routeCode || '—'} · {r.stop?.name || '—'}
                      </div>
                      <div className="text-xs font-mono text-slate-500 tabular-nums">
                        {r.stop?.arrivalTime || ''}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-800 tabular-nums">
                      <div>
                        {r.bus ? `${r.bus.busNumber} · ${r.bus.vehicleNumberPlate || r.bus.vehicleId}` : '—'}
                      </div>
                      <div className="text-blue-700">
                        {r.seat
                          ? r.seat.seatLocation || `${r.seat.side} Side – Row ${r.seat.rowNumber} – Seat ${r.seat.seatNumber}`
                          : r.allowPassengerSeatChoice && r.status === 'active'
                            ? 'Self-select pending'
                            : r.status === 'extra_waitlist'
                              ? 'Waitlist'
                              : 'Unassigned'}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700 tabular-nums">
                      {r.expiryDate}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-semibold">
                      <span
                        className={
                          r.isDeleted
                            ? 'text-slate-500'
                            : r.status === 'active'
                              ? 'text-emerald-700'
                              : r.status === 'extra_waitlist'
                                ? 'text-amber-700'
                                : 'text-red-700'
                        }
                      >
                        {r.isDeleted ? 'Removed' : formatStatusLabel(r.status, lang)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                      {r.isDeleted ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleDeleteRestore('registrations', r.id, 'restore', r.fullName)
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Restore
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openManageRegistration(r)}
                            className="text-xs font-medium text-blue-700 hover:underline"
                          >
                            Manage Bus/Seat
                          </button>
                          <button
                            type="button"
                            onClick={() => openAlertPassenger(r, 'another_bus')}
                            className="text-xs font-medium text-amber-700 hover:underline"
                          >
                            Alert
                          </button>
                          {r.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => handleQuickRelease(r.id)}
                              className="text-xs font-medium text-slate-700 hover:underline"
                            >
                              Release
                            </button>
                          )}
                          {(r.status === 'cancelled' || r.status === 'expired') && (
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteRestore('registrations', r.id, 'restore', r.fullName)
                              }
                              className="text-xs font-semibold text-emerald-700 hover:underline"
                            >
                              Undo
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteRestore('registrations', r.id, 'delete', r.fullName)
                            }
                            className="text-xs font-medium text-red-700 hover:underline"
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Sidebar navigation */}
      <aside className="lg:col-span-3 xl:col-span-2 rounded-lg border border-slate-200 bg-white p-2 lg:sticky lg:top-20">
        <div className="px-3 py-2 flex items-center justify-between border-b border-slate-100 mb-1">
          <span className="text-xs font-semibold text-slate-500">{t(lang, 'adminTitle')}</span>
          <button
            type="button"
            onClick={loadData}
            title="Refresh data"
            className="text-slate-500 hover:text-slate-900"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
        <nav className="flex lg:flex-col gap-0.5 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = module === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setModule(item.id);
                  setError('');
                }}
                className={`flex items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active
                        ? 'text-blue-100'
                        : item.id === 'waiting_list'
                          ? 'font-bold text-red-700'
                          : 'text-slate-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main module content */}
      <div className="lg:col-span-9 xl:col-span-10 space-y-5">
        {toast && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 flex items-center justify-between gap-2">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast('')} className="text-emerald-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')} className="text-red-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Inline Manage Passenger / Reallocate Bus & Seat Panel */}
        {managingReg && (
          <form
            onSubmit={handleSaveReallocation}
            className="rounded-lg border border-blue-200 bg-blue-50/60 p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Manage Assignment · {managingReg.fullName} ({managingReg.identifier})
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Assign or change bus, pick any available seat, change status, or release reservation. Changes update the passenger dashboard immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingReg(null)}
                className="text-xs text-slate-600 hover:text-slate-900"
              >
                {t(lang, 'cancel')}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="text-xs">
                <span className="font-medium text-slate-700">Status</span>
                <select
                  value={mngStatus}
                  onChange={(e) =>
                    setMngStatus(
                      e.target.value as 'active' | 'extra_waitlist' | 'expired' | 'cancelled',
                    )
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="active">Active</option>
                  <option value="extra_waitlist">Waiting List</option>
                  <option value="cancelled">Cancelled / Released</option>
                  <option value="expired">Expired</option>
                </select>
              </label>
              <label className="text-xs">
                <span className="font-medium text-slate-700">Assign / Change Bus</span>
                <select
                  value={mngBusId}
                  onChange={(e) => {
                    setMngBusId(e.target.value);
                    setMngSeatId('');
                  }}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">No bus assigned</option>
                  {activeBuses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.busNumber} · {b.vehicleNumberPlate || b.vehicleId} ({b.route?.routeCode || 'No route'} · {b.availableSeats ?? 0} free)
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {mngStatus === 'active' && (
              <div className="rounded-md border border-blue-200 bg-white p-3.5 space-y-3">
                <div className="text-xs font-semibold text-slate-800">Seat Assignment Option</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label
                    className={`flex items-start gap-2.5 rounded-md border p-3 cursor-pointer text-xs ${
                      mngAssignMode === 'specific_seat'
                        ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="mngAssignMode"
                      checked={mngAssignMode === 'specific_seat'}
                      onChange={() => setMngAssignMode('specific_seat')}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-semibold">Option A: Assign Specific Seat</div>
                      <div className="text-slate-500 mt-0.5">Select an exact available physical seat below.</div>
                    </div>
                  </label>
                  <label
                    className={`flex items-start gap-2.5 rounded-md border p-3 cursor-pointer text-xs ${
                      mngAssignMode === 'passenger_choice'
                        ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="mngAssignMode"
                      checked={mngAssignMode === 'passenger_choice'}
                      onChange={() => {
                        setMngAssignMode('passenger_choice');
                        setMngSeatId('');
                      }}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-semibold">Option B: Let Passenger Choose Their Seat</div>
                      <div className="text-slate-500 mt-0.5">Passenger selects any live seat on this bus from their dashboard.</div>
                    </div>
                  </label>
                </div>

                {mngAssignMode === 'specific_seat' && (
                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">Available Physical Seat</span>
                    <select
                      disabled={!mngBusId}
                      value={mngSeatId}
                      onChange={(e) => setMngSeatId(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-50"
                    >
                      <option value="">No specific seat yet</option>
                      {manageBusSeats.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.seatLocation || `${s.side} Side – Row ${s.rowNumber} – Seat ${s.seatNumber}`} ({s.label})
                          {s.id === managingReg.seatId ? ' — Current' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}

            <label className="block text-xs">
              <span className="font-medium text-slate-700">Note for Passenger (optional)</span>
              <input
                type="text"
                value={mngNote}
                onChange={(e) => setMngNote(e.target.value)}
                placeholder="Example: Shifted to new Bus MP-09-CB-412 for faster pickup."
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                Save Assignment
              </button>
              <button
                type="button"
                onClick={() => setManagingReg(null)}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs text-slate-700"
              >
                {t(lang, 'cancel')}
              </button>
            </div>
          </form>
        )}

        {/* Inline Direct Passenger Alert Panel */}
        {alertingReg && (
          <form
            onSubmit={handleSendAlert}
            className="rounded-lg border border-amber-200 bg-amber-50 p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-amber-950">
                  Send Bus Alert to {alertingReg.fullName}
                </h3>
                <p className="text-xs text-amber-800 mt-0.5">
                  This alert appears directly in the passenger&apos;s Alerts tab and dashboard banner.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAlertingReg(null)}
                className="text-xs text-amber-900 hover:underline"
              >
                {t(lang, 'cancel')}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs">
                <span className="font-medium text-slate-700">Alert Type</span>
                <select
                  value={alertType}
                  onChange={(e) => {
                    const nextType = e.target.value as 'available_bus' | 'another_bus' | 'custom';
                    setAlertType(nextType);
                    if (nextType === 'available_bus') {
                      setAlertMessage(AVAILABLE_BUS_UNASSIGNED_MESSAGE);
                    }
                  }}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="available_bus">Alert Available Bus</option>
                  <option value="another_bus">Alert Another Bus</option>
                  <option value="custom">Custom Admin Message</option>
                </select>
              </label>
              <label className="text-xs">
                <span className="font-medium text-slate-700">Reference Bus (optional)</span>
                <select
                  value={alertBusId}
                  onChange={(e) => setAlertBusId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">None</option>
                  {activeBuses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.busNumber} · {b.vehicleNumberPlate || b.vehicleId} ({b.route?.routeCode || 'No route'} · {b.availableSeats ?? 0} free)
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-xs">
              <span className="font-medium text-slate-700">Alert Message *</span>
              <textarea
                required
                rows={3}
                value={alertMessage}
                onChange={(e) => setAlertMessage(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-amber-700 px-4 py-2 text-xs font-medium text-white hover:bg-amber-800"
              >
                <Bell className="w-3.5 h-3.5" />
                Send Alert Now
              </button>
              <button
                type="button"
                onClick={() => setAlertingReg(null)}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs text-slate-700"
              >
                {t(lang, 'cancel')}
              </button>
            </div>
          </form>
        )}

        {/* 1. OVERVIEW */}
        {module === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                  {t(lang, 'adminTitle')}
                </h2>
                <p className="text-sm text-slate-600">
                  {lang === 'hi'
                    ? 'छात्र, फैकल्टी, प्रतीक्षा सूची, ड्राइवर, बस, रूट, सीटें, ग्रुप संदेश और सपोर्ट प्रबंधित करें।'
                    : 'Manage students, faculty, waiting list, drivers, fleet buses, routes, seats, group announcements, and support.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRunExpiryCheck}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {t(lang, 'runExpiryCheck')}
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t(lang, 'exportCsv')}
                </button>
              </div>
            </div>

            {data.additionalBusAlerts.length > 0 && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-red-900">
                      {t(lang, 'additionalBusAlert')} ({data.additionalBusAlerts.length} route)
                    </div>
                    <p className="text-xs text-red-800 mt-0.5">
                      {data.additionalBusAlerts
                        .map(
                          (a) =>
                            `${a.routeCode} ${a.routeName}: ${a.extraRegistrations} waitlisted (> 6 threshold)`,
                        )
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setModule('waiting_list')}
                    className="rounded-md border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-800 hover:bg-red-100 whitespace-nowrap"
                  >
                    Manage Waitlist
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetBusForm();
                      setBusRouteId(String(data.additionalBusAlerts[0].routeId));
                      setModule('add_bus');
                    }}
                    className="rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800 whitespace-nowrap"
                  >
                    Add Bus for Route
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
              {[
                { label: lang === 'hi' ? 'छात्र' : 'Students', value: data.stats.students },
                { label: lang === 'hi' ? 'फैकल्टी' : 'Faculty', value: data.stats.faculty },
                { label: lang === 'hi' ? 'ड्राइवर' : 'Drivers', value: data.stats.drivers },
                { label: t(lang, 'busesLabel'), value: data.stats.buses },
                { label: t(lang, 'routesLabel'), value: data.stats.routes },
                { label: 'Entered Campus', value: data.stats.busesEnteredCampus ?? 0 },
                { label: 'Not Yet Entered', value: data.stats.busesNotYetEntered ?? 0 },
                { label: 'Left Campus', value: data.stats.busesLeftCampus ?? 0 },
                { label: t(lang, 'occupied'), value: data.stats.occupiedSeats },
                { label: t(lang, 'available'), value: data.stats.availableSeats },
                { label: t(lang, 'extraWaitlist'), value: data.stats.extraRegistrations, warn: data.stats.extraRegistrations > 6 },
                { label: 'Routes Needing Bus', value: data.stats.routesRequiringAdditionalBus, warn: data.stats.routesRequiringAdditionalBus > 0 },
              ].map((stat) => (
                <div key={stat.label} className="rounded-lg border border-slate-200 bg-white p-4">
                  <div className="text-xs text-slate-500">{stat.label}</div>
                  <div
                    className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                      stat.warn ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { id: 'waiting_list', title: 'Waiting List Management', desc: `${waitlistRegs.length} waiting passengers. Alert about new/suitable buses, assign, remove, or undo.` },
                { id: 'students', title: 'Student Registrations', desc: `${data.stats.students} records. Change bus, seat, alert, release, remove, or restore.` },
                { id: 'faculty', title: 'Faculty Registrations', desc: `${data.stats.faculty} records with max 2-year expiry rule.` },
                { id: 'drivers', title: 'Driver Management', desc: 'Admin-only creation: add, edit, remove, and restore drivers and bus assignments.' },
                { id: 'buses', title: 'Bus Management & Campus Gate', desc: `${data.stats.buses} yellow fleet buses with separate Display No., Number Plate, and digital Entry/Exit checkboxes.` },
                { id: 'routes', title: 'Route & Stop Management', desc: `${data.stats.routes} Indore routes tracking distances, timings, capacity, and waitlist.` },
                { id: 'seats', title: 'Seat Management', desc: 'Interactive Left (1–2) / Right (5–6) seat layout repair & reassignment.' },
                { id: 'support', title: 'Support Requests', desc: `${data.stats.openSupportRequests} open/in-progress passenger issues.` },
                { id: 'notifications', title: 'Alerts & Group Chat', desc: 'Send WhatsApp-style announcements per route group and manage notifications.' },
              ].map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setModule(card.id as AdminModule)}
                  className="rounded-lg border border-slate-200 bg-white p-5 text-left hover:border-blue-600 transition-colors"
                >
                  <div className="text-sm font-semibold text-slate-900">{card.title}</div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{card.desc}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 2. STUDENTS */}
        {module === 'students' && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">Student Registrations</h2>
            {renderRegTable(
              data.registrations.filter((r) => r.passengerType === 'student'),
              'No student registrations found.',
            )}
          </div>
        )}

        {/* 3. FACULTY */}
        {module === 'faculty' && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">Faculty Registrations</h2>
            {renderRegTable(
              data.registrations.filter((r) => r.passengerType === 'faculty'),
              'No faculty registrations found.',
            )}
          </div>
        )}

        {/* 3B. WAITING LIST MANAGEMENT */}
        {module === 'waiting_list' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Waiting List Management</h2>
                <p className="text-sm text-slate-600">
                  Alert waitlisted passengers about a newly added or suitable alternative bus, assign a seat directly, remove them, or restore removed entries.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetBusForm();
                  if (waitlistRegs[0]?.routeId) setBusRouteId(String(waitlistRegs[0].routeId));
                  setModule('add_bus');
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Plus className="w-3.5 h-3.5" />
                Add New Bus
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Passenger</th>
                    <th className="px-4 py-2.5 font-medium">Route / Stop</th>
                    <th className="px-4 py-2.5 font-medium">Registered</th>
                    <th className="px-4 py-2.5 font-medium text-right">Waiting List Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {waitlistRegs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-500">
                        No passengers are currently on the waiting list.
                      </td>
                    </tr>
                  ) : (
                    waitlistRegs.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{r.fullName}</div>
                          <div className="text-xs font-mono text-slate-500">
                            {r.identifier} · {formatRoleLabel(r.passengerType, lang)} · {r.phone}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <div>{r.route?.routeCode || '—'} · {r.route?.name || ''}</div>
                          <div className="text-slate-500">{r.stop?.name || '—'} ({r.stop?.arrivalTime || ''})</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                          {r.registrationDate}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openManageRegistration(r)}
                              className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                            >
                              Assign Bus + Seat
                            </button>
                            <button
                              type="button"
                              onClick={() => openAlertPassenger(r, 'available_bus')}
                              className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100"
                            >
                              Alert Available Bus
                            </button>
                            <button
                              type="button"
                              onClick={() => openAlertPassenger(r, 'another_bus')}
                              className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                            >
                              Alert Another Bus
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteRestore('registrations', r.id, 'delete', r.fullName)
                              }
                              className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                            >
                              Remove From Waiting List
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {removedWaitlistRegs.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="text-xs font-semibold text-slate-700">
                  Recently Removed from Waiting List (Undo / Restore)
                </div>
                <div className="divide-y divide-slate-200 bg-white rounded-md border border-slate-200">
                  {removedWaitlistRegs.map((r) => (
                    <div key={r.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <span className="font-medium text-slate-800">{r.fullName}</span>
                        <span className="ml-2 text-xs font-mono text-slate-500">
                          {r.identifier} · {r.route?.routeCode || '—'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteRestore('registrations', r.id, 'restore', r.fullName)
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Restore to Waitlist
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Boarding staff module completely removed */}

        {/* 4. DRIVER MANAGEMENT */}
        {module === 'drivers' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleSaveDriver} className="xl:col-span-4 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {editingDriver ? 'Edit Driver Account' : 'Create Driver Account'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Admin-managed only. Drivers sign in using the email and password you set here.
                </p>
              </div>
              {drvConflict && (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 space-y-2">
                  <div className="font-semibold">{drvConflict}</div>
                  <div>Do you want to reassign this bus to this driver?</div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => submitDriver(true)}
                      className="rounded-md bg-amber-700 px-3 py-1.5 font-medium text-white hover:bg-amber-800"
                    >
                      Confirm Reassign
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrvConflict('')}
                      className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-amber-900"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              <input required placeholder="Employee Code (DRV-104)" value={drvCode} onChange={(e) => setDrvCode(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
              <input required placeholder="Full Name (letters only)" value={drvName} onChange={(e) => setDrvName(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <input required inputMode="numeric" maxLength={10} placeholder="Phone Number (10 digits)" value={drvPhone} onChange={(e) => setDrvPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
              <input required type="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Driver Email (e.g. driver@gmail.com)" value={drvEmail} onChange={(e) => setDrvEmail(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <div className="space-y-1">
                <div className="relative">
                  <input
                    required={!editingDriver}
                    type={drvShowPassword ? 'text' : 'password'}
                    placeholder={editingDriver ? 'New Password (leave blank to keep)' : 'Login Password *'}
                    value={drvPassword}
                    onChange={(e) => setDrvPassword(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 pr-14 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setDrvShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-500 hover:text-slate-800"
                  >
                    {drvShowPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">Min 8 chars with uppercase, lowercase, number, and symbol.</p>
              </div>
              <input required placeholder="License Number (MP09-2022-12345)" value={drvLicense} onChange={(e) => setDrvLicense(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
              <input type="number" min={0} max={50} placeholder="Experience (years)" value={drvExp} onChange={(e) => setDrvExp(Number(e.target.value))} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
              <select value={drvBusId} onChange={(e) => { setDrvBusId(e.target.value); setDrvConflict(''); }} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="">Assign Bus (optional)</option>
                {activeBuses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.busNumber} · {b.vehicleNumberPlate || b.vehicleId} ({b.route?.routeCode || 'No route'}{b.driver ? ` · ${b.driver.name}` : ' · Unassigned'})
                  </option>
                ))}
              </select>
              <div className="flex gap-2 pt-1">
                <button type="submit" className="flex-1 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">{editingDriver ? 'Update Driver' : 'Create Driver'}</button>
                {editingDriver && (
                  <button type="button" onClick={resetDriverForm} className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">{t(lang, 'cancel')}</button>
                )}
              </div>
            </form>

            <div className="xl:col-span-8 rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
                <span className="text-xs font-medium text-slate-600">{visibleDrivers.length} drivers</span>
                <button
                  type="button"
                  onClick={() => setShowDeleted((v) => !v)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${showDeleted ? 'border-blue-700 bg-blue-50 text-blue-800' : 'border-slate-300 bg-white text-slate-600'}`}
                >
                  {showDeleted ? 'Showing Removed' : 'Show Removed'}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Driver</th>
                      <th className="px-4 py-2.5 font-medium">Contact &amp; Login</th>
                      <th className="px-4 py-2.5 font-medium">Assigned Bus / Route</th>
                      <th className="px-4 py-2.5 font-medium text-right">{t(lang, 'actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleDrivers.map((d) => (
                      <tr key={d.id} className={d.isDeleted ? 'bg-slate-50 opacity-75' : 'hover:bg-slate-50'}>
                        <td className="px-4 py-3 flex items-center gap-3">
                          <img src={d.photoUrl} alt={d.name} referrerPolicy="no-referrer" className="w-9 h-9 rounded-full object-cover border border-slate-200" />
                          <div>
                            <div className="font-medium text-slate-900">
                              {d.name}
                              {d.isDeleted && <span className="ml-2 text-[11px] font-semibold text-red-700">(Removed)</span>}
                            </div>
                            <div className="text-xs font-mono text-slate-500 tabular-nums">{d.employeeCode} · {d.licenseNumber}</div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <div className="font-mono tabular-nums">{d.phone}</div>
                          <div className="text-slate-500">{d.email || '—'}</div>
                          <div className={`mt-0.5 font-medium ${d.hasLoginAccount ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {d.hasLoginAccount ? 'Login active' : 'No login yet'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {d.assignedBuses && d.assignedBuses.length > 0
                            ? d.assignedBuses.map((ab) => `${ab.busNumber} · ${ab.vehicleNumberPlate} (${ab.route?.routeCode || '—'})`).join(', ')
                            : 'Unassigned'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-3">
                          {d.isDeleted ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteRestore('drivers', d.id, 'restore', d.name)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Restore
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDriver(d);
                                  setDrvCode(d.employeeCode);
                                  setDrvName(d.name);
                                  setDrvPhone(d.phone);
                                  setDrvEmail(d.email);
                                  setDrvPassword('');
                                  setDrvConflict('');
                                  setDrvLicense(d.licenseNumber);
                                  setDrvExp(d.experienceYears);
                                  setDrvBusId(d.assignedBuses?.[0]?.id ? String(d.assignedBuses[0].id) : '');
                                }}
                                className="text-xs font-medium text-blue-700 hover:underline"
                              >
                                {t(lang, 'edit')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRestore('drivers', d.id, 'delete', d.name)}
                                className="text-xs font-medium text-red-700 hover:underline"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 5. BUS MANAGEMENT & DIGITAL CAMPUS ENTRY / EXIT */}
        {module === 'buses' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Bus Management &amp; Campus Gate Tracking</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Each bus stores a separate front-windshield Display Number and legal Vehicle Number Plate. Use the checkboxes below to record campus entry and exit digitally.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDeleted((v) => !v)}
                  className={`rounded-md border px-3 py-2 text-xs font-medium ${showDeleted ? 'border-blue-700 bg-blue-50 text-blue-800' : 'border-slate-300 bg-white text-slate-700'}`}
                >
                  {showDeleted ? 'Showing Removed' : 'Show Removed'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetBusForm();
                    setModule('add_bus');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add New Bus
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5">
                <div className="text-[11px] font-medium text-emerald-800">Entered Campus</div>
                <div className="font-mono text-2xl font-bold text-emerald-900 tabular-nums">{data.stats.busesEnteredCampus ?? 0}</div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5">
                <div className="text-[11px] font-medium text-amber-800">Not Yet Entered</div>
                <div className="font-mono text-2xl font-bold text-amber-900 tabular-nums">{data.stats.busesNotYetEntered ?? 0}</div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-100 p-3.5">
                <div className="text-[11px] font-medium text-slate-700">Left Campus</div>
                <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">{data.stats.busesLeftCampus ?? 0}</div>
              </div>
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3.5">
                <div className="text-[11px] font-medium text-blue-800">Not Yet Left</div>
                <div className="font-mono text-2xl font-bold text-blue-900 tabular-nums">{data.stats.busesNotYetLeft ?? 0}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {visibleBuses.map((b) => (
                <div
                  key={b.id}
                  className={`rounded-lg border border-slate-200 bg-white overflow-hidden flex flex-col ${b.isDeleted ? 'opacity-70' : ''}`}
                >
                  <div className="h-40 bg-slate-100">
                    {b.photoUrl && (
                      <img src={b.photoUrl} alt={`${b.busNumber} (${b.vehicleNumberPlate || b.vehicleId})`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white tabular-nums">
                          {b.busNumber}
                        </span>
                        <span className="rounded border border-amber-400 bg-amber-300 px-2 py-0.5 font-mono text-xs font-bold text-slate-950 tabular-nums">
                          {b.vehicleNumberPlate || b.vehicleId}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-600">{b.modelName}</span>
                        {b.isDeleted ? (
                          <span className="text-[11px] font-semibold text-red-700">(Removed)</span>
                        ) : (
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                              b.campusStatus === 'Entered Campus'
                                ? 'bg-emerald-100 text-emerald-800'
                                : b.campusStatus === 'Left Campus'
                                  ? 'bg-slate-200 text-slate-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {b.campusStatus || 'Not Yet Entered'}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-700 pt-1">
                        {t(lang, 'route')}: <span className="font-medium">{b.route ? `${b.route.routeCode} ${b.route.name}` : 'Unassigned'}</span>
                      </div>
                      <div className="text-xs text-slate-700">
                        {t(lang, 'driver')}: <span className="font-medium">{b.driver?.name || 'Unassigned'}</span>
                      </div>

                      {!b.isDeleted && (
                        <div className="mt-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 space-y-1.5 text-xs">
                          <label className="flex items-center justify-between gap-2 cursor-pointer">
                            <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                              <input
                                type="checkbox"
                                checked={b.campusEntryStatus === 'entered'}
                                onChange={(e) => handleCampusGateToggle(b, 'entered', e.target.checked)}
                                className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                              />
                              Bus Entered Campus
                            </span>
                            {b.campusEnteredAt && (
                              <span className="font-mono text-[10px] text-emerald-700">
                                {new Date(b.campusEnteredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            )}
                          </label>
                          <label className="flex items-center justify-between gap-2 cursor-pointer">
                            <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                              <input
                                type="checkbox"
                                checked={b.campusExitStatus === 'left'}
                                onChange={(e) => handleCampusGateToggle(b, 'left', e.target.checked)}
                                className="rounded border-slate-300 text-slate-800 focus:ring-slate-600"
                              />
                              Bus Left Campus
                            </span>
                            {b.campusExitedAt && (
                              <span className="font-mono text-[10px] text-slate-600">
                                {new Date(b.campusExitedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            )}
                          </label>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-mono tabular-nums">
                      <span>{b.occupiedSeats}/{b.totalSeats} occupied</span>
                      <div className="flex gap-3 font-sans">
                        {b.isDeleted ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteRestore('buses', b.id, 'restore', b.busNumber)}
                            className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Restore
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setSeatBusId(b.id);
                                setSelectedSeat(null);
                                setModule('seats');
                              }}
                              className="text-blue-700 font-medium hover:underline"
                            >
                              Manage Seats
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBus(b);
                                setDisplayNumber(b.displayNumber || b.busNumber.replace(/^bus\s*no\.?\s*/i, ''));
                                setVehicleNumberPlate(b.vehicleNumberPlate || b.vehicleId);
                                setModelName(b.modelName);
                                setBusRouteId(b.routeId ? String(b.routeId) : '');
                                setBusDriverId(b.driverId ? String(b.driverId) : '');
                                setRowsCount(b.rowsCount);
                                setLeftPerRow(b.leftSeatsPerRow);
                                setRightPerRow(b.rightSeatsPerRow);
                                setBusPhotoData('');
                                setModule('add_bus');
                              }}
                              className="text-slate-700 font-medium hover:underline"
                            >
                              {t(lang, 'edit')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRestore('buses', b.id, 'delete', b.busNumber)}
                              className="text-red-700 font-medium hover:underline"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Digital Campus Gate Entry/Exit Log */}
            <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Campus Gate Entry / Exit Log</h3>
                <span className="text-xs font-mono text-slate-500">{data.campusLogs?.length ?? 0} entries</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="px-4 py-2 font-medium">Bus Display No.</th>
                      <th className="px-4 py-2 font-medium">Vehicle Number Plate</th>
                      <th className="px-4 py-2 font-medium">Action</th>
                      <th className="px-4 py-2 font-medium">Date &amp; Time</th>
                      <th className="px-4 py-2 font-medium">Recorded By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {!data.campusLogs || data.campusLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                          No gate entry or exit records logged yet.
                        </td>
                      </tr>
                    ) : (
                      data.campusLogs.slice(0, 20).map((log) => (
                        <tr key={log.id}>
                          <td className="px-4 py-2 font-mono font-semibold text-slate-900">{log.busNumber}</td>
                          <td className="px-4 py-2 font-mono text-slate-700">{log.vehicleNumberPlate}</td>
                          <td className="px-4 py-2">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                                log.action === 'entered'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : log.action === 'left'
                                    ? 'bg-slate-200 text-slate-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {log.action.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-4 py-2 font-mono text-slate-600">{new Date(log.timestamp).toLocaleString()}</td>
                          <td className="px-4 py-2 text-slate-600">{log.markedBy}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 6. ADD / EDIT BUS */}
        {module === 'add_bus' && (
          <form onSubmit={handleSaveBus} className="rounded-lg border border-slate-200 bg-white p-6 space-y-5 max-w-2xl">
            <h2 className="text-xl font-semibold text-slate-900">
              {editingBus ? `Edit ${editingBus.busNumber} (${editingBus.vehicleNumberPlate || editingBus.vehicleId})` : 'Add New Bus & Configure Seat Layout'}
            </h2>
            {busConflict && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-2">
                <div className="font-semibold">{busConflict}</div>
                <div>Do you want to reassign this bus to the selected driver?</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => submitBus(true)}
                    className="rounded-md bg-amber-700 px-3 py-1.5 font-medium text-white hover:bg-amber-800"
                  >
                    Confirm Reassign
                  </button>
                  <button
                    type="button"
                    onClick={() => setBusConflict('')}
                    className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-amber-900"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="text-sm">
                <span className="text-xs font-medium text-slate-700">Bus Display Number (Windshield) *</span>
                <input required value={displayNumber} onChange={(e) => setDisplayNumber(e.target.value)} placeholder="12 (shown as Bus No. 12)" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
              </label>
              <label className="text-sm">
                <span className="text-xs font-medium text-slate-700">Vehicle Number Plate (Legal Reg.) *</span>
                <input required value={vehicleNumberPlate} onChange={(e) => setVehicleNumberPlate(e.target.value.toUpperCase())} placeholder="MP09AB1234" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono uppercase" />
              </label>
              <label className="text-sm sm:col-span-2">
                <span className="text-xs font-medium text-slate-700">Model Name</span>
                <input value={modelName} onChange={(e) => setModelName(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </label>
              <label className="text-sm">
                <span className="text-xs font-medium text-slate-700">Assign Route</span>
                <select value={busRouteId} onChange={(e) => setBusRouteId(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="">Unassigned</option>
                  {activeRoutes.map((r) => (
                    <option key={r.id} value={r.id}>{r.routeCode} — {r.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="text-xs font-medium text-slate-700">Assign Driver</span>
                <select value={busDriverId} onChange={(e) => { setBusDriverId(e.target.value); setBusConflict(''); }} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="">Unassigned</option>
                  {activeDrivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.phone})
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="text-xs font-medium text-slate-700">Rows</span>
                <input type="number" min={1} max={15} value={rowsCount} onChange={(e) => setRowsCount(Number(e.target.value))} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm">
                  <span className="text-xs font-medium text-slate-700">Left / Row</span>
                  <input type="number" min={1} max={3} value={leftPerRow} onChange={(e) => setLeftPerRow(Number(e.target.value))} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
                </label>
                <label className="text-sm">
                  <span className="text-xs font-medium text-slate-700">Right / Row</span>
                  <input type="number" min={1} max={3} value={rightPerRow} onChange={(e) => setRightPerRow(Number(e.target.value))} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
                </label>
              </div>
              <label className="text-sm sm:col-span-2">
                <span className="text-xs font-medium text-slate-700">{t(lang, 'uploadPhoto')} (PNG / JPG / WebP, max 2MB)</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handlePhotoUpload} className="mt-1 block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium" />
                {busPhotoData && (
                  <img src={busPhotoData} alt="Preview" className="mt-2 h-32 rounded-md border border-slate-200 object-cover" />
                )}
              </label>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span className="text-slate-600">
                Layout: {rowsCount} rows × ({leftPerRow} Left + {rightPerRow} Right)
              </span>
              <span className="font-semibold text-slate-900">
                Total Seat Capacity: {rowsCount * (leftPerRow + rightPerRow)} seats
              </span>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="rounded-md bg-blue-700 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800">{t(lang, 'save')}</button>
              <button type="button" onClick={() => { resetBusForm(); setModule('buses'); }} className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700">{t(lang, 'cancel')}</button>
            </div>
          </form>
        )}

        {/* 7. ROUTE MANAGEMENT */}
        {module === 'routes' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form onSubmit={handleSaveRoute} className="xl:col-span-4 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">{editingRoute ? 'Edit Route & Assigned Bus' : 'Add Route & Assign Bus'}</h3>
                <input required placeholder="Route Code (RT-05)" value={rtCode} onChange={(e) => setRtCode(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
                <input required placeholder="Route Name (English)" value={rtName} onChange={(e) => setRtName(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Route Name (Hindi)" value={rtNameHi} onChange={(e) => setRtNameHi(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Start Point" value={rtStart} onChange={(e) => setRtStart(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Destination (CDGI Campus, Indore)" value={rtEnd} onChange={(e) => setRtEnd(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-slate-600">
                    Departure Time
                    <input required placeholder="07:30" value={rtDepTime} onChange={(e) => setRtDepTime(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900" />
                  </label>
                  <label className="text-[11px] text-slate-600">
                    Expected Arrival
                    <input required placeholder="08:15" value={rtArrTime} onChange={(e) => setRtArrTime(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900" />
                  </label>
                </div>
                <input placeholder="Estimated Duration (45 mins)" value={rtDuration} onChange={(e) => setRtDuration(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <label className="block text-[11px] text-slate-600">
                  Assign Bus to This Route
                  <select value={rtBusId} onChange={(e) => setRtBusId(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900">
                    <option value="">Select Bus (optional)</option>
                    {activeBuses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.busNumber} · {b.vehicleNumberPlate || b.vehicleId} ({b.driver?.name || 'No driver'} · {b.totalSeats} seats)
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex gap-2">
                  <button type="submit" className="flex-1 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">{t(lang, 'save')}</button>
                  {editingRoute && (
                    <button type="button" onClick={resetRouteForm} className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">{t(lang, 'cancel')}</button>
                  )}
                </div>
              </form>
              <div className="xl:col-span-8 rounded-lg border border-slate-200 bg-white overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
                  <span className="text-xs font-medium text-slate-600">{visibleRoutes.length} routes (showing assigned buses, timings &amp; stops)</span>
                  <button
                    type="button"
                    onClick={() => setShowDeleted((v) => !v)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${showDeleted ? 'border-blue-700 bg-blue-50 text-blue-800' : 'border-slate-300 bg-white text-slate-600'}`}
                  >
                    {showDeleted ? 'Showing Removed' : 'Show Removed'}
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Route, Assigned Bus &amp; Stop Timings</th>
                        <th className="px-4 py-2.5 font-medium">Capacity</th>
                        <th className="px-4 py-2.5 font-medium">Waitlist</th>
                        <th className="px-4 py-2.5 font-medium text-right">{t(lang, 'actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleRoutes.map((r) => (
                        <tr key={r.id} className={r.isDeleted ? 'bg-slate-50 opacity-75' : 'hover:bg-slate-50'}>
                          <td className="px-4 py-3 space-y-1">
                            <div className="font-medium text-slate-900">
                              {r.routeCode} · {r.name}
                              {r.isDeleted && <span className="ml-2 text-xs text-red-700">(Removed)</span>}
                            </div>
                            <div className="text-xs text-slate-600">
                              {r.startPoint} → {r.endPoint} · <span className="font-mono">{r.departureTime || r.stops?.[0]?.arrivalTime || '—'} → {r.arrivalTime || r.stops?.[r.stops.length - 1]?.arrivalTime || '—'}</span> ({r.estimatedDuration})
                            </div>
                            <div className="text-[11px] text-blue-800 font-medium">
                              {(r.buses && r.buses.length > 0)
                                ? r.buses.map((b) => `${b.busNumber} (${b.vehicleNumberPlate}) — ${b.driverName || 'No driver'}`).join(' · ')
                                : 'No bus assigned yet'}
                            </div>
                            {r.stops && r.stops.length > 0 && (
                              <div className="text-[11px] text-slate-500 font-mono">
                                {r.stops.map((s) => `${s.name} ${s.arrivalTime}${s.distanceKm !== undefined ? ` (${s.distanceKm.toFixed(1)}km)` : ''}`).join(' ↓ ')}
                              </div>
                            )}
                            {r.operationalNote && (
                              <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded px-2 py-0.5 inline-block">
                                Driver Note: {r.operationalNote}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums">
                            {r.capacity?.occupiedSeats ?? 0} / {r.capacity?.usableCapacity ?? 0} ({r.capacity?.availableSeats ?? 0} free)
                          </td>
                          <td className={`px-4 py-3 font-mono text-xs font-semibold tabular-nums ${(r.capacity?.extraRegistrations ?? 0) > 6 ? 'text-red-700' : 'text-slate-700'}`}>
                            {r.capacity?.extraRegistrations ?? 0}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-3">
                            {r.isDeleted ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteRestore('routes', r.id, 'restore', r.routeCode)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Restore
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingRoute(r);
                                    setRtCode(r.routeCode);
                                    setRtName(r.name);
                                    setRtNameHi(r.nameHi);
                                    setRtStart(r.startPoint);
                                    setRtEnd(r.endPoint);
                                    setRtDepTime(r.departureTime || r.stops?.[0]?.arrivalTime || '07:30');
                                    setRtArrTime(r.arrivalTime || r.stops?.[r.stops.length - 1]?.arrivalTime || '08:15');
                                    setRtDuration(r.estimatedDuration);
                                    setRtBusId(r.buses?.[0]?.id ? String(r.buses[0].id) : '');
                                  }}
                                  className="text-xs font-medium text-blue-700 hover:underline"
                                >
                                  {t(lang, 'edit')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRestore('routes', r.id, 'delete', r.routeCode)}
                                  className="text-xs font-medium text-red-700 hover:underline"
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Driver Operational Route Changes (Admin Review & Revert) */}
            <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Driver Operational Route Changes (Admin Review &amp; Revert)
                </h3>
                <span className="text-xs font-mono text-slate-500">
                  {data.routeChangeLogs?.length ?? 0} logged
                </span>
              </div>
              {(!data.routeChangeLogs || data.routeChangeLogs.length === 0) ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No driver route/timing modifications recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.routeChangeLogs.map((log) => (
                    <div key={log.id} className="px-5 py-3.5 flex flex-wrap items-start justify-between gap-4 text-xs">
                      <div className="space-y-1">
                        <div className="font-semibold text-slate-900">
                          {log.routeCode} · Bus {log.busNumber} · updated by {log.driverName}
                          {log.reverted && (
                            <span className="ml-2 text-emerald-700 font-medium">(Reverted by Admin)</span>
                          )}
                        </div>
                        <div className="text-slate-700">{log.summary}</div>
                        <div className="text-slate-500">
                          Reason: {log.reason} · Previous: {log.previousDepartureTime}→{log.previousArrivalTime} · New: {log.newDepartureTime}→{log.newArrivalTime}
                        </div>
                      </div>
                      {!log.reverted && (
                        <button
                          type="button"
                          onClick={() => handleRevertRouteChange(log.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Revert to Previous
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 8. STOP MANAGEMENT */}
        {module === 'stops' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleSaveStop} className="xl:col-span-4 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">{editingStop ? 'Edit Stop' : 'Add Stop (Notifies Driver)'}</h3>
              <select required value={stRouteId} onChange={(e) => setStRouteId(e.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="">Select Route</option>
                {activeRoutes.map((r) => (
                  <option key={r.id} value={r.id}>{r.routeCode} — {r.name}</option>
                ))}
              </select>
              <input required placeholder="Stop Name (English)" value={stName} onChange={(e) => setStName(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <input placeholder="Stop Name (Hindi)" value={stNameHi} onChange={(e) => setStNameHi(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <input placeholder="Landmark" value={stLandmark} onChange={(e) => setStLandmark(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <div className="grid grid-cols-3 gap-2">
                <input required type="number" min={1} max={50} placeholder="Seq" value={stSeq} onChange={(e) => setStSeq(Number(e.target.value))} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
                <input type="number" min={0} step="0.1" placeholder="km" value={stDistanceKm} onChange={(e) => setStDistanceKm(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
                <input required placeholder="08:15" value={stTime} onChange={(e) => setStTime(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="flex-1 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">{t(lang, 'save')}</button>
                {editingStop && (
                  <button type="button" onClick={resetStopForm} className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">{t(lang, 'cancel')}</button>
                )}
              </div>
            </form>
            <div className="xl:col-span-8 rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
                <span className="text-xs font-medium text-slate-600">{visibleStops.length} stops</span>
                <button
                  type="button"
                  onClick={() => setShowDeleted((v) => !v)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${showDeleted ? 'border-blue-700 bg-blue-50 text-blue-800' : 'border-slate-300 bg-white text-slate-600'}`}
                >
                  {showDeleted ? 'Showing Removed' : 'Show Removed'}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Stop</th>
                      <th className="px-4 py-2.5 font-medium">Route</th>
                      <th className="px-4 py-2.5 font-medium">Order / Time</th>
                      <th className="px-4 py-2.5 font-medium text-right">{t(lang, 'actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleStops.map((s) => (
                      <tr key={s.id} className={s.isDeleted ? 'bg-slate-50 opacity-75' : 'hover:bg-slate-50'}>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">
                            {s.name}
                            {s.isDeleted && <span className="ml-2 text-xs text-red-700">(Removed)</span>}
                          </div>
                          <div className="text-xs text-slate-500">{s.landmark || s.nameHi}</div>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{s.route?.routeCode || '—'}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-700 tabular-nums">
                          #{s.sequenceOrder} · {s.arrivalTime}{s.distanceKm !== undefined ? ` · ${s.distanceKm.toFixed(1)} km` : ''}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-3">
                          {s.isDeleted ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteRestore('stops', s.id, 'restore', s.name)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Restore
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStop(s);
                                  setStRouteId(String(s.routeId));
                                  setStName(s.name);
                                  setStNameHi(s.nameHi);
                                  setStLandmark(s.landmark);
                                  setStSeq(s.sequenceOrder);
                                  setStDistanceKm(s.distanceKm !== undefined ? String(s.distanceKm) : '');
                                  setStTime(s.arrivalTime);
                                }}
                                className="text-xs font-medium text-blue-700 hover:underline"
                              >
                                {t(lang, 'edit')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRestore('stops', s.id, 'delete', s.name)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline"
                              >
                                <Trash2 className="w-3 h-3" />
                                Delete
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 9. SEAT MANAGEMENT */}
        {module === 'seats' && activeSeatBus && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-slate-900">Physical Seat Management</h2>
              <select
                value={activeSeatBus.id}
                onChange={(e) => {
                  setSeatBusId(Number(e.target.value));
                  setSelectedSeat(null);
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
              >
                {activeBuses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.busNumber} · {b.vehicleNumberPlate || b.vehicleId} — {b.route?.routeCode || 'Unassigned'} ({b.occupiedSeats}/{b.totalSeats})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-7">
                <SeatMap
                  seats={activeSeatBus.seats || []}
                  lang={lang}
                  showPassengerNames
                  selectedSeatId={selectedSeat?.id ?? null}
                  onSelectSeat={(seat) => {
                    setSelectedSeat(seat);
                    setSeatDamageNote(seat.damageNote || '');
                  }}
                />
              </div>

              <div className="xl:col-span-5 space-y-4">
                <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {selectedSeat
                      ? `Manage Seat: ${selectedSeat.seatLocation || `${selectedSeat.side} Side – Row ${selectedSeat.rowNumber} – Seat ${selectedSeat.seatNumber}`} (${selectedSeat.label})`
                      : 'Click any seat in the map to inspect or update'}
                  </h3>
                  {selectedSeat && (() => {
                    const seatReg = selectedSeat.passenger
                      ? data.registrations.find((r) => r.id === selectedSeat.passenger?.id && !r.isDeleted) ?? null
                      : null;
                    return (
                      <>
                        <div className="text-xs text-slate-600 space-y-1">
                          <div>
                            Current status: <span className="font-semibold text-slate-900">{formatStatusLabel(selectedSeat.status, lang)}</span>
                          </div>
                          {selectedSeat.passenger && (
                            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-slate-800 space-y-0.5">
                              <div>
                                Passenger: <span className="font-semibold">{selectedSeat.passenger.fullName}</span> ({selectedSeat.passenger.identifier})
                              </div>
                              <div>
                                Status: <span className="font-medium">{formatStatusLabel(selectedSeat.passenger.status || 'active', lang)}</span>
                              </div>
                            </div>
                          )}
                        </div>
                        <input
                          type="text"
                          value={seatDamageNote}
                          onChange={(e) => setSeatDamageNote(e.target.value)}
                          placeholder="Damage / maintenance note (if marking damaged)"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        />
                        {selectedSeat.status === 'occupied' && seatReg ? (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleQuickRelease(seatReg.id)}
                              className="rounded-md bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
                            >
                              Release Seat
                            </button>
                            <button
                              type="button"
                              onClick={() => openManageRegistration(seatReg)}
                              className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
                            >
                              Change Seat
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRestore('registrations', seatReg.id, 'delete', seatReg.fullName)}
                              className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                            >
                              Remove Assignment
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSeatAction('damaged')}
                              className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800"
                            >
                              Mark Damaged
                            </button>
                          </div>
                        ) : (
                          <>
                            <select
                              value={assignRegId}
                              onChange={(e) => setAssignRegId(e.target.value)}
                              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                            >
                              <option value="">Assign Passenger (Waitlisted / Active)...</option>
                              {data.registrations
                                .filter((r) => !r.isDeleted && (r.status === 'extra_waitlist' || r.status === 'active'))
                                .map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.fullName} ({r.identifier}) — {r.status === 'extra_waitlist' ? 'Waiting List' : r.seatId ? 'Seated' : 'Unassigned'}
                                  </option>
                                ))}
                            </select>
                            <div className="flex flex-wrap gap-2">
                              <button type="button" onClick={() => handleSeatAction('available')} className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800">
                                Set Available
                              </button>
                              <button type="button" onClick={() => handleSeatAction('damaged')} className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800">
                                Mark Damaged
                              </button>
                              <button type="button" onClick={() => handleSeatAction('occupied')} disabled={!assignRegId} className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50">
                                Assign Passenger
                              </button>
                            </div>
                          </>
                        )}
                        <div className="border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 space-y-0.5">
                          <div><strong>Release:</strong> Frees seat back to available while keeping record history.</div>
                          <div><strong>Remove:</strong> Soft-deletes assignment and frees seat immediately.</div>
                          <div><strong>Undo:</strong> Restores the exact previous bus/seat snapshot from Reservations.</div>
                        </div>
                      </>
                    );
                  })()}
                </div>

                <form onSubmit={handleAddSeat} className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">Add Physical Seat to {activeSeatBus.busNumber}</h3>
                  <div className="grid grid-cols-3 gap-2">
                    <select value={addSeatSide} onChange={(e) => setAddSeatSide(e.target.value as 'Left' | 'Right')} className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm">
                      <option value="Left">Left</option>
                      <option value="Right">Right</option>
                    </select>
                    <input type="number" min={1} max={20} value={addSeatRow} onChange={(e) => setAddSeatRow(Number(e.target.value))} placeholder="Row" className="rounded-md border border-slate-300 px-2.5 py-2 text-sm font-mono" />
                    <input type="number" min={1} max={5} value={addSeatNum} onChange={(e) => setAddSeatNum(Number(e.target.value))} placeholder="Seat" className="rounded-md border border-slate-300 px-2.5 py-2 text-sm font-mono" />
                  </div>
                  <button type="submit" className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100">
                    + Add Seat
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* 10. ALLOTTED BUSES */}
        {module === 'allotted' && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">Allotted Buses &amp; Live Occupancy</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeBuses.map((b) => (
                <div key={b.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">{b.busNumber}</span>
                      <span className="rounded border border-amber-400 bg-amber-300 px-2 py-0.5 font-mono text-xs font-bold text-slate-950">{b.vehicleNumberPlate || b.vehicleId}</span>
                    </div>
                    <span className="font-mono text-xs text-blue-700">{b.route?.routeCode || 'Unassigned'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-sm text-slate-700">
                    <span>{b.route?.name || 'No route assigned'}</span>
                    <span className="text-[11px] font-semibold text-slate-600">{b.campusStatus || 'Not Yet Entered'}</span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Driver: <span className="font-medium text-slate-900">{b.driver?.name || 'Unassigned'}</span> ({b.driver?.phone || '—'})
                  </div>
                  <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs font-mono tabular-nums">
                    <div><span className="text-slate-400 block font-sans">Total</span>{b.totalSeats}</div>
                    <div><span className="text-slate-400 block font-sans">Occupied</span>{b.occupiedSeats}</div>
                    <div><span className="text-slate-400 block font-sans">Free</span><span className="text-emerald-700">{b.availableSeats}</span></div>
                    <div><span className="text-slate-400 block font-sans">Damaged</span><span className="text-red-700">{b.damagedSeats}</span></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 11. RESERVATIONS */}
        {module === 'reservations' && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">All Bus Reservations</h2>
            {renderRegTable(data.registrations, 'No reservations found.')}
          </div>
        )}

        {/* 12. SUPPORT REQUESTS */}
        {module === 'support' && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">Support &amp; Reports Management</h2>
            {activeSupport && (
              <form onSubmit={handleResolveSupport} className="rounded-lg border border-blue-200 bg-blue-50/60 p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Ticket #{activeSupport.id}: {activeSupport.subject} ({activeSupport.passengerName})
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">{activeSupport.description}</div>
                  </div>
                  <button type="button" onClick={() => setActiveSupport(null)} className="text-xs text-slate-600 hover:underline">
                    {t(lang, 'cancel')}
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <select value={supStatus} onChange={(e) => setSupStatus(e.target.value as 'open' | 'in_progress' | 'resolved')} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved / Closed</option>
                  </select>
                  <select value={supNewSeatId} onChange={(e) => setSupNewSeatId(e.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="">Change Seat / Move Bus (optional)</option>
                    {availableSeatsAll.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.busNumber} · {s.vehiclePlate} ({s.routeCode}) — {s.seatLocation || `${s.side} Side – Row ${s.rowNumber} – Seat ${s.seatNumber}`}
                      </option>
                    ))}
                  </select>
                  <select value={supAlertBusId} onChange={(e) => setSupAlertBusId(e.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="">Alert About Another Bus (optional)</option>
                    {activeBuses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.busNumber} · {b.vehicleNumberPlate || b.vehicleId} ({b.availableSeats ?? 0} free seats)
                      </option>
                    ))}
                  </select>
                </div>
                {activeSupport.seatId && (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-800">
                    <input type="checkbox" checked={supMarkDamaged} onChange={(e) => setSupMarkDamaged(e.target.checked)} />
                    Mark reported seat damaged / unavailable
                  </label>
                )}
                <textarea rows={2} placeholder="Admin response sent to passenger..." value={supReply} onChange={(e) => setSupReply(e.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
                <div className="flex gap-2">
                  <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800">Save Action &amp; Notify Passenger</button>
                  <button type="button" onClick={() => setActiveSupport(null)} className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs text-slate-700">{t(lang, 'cancel')}</button>
                </div>
              </form>
            )}
            <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
              {data.supportRequests.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">No support requests submitted yet.</div>
              ) : (
                data.supportRequests.map((sr) => (
                  <div key={sr.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-slate-900">
                        #{sr.id} · {sr.subject}{' '}
                        <span className="text-xs font-normal text-slate-500">({formatCategoryLabel(sr.category, lang)})</span>
                      </div>
                      <p className="text-xs text-slate-600">{sr.description}</p>
                      <div className="text-xs text-slate-500">
                        {sr.passengerName} ({sr.passengerEmail})
                        {sr.bus ? ` · ${sr.bus.busNumber}` : ''}
                        {sr.seat ? ` · ${sr.seat.label}` : ''}
                      </div>
                      {sr.adminResponse && (
                        <div className="text-xs text-blue-800 bg-blue-50 border border-blue-100 rounded px-2.5 py-1.5 inline-block mt-1">
                          Admin reply: {sr.adminResponse}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span
                        className={`text-xs font-semibold ${
                          sr.status === 'resolved'
                            ? 'text-emerald-700'
                            : sr.status === 'in_progress'
                              ? 'text-blue-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {formatStatusLabel(sr.status, lang)}
                      </span>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {sr.status === 'open' && (
                          <button
                            type="button"
                            onClick={() => handleSupportQuickStatus(sr, 'in_progress')}
                            className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100"
                          >
                            Mark In Progress
                          </button>
                        )}
                        {sr.status !== 'resolved' ? (
                          <button
                            type="button"
                            onClick={() => handleSupportQuickStatus(sr, 'resolved')}
                            className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                          >
                            Mark Resolved
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSupportQuickStatus(sr, 'open')}
                            className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                          >
                            Reopen
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSupport(sr);
                            setSupStatus(sr.status === 'resolved' ? 'resolved' : 'in_progress');
                            setSupReply(sr.adminResponse || '');
                            setSupMarkDamaged(false);
                            setSupNewSeatId('');
                            setSupAlertBusId('');
                          }}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
                        >
                          Take Action
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 14. NOTIFICATIONS & WHATSAPP-STYLE GROUP CHAT */}
        {module === 'notifications' && (
          <div className="space-y-6">
            <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
              <div className="px-5 py-3 bg-slate-50 text-sm font-semibold text-slate-900">
                System &amp; Admin Notifications ({data.notifications.filter((n) => !n.isRead).length} unread)
              </div>
              {data.notifications.length === 0 ? (
                <div className="p-6 text-sm text-slate-500">No admin notifications yet.</div>
              ) : (
                data.notifications.map((n) => (
                  <div key={n.id} className={`px-5 py-3 flex items-start justify-between gap-4 ${n.isRead ? 'opacity-65' : ''}`}>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                      <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkNotificationRead(n.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 shrink-0"
                      >
                        <Check className="w-3 h-3" />
                        Mark Read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {activeRoutes.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {activeRoutes.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveGroupRouteId(r.id)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium ${activeGroupRouteId === r.id ? 'border-blue-700 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-600'}`}
                    >
                      {r.routeCode} · {r.name}
                    </button>
                  ))}
                </div>
                {activeGroupRouteId && (
                  <GroupChat
                    routeLabel={activeRoutes.find((r) => r.id === activeGroupRouteId)?.routeCode || ''}
                    messages={data.groupMessages.filter((m) => m.routeId === activeGroupRouteId)}
                    lang={lang}
                    userRole="admin"
                    currentUserName={currentUserName}
                    onSend={async (category, message) => {
                      const res = await apiFetch(`/api/groups/${activeGroupRouteId}/messages`, {
                        method: 'POST',
                        body: JSON.stringify({ category, message }),
                      });
                      const json = await res.json();
                      if (!res.ok) throw new Error(json.error || 'Failed to send announcement.');
                      notifyToast('Announcement sent to route group.');
                      await loadData();
                    }}
                    onDelete={async (msgId) => {
                      await handleDeleteRestore('messages', msgId, 'delete', 'Message');
                    }}
                    onRestore={async (msgId) => {
                      await handleDeleteRestore('messages', msgId, 'restore', 'Message');
                    }}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* 15. REPORTS */}
        {module === 'reports' && (
          <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Fleet Utilization Report</h2>
                <p className="text-xs text-slate-500 mt-0.5">Live local JSON counts across active CDGI routes, seats, and waiting list demand.</p>
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Download className="w-3.5 h-3.5" />
                {t(lang, 'exportCsv')}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Route</th>
                    <th className="py-2 px-4 font-medium">Buses</th>
                    <th className="py-2 px-4 font-medium">Usable Capacity</th>
                    <th className="py-2 px-4 font-medium">Occupied</th>
                    <th className="py-2 px-4 font-medium">Available</th>
                    <th className="py-2 px-4 font-medium">Damaged</th>
                    <th className="py-2 px-4 font-medium">Extra Waitlist</th>
                    <th className="py-2 pl-4 font-medium">Flag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-xs tabular-nums">
                  {activeRoutes.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">{r.routeCode} · {r.name}</td>
                      <td className="py-2.5 px-4">{r.capacity?.totalBuses ?? 0}</td>
                      <td className="py-2.5 px-4">{r.capacity?.usableCapacity ?? 0}</td>
                      <td className="py-2.5 px-4">{r.capacity?.occupiedSeats ?? 0}</td>
                      <td className="py-2.5 px-4 text-emerald-700">{r.capacity?.availableSeats ?? 0}</td>
                      <td className="py-2.5 px-4 text-red-700">{r.capacity?.damagedSeats ?? 0}</td>
                      <td className="py-2.5 px-4">{r.capacity?.extraRegistrations ?? 0}</td>
                      <td className={`py-2.5 pl-4 font-sans font-semibold ${r.capacity?.needsAdditionalBus ? 'text-red-700' : 'text-emerald-700'}`}>
                        {r.capacity?.needsAdditionalBus ? 'Additional Bus Required' : 'OK'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
