// Shared strict validation helpers used on BOTH frontend and backend.

export const NAME_REGEX = /^[A-Za-z][A-Za-z\s]*$/;
export const ENROLLMENT_REGEX = /^[A-Za-z0-9]{4,24}$/;
export const EMPLOYEE_ID_REGEX = /^[A-Za-z0-9][A-Za-z0-9-]{2,29}$/;
export const PHONE_REGEX = /^\d{10}$/;
export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
export const BUS_NUMBER_REGEX = /^[A-Za-z0-9][A-Za-z0-9-]{3,20}$/;
export const VEHICLE_ID_REGEX = /^[A-Za-z0-9][A-Za-z0-9-]{2,24}$/;
export const ROUTE_CODE_REGEX = /^[A-Za-z0-9][A-Za-z0-9-]{1,15}$/;
export const LICENSE_REGEX = /^[A-Za-z0-9][A-Za-z0-9-]{4,24}$/;
export const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysInMonth(year: number, month: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return 0;
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isValidStrictCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [yStr, mStr, dStr] = value.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return false;
  if (!Number.isInteger(month) || month < 1 || month > 12) return false;
  const maxDay = getDaysInMonth(year, month);
  if (!Number.isInteger(day) || day < 1 || day > maxDay) return false;
  return true;
}

export function addYearsISO(dateStr: string, years: number): string {
  if (!isValidStrictCalendarDate(dateStr)) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetYear = y + years;
  const maxDay = getDaysInMonth(targetYear, m);
  const clampedDay = Math.min(d, maxDay);
  return `${targetYear}-${String(m).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function validatePersonName(value: string, label = 'Name'): string | null {
  const v = value.trim();
  if (v.length < 2) return `${label} must be at least 2 letters.`;
  if (v.length > 80) return `${label} cannot exceed 80 characters.`;
  if (!NAME_REGEX.test(v)) return `${label} must contain letters and spaces only (no numbers or symbols).`;
  return null;
}

export function validateEnrollment(value: string): string | null {
  const v = value.trim();
  if (!v) return 'Enrollment number is required.';
  if (!ENROLLMENT_REGEX.test(v)) {
    return 'Enrollment number must be 4–24 letters and digits only (no spaces or special characters).';
  }
  return null;
}

export function validateEmployeeId(value: string, label = 'Employee ID'): string | null {
  const v = value.trim();
  if (!v) return `${label} is required.`;
  if (!EMPLOYEE_ID_REGEX.test(v)) {
    return `${label} must contain letters, digits, or hyphens only (no spaces or special symbols).`;
  }
  return null;
}

export function validatePhone10(value: string, label = 'Contact number'): string | null {
  const v = value.trim();
  if (!PHONE_REGEX.test(v)) {
    return `${label} must contain exactly 10 digits (numbers only, no spaces or symbols).`;
  }
  return null;
}

export function validateEmailAddress(value: string): string | null {
  const v = value.trim();
  if (!v) return 'Email address is required.';
  if (v.length > 120) return 'Email address is too long.';
  if (!EMAIL_REGEX.test(v)) {
    return 'Please enter a valid email address (for example: name@gmail.com).';
  }
  return null;
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter.';
  if (!/\d/.test(password)) return 'Password must include at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include at least one special character (e.g. @, #, $, !).';
  return null;
}

export function validateDisplayNumber(value: string): string | null {
  const v = value.trim().replace(/^bus\s*no\.?\s*/i, '');
  if (!/^[A-Za-z0-9]{1,8}$/.test(v)) {
    return 'Bus display number must be 1–8 letters or digits (e.g. 12, 11, 9, 8).';
  }
  return null;
}

export function validateBusNumber(value: string): string | null {
  const v = value.trim().replace(/\s+/g, '');
  if (!/^[A-Za-z0-9-]{4,21}$/.test(v)) {
    return 'Vehicle number plate must be 4–21 letters, digits, or hyphens only (e.g. MP09AB1234).';
  }
  return null;
}

export function validateVehicleId(value: string): string | null {
  const v = value.trim().replace(/\s+/g, '');
  if (!/^[A-Za-z0-9-]{3,25}$/.test(v)) {
    return 'Vehicle number plate / ID must be 3–25 letters, digits, or hyphens only (e.g. MP09AB1234).';
  }
  return null;
}

export function validateRouteCode(value: string): string | null {
  const v = value.trim();
  if (!ROUTE_CODE_REGEX.test(v)) {
    return 'Route code must contain letters, digits, or hyphens only (e.g. R-01).';
  }
  return null;
}

export function validateLicenseNumber(value: string): string | null {
  const v = value.trim();
  if (!LICENSE_REGEX.test(v)) {
    return 'License number must be 5–25 letters, digits, or hyphens only (e.g. MP09-2022-12345).';
  }
  return null;
}

export function validateTimeHHMM(value: string): string | null {
  if (!TIME_HHMM_REGEX.test(value.trim())) {
    return 'Arrival time must be a valid 24-hour time (HH:MM, e.g. 08:15).';
  }
  return null;
}

export const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTHS_HI = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
];

export const AVAILABLE_BUS_UNASSIGNED_MESSAGE =
  'A seat has not been allotted to you yet, but this bus is available. You may use this bus and adjust yourself according to availability.';
