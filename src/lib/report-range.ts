const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function validReportDate(value: string | null | undefined) {
  if (!value) return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function deliveryReportRange(startValue: string | null, endValue: string | null, fallback: string) {
  const startDate = validReportDate(startValue) ? startValue! : fallback;
  const candidateEnd = validReportDate(endValue) ? endValue! : startDate;
  const endDate = candidateEnd < startDate ? startDate : candidateEnd;
  const start = new Date(`${startDate}T00:00:00+02:00`);
  const endExclusive = new Date(`${endDate}T00:00:00+02:00`);
  endExclusive.setDate(endExclusive.getDate() + 1);
  return { startDate, endDate, start, endExclusive };
}
