// When same-day (rush) printing can actually be promised.
//
// Rush means the sheet is printed the same day, so it is only offered when
// the shop can still do it: weekdays, before noon. The cutoff is judged in
// the SHOP's timezone, never the customer's — someone ordering from New York
// at 2pm is still inside an 11am Los Angeles window, and someone in Tokyo
// would otherwise be told a cutoff that has nothing to do with the press.

export const SHOP_TIME_ZONE = "America/Los_Angeles";

/** Orders must be in before this hour, shop time, to print the same day. */
export const RUSH_CUTOFF_HOUR = 12; // noon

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
    return `Same-day printing runs weekdays only. Rush opens again ${when}.`;
  }
  return `Same-day orders have to be in before 12 noon. Rush opens again ${when}.`;
}

/** Catalog option ids are "<size>_<turnaround>", e.g. "6yd_rush". */
export function isRushOption(option: string | undefined): boolean {
  return typeof option === "string" && option.endsWith("_rush");
}
