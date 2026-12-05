import { describe, expect, it } from "vitest";
import {
  assertValidCurrency,
  assertValidOpeningHours,
  assertValidTimeZone,
} from "./business-settings.validation";

describe("business setting validation", () => {
  it("accepts valid IANA zones and weekly schedules", () => {
    expect(() => assertValidTimeZone("Asia/Kolkata")).not.toThrow();
    expect(() =>
      assertValidOpeningHours({
        monday: [{ open: "08:00", close: "17:00" }],
        sunday: [],
      }),
    ).not.toThrow();
  });

  it("rejects malformed, overlapping, and unknown-day schedules", () => {
    expect(() => assertValidCurrency("INR")).not.toThrow();
    expect(() => assertValidCurrency("ZZZ")).toThrow();
    expect(() => assertValidTimeZone("Not/A_Timezone")).toThrow();
    expect(() =>
      assertValidOpeningHours({
        monday: [
          { open: "08:00", close: "12:00" },
          { open: "11:00", close: "17:00" },
        ],
      }),
    ).toThrow();
    expect(() => assertValidOpeningHours({ holiday: [] })).toThrow();
  });
});
