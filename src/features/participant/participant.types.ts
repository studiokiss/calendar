export interface ParticipantDTO {
  id: string;
  eventId: string;
  name: string;
  email: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AvailabilityDTO {
  id: string;
  participantId: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // HH:MM
  createdAt: Date;
}

export interface CreateParticipantDTO {
  name: string;
  email?: string;
  availabilities: Record<string, string[]>; // { "2026-01-15": ["09:00", "09:30"] }
}

export interface UpdateParticipantDTO {
  name?: string;
  email?: string;
  availabilities?: Record<string, string[]>;
}

export interface ParticipantWithAvailabilities extends ParticipantDTO {
  availabilities: AvailabilityDTO[];
}
