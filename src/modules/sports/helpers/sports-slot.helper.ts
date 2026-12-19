import {
  DEFAULT_SLOT_DURATION_MINUTES,
  FULL_DAY_CLOSURE_DEFAULT_REASON,
  FULL_DAY_CLOSURE_END_THRESHOLD,
  FULL_DAY_CLOSURE_START,
  SLOT_CLOSURE_DEFAULT_REASON,
} from "../constants/sports.constants";
import { SlotAvailabilityResDto } from "../dto/response/slot-availability.res.dto";
import { SlotStatus } from "../entity/enums/slot-status.enum";
import { SportsBooking } from "../entity/sports-booking.model";
import { SportsFacilityClosure } from "../entity/sports-facility-closure.model";
import { SportsFacility } from "../entity/sports-facility.model";
import { getTodayIsoDate } from "./sports-date.helper";
import { formatMinutesAsTime, getCurrentHourMinute, parseTimeToMinutes, toHourMinuteKey } from "./sports-time.helper";

export function isFullDayClosure(closure: SportsFacilityClosure): boolean {
  return (
    toHourMinuteKey(closure.startTime) === FULL_DAY_CLOSURE_START &&
    toHourMinuteKey(closure.endTime) >= FULL_DAY_CLOSURE_END_THRESHOLD
  );
}

function closureCoversSlotStart(closure: SportsFacilityClosure, slotStartKey: string): boolean {
  return slotStartKey >= toHourMinuteKey(closure.startTime) && slotStartKey < toHourMinuteKey(closure.endTime);
}

export function findClosureCoveringSlot(
  closures: SportsFacilityClosure[],
  startTime: string,
): SportsFacilityClosure | undefined {
  const startKey = toHourMinuteKey(startTime);
  return closures.find((closure) => isFullDayClosure(closure) || closureCoversSlotStart(closure, startKey));
}

export function findClosureReasonForSlot(closures: SportsFacilityClosure[], startTime: string): string | null {
  const startKey = toHourMinuteKey(startTime);
  for (const closure of closures) {
    if (isFullDayClosure(closure)) {
      return closure.reason || FULL_DAY_CLOSURE_DEFAULT_REASON;
    }
    if (closureCoversSlotStart(closure, startKey)) {
      return closure.reason || SLOT_CLOSURE_DEFAULT_REASON;
    }
  }
  return null;
}

export function buildSlotAvailability(
  facility: SportsFacility,
  bookings: SportsBooking[],
  closures: SportsFacilityClosure[],
  date: string,
  now: Date,
): SlotAvailabilityResDto[] {
  const bookingByStartKey = new Map<string, SportsBooking>();
  for (const booking of bookings) {
    bookingByStartKey.set(toHourMinuteKey(booking.startTime), booking);
  }

  const isToday = date === getTodayIsoDate(now);
  const currentHourMin = getCurrentHourMinute(now);

  const slots: SlotAvailabilityResDto[] = [];
  let startTotalMinutes = parseTimeToMinutes(facility.openingTime);
  const endTotalMinutes = parseTimeToMinutes(facility.closingTime);
  const duration = facility.slotDurationMinutes || DEFAULT_SLOT_DURATION_MINUTES;

  while (startTotalMinutes + duration <= endTotalMinutes) {
    const startTimeStr = formatMinutesAsTime(startTotalMinutes);
    const endTimeStr = formatMinutesAsTime(startTotalMinutes + duration);
    const timeKey = toHourMinuteKey(startTimeStr);

    let status = SlotStatus.AVAILABLE;
    let bookingMeta: Partial<SlotAvailabilityResDto> = {};

    const blockedReason = findClosureReasonForSlot(closures, startTimeStr);
    const booking = bookingByStartKey.get(timeKey);
    if (blockedReason) {
      status = SlotStatus.BLOCKED;
      bookingMeta = { blockedReason };
    } else if (booking) {
      status = SlotStatus.BOOKED;
      bookingMeta = {
        bookingId: booking.id,
        isOpenGame: Boolean(booking.isOpenGame),
        currentPlayers: booking.currentPlayersCount,
        maxPlayers: booking.maxPlayers,
      };
    } else if (isToday && timeKey < currentHourMin) {
      status = SlotStatus.PAST;
    }

    slots.push({
      startTime: startTimeStr,
      endTime: endTimeStr,
      status,
      ...bookingMeta,
    });

    startTotalMinutes += duration;
  }

  return slots;
}
