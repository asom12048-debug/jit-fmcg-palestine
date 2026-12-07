const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function validReportDate(value: string | null | undefined) {
  return Boolean(value && DATE_PATTERN.test(value) && !Number.isNaN(new Date(`${value}T00:00:00+02:00`).getTime()));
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
