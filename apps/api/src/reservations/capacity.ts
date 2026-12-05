export interface ExistingReservationSlot {
  partySize: number;
  slotStart: Date;
  slotEnd: Date;
}

interface CapacityEvent {
  at: number;
  change: number;
}

export function wouldExceedReservationCapacity(
  capacity: number,
  partySize: number,
  slotStart: Date,
  slotEnd: Date,
  existing: ExistingReservationSlot[],
): boolean {
  const events: CapacityEvent[] = [
    { at: slotStart.getTime(), change: partySize },
    { at: slotEnd.getTime(), change: -partySize },
  ];

  for (const reservation of existing) {
    if (
      reservation.slotStart >= slotEnd ||
      reservation.slotEnd <= slotStart
    ) {
      continue;
    }
    events.push(
      { at: reservation.slotStart.getTime(), change: reservation.partySize },
      { at: reservation.slotEnd.getTime(), change: -reservation.partySize },
    );
  }

  events.sort((left, right) => left.at - right.at || left.change - right.change);
  let occupied = 0;
  for (const event of events) {
    occupied += event.change;
    if (occupied > capacity) return true;
  }
  return false;
}
