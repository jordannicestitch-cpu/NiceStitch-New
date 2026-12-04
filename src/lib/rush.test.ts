import { describe, expect, it } from "vitest";
import {
  RUSH_CUTOFF_HOUR,
  SHOP_TIME_ZONE,
  STANDARD_TURNAROUND_DAYS,
  describeReadyDate,
  describeRushWindow,
  isSameDayOption,
  readyDate,
  rushWindowAt,
  shopDayKey,
} from "./rush";

// Reference dates, all in UTC. Los Angeles is UTC-8 in winter, UTC-7 in
// summer, so these double as daylight-saving tests.
const MON_11AM_PST = new Date("2026-12-07T19:00:00Z");
const MON_NOON_PST = new Date("2026-12-07T20:00:00Z");
const MON_1159_PST = new Date("2026-12-07T19:59:00Z");
const FRI_2PM_PST = new Date("2026-12-11T22:00:00Z");
const SAT_10AM_PST = new Date("2026-12-05T18:00:00Z");
const SUN_10AM_PST = new Date("2026-12-06T18:00:00Z");
const THU_3PM_PST = new Date("2026-12-03T23:00:00Z");
const THU_5PM_PST = new Date("2026-12-04T01:00:00Z");
const THU_6PM_PST = new Date("2026-12-04T02:00:00Z");
const THU_8PM_PST = new Date("2026-12-04T04:00:00Z");
const FRI_9PM_PST = new Date("2026-12-12T05:00:00Z");
const MON_11AM_PDT = new Date("2026-07-06T18:00:00Z");
const MON_NOON_PDT = new Date("2026-07-06T19:00:00Z");

describe("when rush can be promised", () => {
  it("is open on a weekday morning", () => {
    expect(rushWindowAt(MON_11AM_PST, SHOP_TIME_ZONE).open).toBe(true);
  });

  it("is still open one minute before the cutoff", () => {
    expect(rushWindowAt(MON_1159_PST, SHOP_TIME_ZONE).open).toBe(true);
  });

  it("closes exactly at noon, not after it", () => {
    expect(rushWindowAt(MON_NOON_PST, SHOP_TIME_ZONE).state).toBe(
      "after_cutoff",
    );
  });

  it("is closed all day Saturday", () => {
    expect(rushWindowAt(SAT_10AM_PST, SHOP_TIME_ZONE).state).toBe("weekend");
  });

  it("is closed all day Sunday", () => {
    expect(rushWindowAt(SUN_10AM_PST, SHOP_TIME_ZONE).state).toBe("weekend");
  });

  it("judges the cutoff in shop time, not the viewer's", () => {
    // 19:00 UTC is 11am in Los Angeles but 8pm in London. The shop's clock
    // is the one that decides.
    expect(rushWindowAt(MON_11AM_PST, SHOP_TIME_ZONE).open).toBe(true);
    expect(rushWindowAt(MON_11AM_PST, "Europe/London").open).toBe(false);
  });

  it("follows daylight saving", () => {
    // Same wall-clock times in July, when Los Angeles is UTC-7.
    expect(rushWindowAt(MON_11AM_PDT, SHOP_TIME_ZONE).open).toBe(true);
    expect(rushWindowAt(MON_NOON_PDT, SHOP_TIME_ZONE).open).toBe(false);
  });

  it("uses noon as the cutoff", () => {
    expect(RUSH_CUTOFF_HOUR).toBe(12);
  });
});

describe("when rush opens again", () => {
  it("rolls to tomorrow after a Monday cutoff", () => {
    const w = rushWindowAt(MON_NOON_PST, SHOP_TIME_ZONE);
    expect(w.nextOpenDay).toBe("Tuesday");
    expect(w.nextIsTomorrow).toBe(true);
  });

  it("skips the weekend from Friday afternoon", () => {
    const w = rushWindowAt(FRI_2PM_PST, SHOP_TIME_ZONE);
    expect(w.nextOpenDay).toBe("Monday");
    expect(w.nextIsTomorrow).toBe(false);
  });

  it("points Saturday and Sunday at Monday", () => {
    expect(rushWindowAt(SAT_10AM_PST, SHOP_TIME_ZONE).nextOpenDay).toBe(
      "Monday",
    );
    expect(rushWindowAt(SUN_10AM_PST, SHOP_TIME_ZONE).nextOpenDay).toBe(
      "Monday",
    );
  });

  it("never offers a weekend as the next opening", () => {
    for (const d of [
      MON_NOON_PST,
      FRI_2PM_PST,
      SAT_10AM_PST,
      SUN_10AM_PST,
    ]) {
      const day = rushWindowAt(d, SHOP_TIME_ZONE).nextOpenDay;
      expect(day).not.toBe("Saturday");
      expect(day).not.toBe("Sunday");
    }
  });
});

describe("what the customer is told", () => {
  it("says same day when open", () => {
    expect(describeRushWindow(rushWindowAt(MON_11AM_PST, SHOP_TIME_ZONE))).toContain(
      "Same day",
    );
  });

  it("explains the weekend, naming Monday", () => {
    const text = describeRushWindow(rushWindowAt(SAT_10AM_PST, SHOP_TIME_ZONE));
    expect(text).toContain("weekdays only");
    expect(text).toContain("It opens again Monday morning");
  });

  it("explains the noon cutoff, naming tomorrow", () => {
    const text = describeRushWindow(rushWindowAt(MON_NOON_PST, SHOP_TIME_ZONE));
    expect(text).toContain("before 12 noon");
    expect(text).toContain("It opens again tomorrow morning");
  });
});

describe("spotting a same-day order", () => {
  it("recognises the DTF rush option ids", () => {
    expect(isSameDayOption("6yd_rush")).toBe(true);
    expect(isSameDayOption("10yd_rush")).toBe(true);
  });

  it("recognises DTG same day", () => {
    expect(isSameDayOption("same_day")).toBe(true);
  });

  it("leaves the slower turnarounds alone", () => {
    expect(isSameDayOption("6yd_standard")).toBe(false);
    expect(isSameDayOption("next_day")).toBe(false);
    expect(isSameDayOption(undefined)).toBe(false);
    expect(isSameDayOption("")).toBe(false);
  });
});

describe("standard turnaround", () => {
  it("is three working days", () => {
    expect(STANDARD_TURNAROUND_DAYS).toBe(3);
  });

  it("lands on Tuesday for a Thursday order", () => {
    // Fri, Mon, Tue — the weekend is not worked.
    expect(describeReadyDate(THU_3PM_PST, 3, SHOP_TIME_ZONE)).toBe(
      "Tuesday 8 December",
    );
  });

  it("lands on Wednesday for a Friday order", () => {
    expect(describeReadyDate(FRI_2PM_PST, 3, SHOP_TIME_ZONE)).toBe(
      "Wednesday 16 December",
    );
  });

  it("never lands on a weekend, whatever day it starts", () => {
    for (let i = 0; i < 14; i++) {
      const start = new Date(MON_11AM_PST.getTime() + i * 86_400_000);
      const day = readyDate(start, 3, SHOP_TIME_ZONE).getUTCDay();
      expect(day).not.toBe(0);
      expect(day).not.toBe(6);
    }
  });

  it("counts the shop's day, not the viewer's", () => {
    // 2026-12-07T19:00Z is still Monday in Los Angeles but Monday evening in
    // London — same shop day, so the same ready date.
    expect(describeReadyDate(MON_11AM_PST, 3, SHOP_TIME_ZONE)).toBe(
      "Thursday 10 December",
    );
  });

  it("rolls the shop day over only when the shop's midnight passes", () => {
    // 07:00 UTC on the 5th is still the 4th in Los Angeles.
    expect(shopDayKey(new Date("2026-12-05T07:00:00Z"), SHOP_TIME_ZONE)).toBe(
      "2026-12-04",
    );
    expect(shopDayKey(new Date("2026-12-05T09:00:00Z"), SHOP_TIME_ZONE)).toBe(
      "2026-12-05",
    );
  });
});

describe("orders placed outside shop hours", () => {
  it("is ready the same day as one placed during the afternoon", () => {
    // An overnight order is picked up the next morning and still turned
    // round that day, so Thursday 8pm matches Thursday 5pm.
    expect(describeReadyDate(THU_8PM_PST, 1, SHOP_TIME_ZONE)).toBe(
      "Friday 4 December",
    );
    expect(describeReadyDate(THU_5PM_PST, 1, SHOP_TIME_ZONE)).toBe(
      "Friday 4 December",
    );
  });

  it("does not shift at any hour of a weekday evening", () => {
    for (const at of [THU_3PM_PST, THU_5PM_PST, THU_6PM_PST, THU_8PM_PST]) {
      expect(describeReadyDate(at, 1, SHOP_TIME_ZONE)).toBe("Friday 4 December");
    }
  });

  it("still rolls a Friday order to Monday, afternoon or evening", () => {
    expect(describeReadyDate(FRI_2PM_PST, 1, SHOP_TIME_ZONE)).toBe(
      "Monday 14 December",
    );
    expect(describeReadyDate(FRI_9PM_PST, 1, SHOP_TIME_ZONE)).toBe(
      "Monday 14 December",
    );
  });

  it("gives a weekend order the next working day", () => {
    expect(describeReadyDate(SAT_10AM_PST, 1, SHOP_TIME_ZONE)).toBe(
      "Monday 7 December",
    );
    expect(describeReadyDate(SUN_10AM_PST, 1, SHOP_TIME_ZONE)).toBe(
      "Monday 7 December",
    );
  });

  it("never quotes a date earlier than an order placed sooner", () => {
    // Walking forward through a week, the quoted date must never move
    // backwards — a later order cannot be ready earlier.
    let previous = 0;
    for (let h = 0; h < 24 * 7; h++) {
      const at = new Date(MON_11AM_PST.getTime() + h * 3_600_000);
      const quoted = readyDate(at, 1, SHOP_TIME_ZONE).getTime();
      expect(quoted).toBeGreaterThanOrEqual(previous);
      previous = quoted;
    }
  });
});
