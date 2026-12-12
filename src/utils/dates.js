import { formatTime } from "./formatTime";

// Matches BOOKING_WINDOW_DAYS on the server, which has the final say.
export const BOOKING_WINDOW_DAYS = 60;

const pad = (number) => String(number).padStart(2, "0");

// The local calendar date as YYYY-MM-DD. (toISOString() would give the UTC date,
// which in India is still "yesterday" until 05:30.)
export const toISODate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayISO = () => toISODate(new Date());

export const addDaysISO = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toISODate(date);
};

export const lastBookableDateISO = () => addDaysISO(BOOKING_WINDOW_DAYS);

// YYYY-MM-DD strings compare correctly as plain strings.
export const isBookableDate = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  value >= todayISO() &&
  value <= lastBookableDateISO();

// The ?date= value from the URL if it can be booked, otherwise today.
export const travelDateFrom = (searchParams) => {
  const value = searchParams.get("date");
  return isBookableDate(value) ? value : todayISO();
};

const currentTimeHHMM = () => {
  const now = new Date();
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

// True once the bus has left on that date: any earlier day, or today after its start time.
export const hasDeparted = (bus, travelDate) => {
  if (!travelDate) return false;
  const today = todayISO();
  if (travelDate !== today) return travelDate < today;
  const startTime = formatTime(bus?.start_time);
  return Boolean(startTime) && startTime <= currentTimeHHMM();
};

// "2026-12-15" -> "Tue, 15 Dec 2026". Built from its parts so it stays a local
// date: new Date("2026-12-15") would be UTC midnight.
export const formatTravelDate = (value) => {
  if (!value) return "Date not available";
  const [year, month, day] = String(value).split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};
