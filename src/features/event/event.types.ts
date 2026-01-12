export interface Event {
  id: string;
  title: string;
  description: string | null;
  shareToken: string;
  createdAt: Date;
  expiresAt: Date | null;
}

export interface TimeSlot {
  id: string;
  eventId: string;
  startTime: Date;
  endTime: Date;
}

export interface CreateEventDTO {
  title: string;
  description?: string;
  timeSlots: {
    startTime: string;
    endTime: string;
  }[];
  expiresAt?: string;
}

export interface EventWithSlots extends Event {
  timeSlots: TimeSlot[];
}
