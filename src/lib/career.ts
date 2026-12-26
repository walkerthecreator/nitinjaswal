import { workExperiences } from "@/data/portfolio";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;

// Months are counted from year 0, so they can be compared and stepped through.
const parseMonth = (text: string) => {
  const [month, year] = text.trim().split(" ");
  return Number(year) * 12 + MONTHS.indexOf(month);
};
export const monthOf = (time: number) => {
  const date = new Date(time);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};
export const monthName = (month: number) => `${MONTHS[month % 12]} ${Math.floor(month / 12)}`;

export const jobs = workExperiences.map((work) => {
  const [start, end] = work.date.split(" - ");
  return { ...work, start: parseMonth(start), end: /present/i.test(end) ? Infinity : parseMonth(end) };
});
export const activeIn = (job: (typeof jobs)[number], month: number) => job.start <= month && month <= job.end;

export const FIRST = Math.min(...jobs.map((job) => job.start));
const STARTED = Date.UTC(Math.floor(FIRST / 12), FIRST % 12);
export const yearsShipping = (now: number) => (now - STARTED) / YEAR_MS;
