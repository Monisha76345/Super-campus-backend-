export type SlotAvailability = {
  startTime: string;
  endTime: string;
  status: "AVAILABLE" | "BOOKED" | "BLOCKED" | "PAST";
  blockedReason?: string;
  bookingId?: string;
  isOpenGame?: boolean;
  currentPlayers?: number;
  maxPlayers?: number;
};
