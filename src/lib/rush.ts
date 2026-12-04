// The shop calendar: when same-day (rush) printing can be promised, and when
// a standard order will be ready.
//
// Rush means the sheet is printed the same day, so it is only offered when
// the shop can still do it: weekdays, before noon. The cutoff is judged in
// the SHOP's timezone, never the customer's — someone ordering from New York
// at 2pm is still inside an 11am Los Angeles window, and someone in Tokyo
// would otherwise be told a cutoff that has nothing to do with the press.

export const SHOP_TIME_ZONE = "America/Los_Angeles";

/** Orders must be in before this hour, shop time, to print the same day. */
export const RUSH_CUTOFF_HOUR = 12; // noon

/**
 * Standard turnaround, in working days. Business days rather than calendar
 * days because the shop is closed Saturday and Sunday — three calendar days
 * from a Friday would land on a Monday the press never worked.
 */
export const STANDARD_TURNAROUND_DAYS = 3;

/**
 * An order placed after the shop closes isn't picked up until the next
 * working day, so turnaround is counted from then.
 *
 * 18:00 is the shop's own published closing time (Mon-Fri 9am-6pm), not a
 * number I chose. Quoting from the next working day errs late rather than
 * early: a date beaten is fine, a date missed is a complaint.
 */
export const ORDER_CUTOFF_HOUR = 18;

export type RushState = "open" | "weekend" | "after_cutoff";

export type RushWindow = {
  readonly state: RushState;
  readonly open: boolean;
  /** Weekday rush next becomes available, e.g. "Monday"; null when open. */
  readonly nextOpenDay: string | null;
  /** True when that next opening is the very next day. */
  readonly nextIsTomorrow: boolean;
};

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/** Day of week (0=Sunday) and hour, read in the shop's timezone. */
function shopClock(
  now: Date,
  timeZone: string,
): { day: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");

  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    weekday,
  );
  return { day: day < 0 ? 1 : day, hour: Number.isFinite(hour) ? hour : 0 };
}

/** The next day rush can be taken, skipping Saturday and Sunday. */
function nextWeekday(day: number): number {
  let next = (day + 1) % 7;
  while (next === 0 || next === 6) next = (next + 1) % 7;
  return next;
}

export function rushWindowAt(
  now: Date = new Date(),
  timeZone: string = SHOP_TIME_ZONE,
): RushWindow {
  const { day, hour } = shopClock(now, timeZone);
  const isWeekend = day === 0 || day === 6;

  if (!isWeekend && hour < RUSH_CUTOFF_HOUR) {
    return {
      state: "open",
      open: true,
      nextOpenDay: null,
      nextIsTomorrow: false,
    };
  }

  const next = nextWeekday(day);
  return {
    state: isWeekend ? "weekend" : "after_cutoff",
    open: false,
    nextOpenDay: WEEKDAY_NAMES[next] ?? "Monday",
    // Only "tomorrow" if the next open day really is the following calendar
    // day — Friday afternoon rolls to Monday, which is not tomorrow.
    nextIsTomorrow: next === (day + 1) % 7,
  };
}

/** The string shown to the customer, and sent back on a refused checkout. */
export function describeRushWindow(window: RushWindow): string {
  if (window.open) return "Same day — in the shop before noon today.";
  const when = window.nextIsTomorrow
    ? "tomorrow morning"
    : `${window.nextOpenDay} morning`;
  if (window.state === "weekend") {
    return `Same-day printing runs weekdays only. It opens again ${when}.`;
  }
  return `Same-day orders have to be in before 12 noon. It opens again ${when}.`;
}

/**
 * Whether a catalog option promises printing the same day, and so can only be
 * sold inside the window above.
 *
 * Two products spell it differently: DTF gang sheets use "<size>_rush" (e.g.
 * "6yd_rush") because size and turnaround share one option, and DTG uses a
 * plain "same_day". Both are the same promise on the same press.
 */
export function isSameDayOption(option: string | undefined): boolean {
  if (typeof option !== "string") return false;
  return option === "same_day" || option.endsWith("_rush");
}


// --- Standard turnaround ---------------------------------------------------

function isWeekendDay(day: number): boolean {
  return day === 0 || day === 6;
}

/** Today's calendar date as the shop sees it. */
function shopDate(now: Date, timeZone: string): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "1");
  return { y: get("year"), m: get("month"), d: get("day") };
}

/** Stable key for "which day is it in the shop", for memoising on the clock. */
export function shopDayKey(
  now: Date = new Date(),
  timeZone: string = SHOP_TIME_ZONE,
): string {
  const { y, m, d } = shopDate(now, timeZone);
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * The date a standard order placed now would be ready, skipping weekends.
 *
 * Calendar maths is done on a UTC date built from the shop's own Y/M/D, so
 * adding days can't be knocked sideways by the viewer's timezone or by a
 * daylight-saving change partway through the turnaround.
 */
export function readyDate(
  now: Date = new Date(),
  businessDays: number = STANDARD_TURNAROUND_DAYS,
  timeZone: string = SHOP_TIME_ZONE,
  cutoffHour: number = ORDER_CUTOFF_HOUR,
): Date {
  const { y, m, d } = shopDate(now, timeZone);
  const { hour } = shopClock(now, timeZone);
  const DAY = 24 * 60 * 60 * 1000;

  let cursor = Date.UTC(y, m - 1, d);

  // Which day the job is actually picked up: today if the shop is open and
  // still taking work, otherwise the next working day.
  const openToday =
    !isWeekendDay(new Date(cursor).getUTCDay()) && hour < cutoffHour;
  if (!openToday) {
    do {
      cursor += DAY;
    } while (isWeekendDay(new Date(cursor).getUTCDay()));
  }

  let added = 0;
  while (added < businessDays) {
    cursor += DAY;
    if (!isWeekendDay(new Date(cursor).getUTCDay())) added++;
  }
  return new Date(cursor);
}

/** "Tuesday 8 December", for showing next to the standard option. */
export function describeReadyDate(
  now: Date = new Date(),
  businessDays: number = STANDARD_TURNAROUND_DAYS,
  timeZone: string = SHOP_TIME_ZONE,
  cutoffHour: number = ORDER_CUTOFF_HOUR,
): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(readyDate(now, businessDays, timeZone, cutoffHour));
}

/** Working days for DTG's next-day turnaround. */
export const NEXT_DAY_TURNAROUND_DAYS = 1;
