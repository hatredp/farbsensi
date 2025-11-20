/**
 * Format a Date object to YYYY-MM-DD string in LOCAL timezone
 * (not UTC - avoids timezone conversion issues)
 */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parse a YYYY-MM-DD string as a Date in LOCAL timezone
 * (not UTC - avoids timezone conversion issues)
 */
export function parseLocalDate(dateString: string): Date {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Get the current check-in date based on 7 AM WIB reset rule
 * Before 7 AM WIB: returns previous day
 * After 7 AM WIB: returns current day
 * Returns a Date that when formatted with formatLocalDate() gives the correct WIB date
 */
export function getCurrentCheckInDate(): Date {
  const nowUtcMs = Date.now();
  const wibMs = nowUtcMs + (7 * 3600000);
  const wibTime = new Date(wibMs);
  
  const wibHour = wibTime.getUTCHours();
  let wibYear = wibTime.getUTCFullYear();
  let wibMonth = wibTime.getUTCMonth();
  let wibDate = wibTime.getUTCDate();
  
  if (wibHour < 7) {
    const yesterdayWibMs = wibMs - (24 * 3600000);
    const yesterdayWib = new Date(yesterdayWibMs);
    wibYear = yesterdayWib.getUTCFullYear();
    wibMonth = yesterdayWib.getUTCMonth();
    wibDate = yesterdayWib.getUTCDate();
  }
  
  const month = String(wibMonth + 1).padStart(2, '0');
  const day = String(wibDate).padStart(2, '0');
  const wibDateString = `${wibYear}-${month}-${day}`;
  
  return parseLocalDate(wibDateString);
}

/**
 * Get time remaining until next check-in reset (7 AM WIB)
 */
export function getTimeUntilReset(): { hours: number; minutes: number; seconds: number } {
  const nowUtcMs = Date.now();
  const wibMs = nowUtcMs + (7 * 3600000);
  const wibTime = new Date(wibMs);
  
  const wibHour = wibTime.getUTCHours();
  const wibYear = wibTime.getUTCFullYear();
  const wibMonth = wibTime.getUTCMonth();
  const wibDate = wibTime.getUTCDate();
  
  let nextResetWibMs: number;
  if (wibHour >= 7) {
    nextResetWibMs = Date.UTC(wibYear, wibMonth, wibDate + 1, 7, 0, 0);
  } else {
    nextResetWibMs = Date.UTC(wibYear, wibMonth, wibDate, 7, 0, 0);
  }
  
  const nextResetUtcMs = nextResetWibMs - (7 * 3600000);
  const msUntilReset = nextResetUtcMs - nowUtcMs;
  
  const hours = Math.floor(msUntilReset / 3600000);
  const minutes = Math.floor((msUntilReset % 3600000) / 60000);
  const seconds = Math.floor((msUntilReset % 60000) / 1000);
  
  return { hours, minutes, seconds };
}
