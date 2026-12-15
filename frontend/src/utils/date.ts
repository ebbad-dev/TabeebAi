const KARACHI = 'Asia/Karachi';

/** Full readable date: "Tuesday, 15 December 2026" */
export function formatClinicDate(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleDateString('en-GB', {
    timeZone: KARACHI,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Time only: "11:00 AM" */
export function formatClinicTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    timeZone: KARACHI,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/** Greeting based on Karachi hour */
export function greeting(): string {
  const hour = new Date().toLocaleString('en-US', {
    timeZone: KARACHI,
    hour: 'numeric',
    hour12: false,
  });
  const h = parseInt(hour, 10);
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
