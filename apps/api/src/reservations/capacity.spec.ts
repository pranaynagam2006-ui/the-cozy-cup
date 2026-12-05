import { describe, expect, it } from "vitest";
import { wouldExceedReservationCapacity } from "./capacity";

const date = (minute: number) => new Date(Date.UTC(2026, 0, 1, 10, minute));

describe("reservation capacity", () => {
  it("allows overlapping bookings while total concurrent seats remain within capacity", () => {
    expect(
      wouldExceedReservationCapacity(8, 3, date(30), date(90), [
        { partySize: 4, slotStart: date(0), slotEnd: date(60) },
      ]),
    ).toBe(false);
  });

  it("rejects a booking when concurrent occupancy would exceed capacity", () => {
    expect(
      wouldExceedReservationCapacity(8, 5, date(30), date(90), [
        { partySize: 4, slotStart: date(0), slotEnd: date(60) },
      ]),
    ).toBe(true);
  });

  it("treats reservations ending at the new start as non-overlapping", () => {
    expect(
      wouldExceedReservationCapacity(2, 2, date(60), date(120), [
        { partySize: 2, slotStart: date(0), slotEnd: date(60) },
      ]),
    ).toBe(false);
  });
});
