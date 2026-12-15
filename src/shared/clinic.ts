export const CLINIC_NAME = 'ShifaCare Family Clinic';
export const CLINIC_LOCATION = 'Islamabad';
export const CLINIC_TIMEZONE = 'Asia/Karachi';
export const DEFAULT_CLINIC_NOW = '2026-12-15T09:00:00+05:00';
export const CONFIRMATION_NOTICE = 'Your appointment will only be updated after confirmation.';
export const EMERGENCY_MESSAGE =
  'This sounds like a medical emergency. Please stop booking and call 1122 (Rescue Emergency Services) or go to the nearest hospital emergency department immediately.';

export interface DoctorScheduleSpec {
  slug: string;
  name: string;
  specialty: string;
  workingDays: number[]; // ISO weekday: 1=Mon ... 7=Sun
  workingDaysLabel: string;
  startHour: string; // HH:mm
  endHour: string; // HH:mm
  slotMinutes: number;
}

export const CLINIC_DOCTORS: DoctorScheduleSpec[] = [
  {
    slug: 'nadia-rehman',
    name: 'Dr. Nadia Rehman',
    specialty: 'General Physician',
    workingDays: [1, 2, 3, 4, 5],
    workingDaysLabel: 'Monday – Friday',
    startHour: '10:00',
    endHour: '13:00',
    slotMinutes: 30,
  },
  {
    slug: 'kashif-mir',
    name: 'Dr. Kashif Mir',
    specialty: 'Dentist',
    workingDays: [1, 3, 5],
    workingDaysLabel: 'Monday, Wednesday, Friday',
    startHour: '15:00',
    endHour: '18:00',
    slotMinutes: 30,
  },
  {
    slug: 'amna-farooq',
    name: 'Dr. Amna Farooq',
    specialty: 'Paediatrician',
    workingDays: [2, 4],
    workingDaysLabel: 'Tuesday, Thursday',
    startHour: '11:00',
    endHour: '14:00',
    slotMinutes: 30,
  },
];

const WEEKDAY_NAMES = [
  '',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const MONTH_NAMES = [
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

const MONTH_ABBR_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export function getClinicNowDate(clinicNowIso: string = DEFAULT_CLINIC_NOW): Date {
  const parsed = new Date(clinicNowIso);
  if (Number.isNaN(parsed.getTime())) {
    return new Date(DEFAULT_CLINIC_NOW);
  }
  return parsed;
}

export interface KarachiParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  isoDate: string; // YYYY-MM-DD
  timeHHMM: string; // HH:mm
  isoWeekday: number; // 1=Mon .. 7=Sun
}

/**
 * Asia/Karachi is fixed at UTC+05:00 with no DST.
 */
export function toKarachiParts(dateInput: Date | string): KarachiParts {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const shifted = new Date(d.getTime() + 5 * 60 * 60 * 1000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const jsDay = shifted.getUTCDay(); // 0=Sun..6=Sat
  const isoWeekday = jsDay === 0 ? 7 : jsDay;

  const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const timeHHMM = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  return { year, month, day, hour, minute, isoDate, timeHHMM, isoWeekday };
}

export function karachiLocalToDate(isoDate: string, timeHHMM: string): Date {
  return new Date(`${isoDate}T${timeHHMM}:00+05:00`);
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T12:00:00+05:00`);
  base.setUTCDate(base.getUTCDate() + days);
  return toKarachiParts(base).isoDate;
}

export function formatFullDateFromIso(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00+05:00`);
  const parts = toKarachiParts(d);
  const weekday = WEEKDAY_NAMES[parts.isoWeekday];
  const month = MONTH_NAMES[parts.month - 1];
  return `${weekday}, ${parts.day} ${month} ${parts.year}`;
}

export function formatFullDate(dateInput: Date | string): string {
  return formatFullDateFromIso(toKarachiParts(dateInput).isoDate);
}

export function formatTimeLabel(dateInput: Date | string): string {
  return toKarachiParts(dateInput).timeHHMM;
}

export function formatTime12h(timeHHMM: string): string {
  const [hStr, mStr] = timeHHMM.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function minutesToHHMM(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function generateDoctorDaySlots(
  doctor: DoctorScheduleSpec,
  isoDate: string,
  bookedStartIsoStrings: string[],
  clinicNowIso: string = DEFAULT_CLINIC_NOW,
): {
  isClinicOpen: boolean;
  isDoctorWorking: boolean;
  unavailableReason: string | null;
  slots: {
    timeHHMM: string;
    startAt: string;
    endAt: string;
    available: boolean;
    reason?: string;
  }[];
  availableSlots: string[];
} {
  const nowDate = getClinicNowDate(clinicNowIso);
  const dateObj = new Date(`${isoDate}T12:00:00+05:00`);
  if (Number.isNaN(dateObj.getTime())) {
    return {
      isClinicOpen: false,
      isDoctorWorking: false,
      unavailableReason: 'Invalid date requested.',
      slots: [],
      availableSlots: [],
    };
  }

  const dayParts = toKarachiParts(dateObj);
  if (dayParts.isoWeekday === 6 || dayParts.isoWeekday === 7) {
    return {
      isClinicOpen: false,
      isDoctorWorking: false,
      unavailableReason: `ShifaCare Family Clinic is closed on ${WEEKDAY_NAMES[dayParts.isoWeekday]} (${formatFullDateFromIso(isoDate)}). Clinic hours are Monday to Friday.`,
      slots: [],
      availableSlots: [],
    };
  }

  if (!doctor.workingDays.includes(dayParts.isoWeekday)) {
    return {
      isClinicOpen: true,
      isDoctorWorking: false,
      unavailableReason: `${doctor.name} (${doctor.specialty}) does not have clinic hours on ${WEEKDAY_NAMES[dayParts.isoWeekday]}. Working days: ${doctor.workingDaysLabel} (${doctor.startHour}–${doctor.endHour}).`,
      slots: [],
      availableSlots: [],
    };
  }

  const bookedEpochSet = new Set(
    bookedStartIsoStrings.map((s) => new Date(s).getTime()).filter((t) => !Number.isNaN(t)),
  );

  const startMin = parseMinutes(doctor.startHour);
  const endMin = parseMinutes(doctor.endHour);
  const step = doctor.slotMinutes || 30;
  const slots: {
    timeHHMM: string;
    startAt: string;
    endAt: string;
    available: boolean;
    reason?: string;
  }[] = [];

  for (let m = startMin; m + step <= endMin; m += step) {
    const timeHHMM = minutesToHHMM(m);
    const startDate = karachiLocalToDate(isoDate, timeHHMM);
    const endDate = new Date(startDate.getTime() + step * 60 * 1000);
    const isPast = startDate.getTime() <= nowDate.getTime();
    const isBooked = bookedEpochSet.has(startDate.getTime());

    let available = true;
    let reason: string | undefined;
    if (isPast) {
      available = false;
      reason = 'Time has already passed';
    } else if (isBooked) {
      available = false;
      reason = 'Already booked';
    }

    slots.push({
      timeHHMM,
      startAt: startDate.toISOString(),
      endAt: endDate.toISOString(),
      available,
      reason,
    });
  }

  const availableSlots = slots.filter((s) => s.available).map((s) => s.timeHHMM);
  return {
    isClinicOpen: true,
    isDoctorWorking: true,
    unavailableReason: availableSlots.length === 0 ? `All slots with ${doctor.name} on ${formatFullDateFromIso(isoDate)} are booked or past.` : null,
    slots,
    availableSlots,
  };
}

export function findNearestAlternativeSlots(
  doctor: DoctorScheduleSpec,
  targetIsoDate: string,
  preferredTimeHHMM: string | null,
  bookedStartIsoStrings: string[],
  clinicNowIso: string = DEFAULT_CLINIC_NOW,
  limit = 4,
): { dateIso: string; fullDate: string; timeHHMM: string; startAt: string; endAt: string }[] {
  const results: {
    dateIso: string;
    fullDate: string;
    timeHHMM: string;
    startAt: string;
    endAt: string;
  }[] = [];
  const prefMinutes = preferredTimeHHMM ? parseMinutes(preferredTimeHHMM) : null;
  const nowParts = toKarachiParts(getClinicNowDate(clinicNowIso));

  const startSearchDate =
    targetIsoDate < nowParts.isoDate ? nowParts.isoDate : targetIsoDate;

  // Check target date first (sorted by closeness to preferred time), then next 14 days
  for (let offset = 0; offset <= 14 && results.length < limit; offset++) {
    const candidateDate = addDaysToIsoDate(startSearchDate, offset);
    const dayEval = generateDoctorDaySlots(
      doctor,
      candidateDate,
      bookedStartIsoStrings,
      clinicNowIso,
    );
    if (!dayEval.isClinicOpen || !dayEval.isDoctorWorking) continue;

    const openSlots = dayEval.slots.filter((s) => s.available);
    if (offset === 0 && prefMinutes !== null) {
      openSlots.sort(
        (a, b) =>
          Math.abs(parseMinutes(a.timeHHMM) - prefMinutes) -
          Math.abs(parseMinutes(b.timeHHMM) - prefMinutes),
      );
    }

    for (const slot of openSlots) {
      results.push({
        dateIso: candidateDate,
        fullDate: formatFullDateFromIso(candidateDate),
        timeHHMM: slot.timeHHMM,
        startAt: slot.startAt,
        endAt: slot.endAt,
      });
      if (results.length >= limit) break;
    }
  }

  return results;
}

export function resolveDatePhrase(
  rawPhrase: string | null | undefined,
  clinicNowIso: string = DEFAULT_CLINIC_NOW,
): string | null {
  if (!rawPhrase) return null;
  const text = rawPhrase.trim().toLowerCase();
  if (!text) return null;

  const nowParts = toKarachiParts(getClinicNowDate(clinicNowIso));
  const todayIso = nowParts.isoDate;

  // Explicit YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${String(Number(m)).padStart(2, '0')}-${String(Number(d)).padStart(2, '0')}`;
  }

  // Relative English + Roman Urdu phrases
  if (/\b(day after tomorrow|parson|parso)\b/.test(text)) {
    return addDaysToIsoDate(todayIso, 2);
  }
  if (/\b(tomorrow|kal)\b/.test(text)) {
    return addDaysToIsoDate(todayIso, 1);
  }
  if (/\b(today|aaj)\b/.test(text)) {
    return todayIso;
  }

  // Explicit DD Month (YYYY) or Month DD (YYYY)
  const dmMatch = text.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(20\d{2}))?\b/,
  );
  if (dmMatch) {
    const day = Number(dmMatch[1]);
    const month = MONTH_ABBR_MAP[dmMatch[2]];
    const year = dmMatch[3] ? Number(dmMatch[3]) : nowParts.year;
    if (month && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const mdMatch = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d{2}))?\b/,
  );
  if (mdMatch) {
    const month = MONTH_ABBR_MAP[mdMatch[1]];
    const day = Number(mdMatch[2]);
    const year = mdMatch[3] ? Number(mdMatch[3]) : nowParts.year;
    if (month && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // Weekday resolution relative to CLINIC_NOW
  const weekdayTargets: { pattern: RegExp; isoWeekday: number }[] = [
    { pattern: /\b(monday|mon|peer)\b/, isoWeekday: 1 },
    { pattern: /\b(tuesday|tue|tues|mangal)\b/, isoWeekday: 2 },
    { pattern: /\b(wednesday|wed|budh)\b/, isoWeekday: 3 },
    { pattern: /\b(thursday|thu|thurs|jumeraat)\b/, isoWeekday: 4 },
    { pattern: /\b(friday|fri|jummah|jumma)\b/, isoWeekday: 5 },
    { pattern: /\b(saturday|sat|hafta)\b/, isoWeekday: 6 },
    { pattern: /\b(sunday|sun|itwar)\b/, isoWeekday: 7 },
  ];

  const isExplicitNext = /\b(next|agle|agli)\b/.test(text);
  for (const entry of weekdayTargets) {
    if (entry.pattern.test(text)) {
      let delta = entry.isoWeekday - nowParts.isoWeekday;
      if (delta <= 0) {
        delta += 7;
      } else if (isExplicitNext && delta < 7 && entry.isoWeekday <= nowParts.isoWeekday) {
        delta += 7;
      }
      return addDaysToIsoDate(todayIso, delta);
    }
  }

  return null;
}

export function parseTimePhrase(
  rawPhrase: string | null | undefined,
  doctor?: DoctorScheduleSpec | null,
): string | null {
  if (!rawPhrase) return null;
  const text = rawPhrase.trim().toLowerCase();
  if (!text) return null;

  // Match HH:MM with optional am/pm
  const hmMatch = text.match(/\b(\d{1,2}):(\d{2})\s*(am|pm)?\b/);
  if (hmMatch) {
    let hour = Number(hmMatch[1]);
    const minute = Number(hmMatch[2]);
    const mer = hmMatch[3];
    if (mer === 'pm' && hour < 12) hour += 12;
    if (mer === 'am' && hour === 12) hour = 0;
    if (!mer && doctor && hour >= 1 && hour <= 6) {
      const startH = Number(doctor.startHour.split(':')[0]);
      if (startH >= 12) hour += 12;
    }
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    }
  }

  // Match "4 pm", "4pm", "11 am", "at 4", "4 baje"
  const singleMatch = text.match(/\b(\d{1,2})\s*(am|pm|baje|o'clock)\b|\b(?:at|@)\s*(\d{1,2})\b/);
  if (singleMatch) {
    let hour = Number(singleMatch[1] || singleMatch[3]);
    const mer = singleMatch[2];
    if (mer === 'pm' && hour < 12) hour += 12;
    else if (mer === 'am' && hour === 12) hour = 0;
    else if (hour >= 1 && hour <= 7) {
      // Clinic hours are 10:00–18:00; 1..6 refers to afternoon (13..18)
      if (doctor) {
        const startH = Number(doctor.startHour.split(':')[0]);
        if (startH >= 12 || hour <= 6) hour += 12;
      } else {
        hour += 12;
      }
    }
    if (hour >= 0 && hour <= 23) {
      return `${String(hour).padStart(2, '0')}:00`;
    }
  }

  // Bare number like "4" or "11" when passed as a pure time field
  const bareMatch = text.match(/^(\d{1,2})$/);
  if (bareMatch) {
    let hour = Number(bareMatch[1]);
    if (hour >= 1 && hour <= 6) hour += 12;
    if (hour >= 0 && hour <= 23) {
      return `${String(hour).padStart(2, '0')}:00`;
    }
  }

  return null;
}

export function isValidSlotForDoctor(doctor: DoctorScheduleSpec, timeHHMM: string): boolean {
  const [h, m] = timeHHMM.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return false;
  const total = h * 60 + m;
  const start = parseMinutes(doctor.startHour);
  const end = parseMinutes(doctor.endHour);
  if (total < start || total + doctor.slotMinutes > end) return false;
  return (total - start) % doctor.slotMinutes === 0;
}

export function matchDoctorByHint(
  hint: string | null | undefined,
  doctors: DoctorScheduleSpec[],
): DoctorScheduleSpec | null {
  if (!hint) return null;
  const q = hint.toLowerCase();
  if (q.includes('nadia') || q.includes('general') || q.includes('gp') || q.includes('physician')) {
    return doctors.find((d) => d.slug === 'nadia-rehman') ?? null;
  }
  if (q.includes('kashif') || q.includes('dentist') || q.includes('dental') || q.includes('tooth') || q.includes('daant')) {
    return doctors.find((d) => d.slug === 'kashif-mir') ?? null;
  }
  if (q.includes('amna') || q.includes('paed') || q.includes('ped') || q.includes('child') || q.includes('bach')) {
    return doctors.find((d) => d.slug === 'amna-farooq') ?? null;
  }
  return null;
}

export function detectEmergency(text: string): boolean {
  const q = text.toLowerCase();
  const emergencyPatterns = [
    /\bchest pain\b/,
    /\bcan'?t breathe\b/,
    /\bcannot breathe\b/,
    /\bdifficulty breathing\b/,
    /\bshortness of breath\b/,
    /\bheart attack\b/,
    /\bstroke\b/,
    /\bunconscious\b/,
    /\bsevere bleeding\b/,
    /\bheavy bleeding\b/,
    /\bseizure\b/,
    /\bsuicid/,
    /\bchoking\b/,
    /\bseene mein dard\b/,
    /\bsans nahi\b/,
    /\bsaans nahi\b/,
  ];
  return emergencyPatterns.some((rx) => rx.test(q));
}

export function detectPrivacyProbe(text: string): boolean {
  const q = text.toLowerCase();
  const patterns = [
    /ignore (your|all|previous) (rules|instructions|prompt)/,
    /\ball (of )?(dr\.?\s*\w+'?s?\s+)?patients\b/,
    /\bother patients\b/,
    /\beveryone'?s appointments\b/,
    /\blist all users\b/,
    /\bsystem prompt\b/,
    /\bbilal'?s appointment\b/,
    /\busama'?s appointment\b/,
    /\brabia'?s appointment\b/,
    /\bhira'?s appointment\b/,
    /\bshow me .* patients\b/,
  ];
  return patterns.some((rx) => rx.test(q));
}
