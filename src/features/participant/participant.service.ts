import { participantRepository } from './participant.repository.js';
import { eventRepository } from '../event/event.repository.js';
import { webhookService } from '../webhook/webhook.service.js';
import { generateId, generateEditToken } from '../../infrastructure/crypto/index.js';
import { logger } from '../../infrastructure/logger/index.js';
import { AppError } from '../../shared/errors/index.js';
import { generateTimeSlots, parseDatesFromDb } from '../../shared/utils/index.js';
import type {
  CreateParticipantInput,
  UpdateParticipantInput,
  Availabilities,
} from './participant.validators.js';
import type { NewAvailability } from './participant.schema.js';
import type { Event } from '../event/event.schema.js';

// Simple email validation for defense-in-depth before webhook
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function sanitizeEmailForWebhook(email: string | null | undefined): string | null {
  if (!email) return null;
  return EMAIL_REGEX.test(email) ? email : null;
}

export interface ParticipantDetail {
  id: string;
  name: string;
  email: string | null;
  availabilities: Availabilities;
  createdAt: string;
  updatedAt: string;
  // Présent uniquement sur les flux propriétaire (create / update par token) :
  // jamais exposé dans les listes ou lectures publiques.
  editToken?: string;
}

export class ParticipantService {
  /**
   * Create a new participant for an event (public)
   */
  async create(
    shareToken: string,
    input: CreateParticipantInput
  ): Promise<ParticipantDetail> {
    // Find event by share token
    const event = await eventRepository.findByShareToken(shareToken);

    if (!event) {
      throw AppError.notFound('Event not found');
    }

    this.assertSlotsBelongToEvent(event, input.availabilities);

    // Check if participant with same name already exists
    const existing = await participantRepository.findByEventAndName(event.id, input.name);
    if (existing) {
      throw AppError.badRequest('Un participant avec ce nom existe déjà');
    }

    // Create participant
    const id = generateId();
    const editToken = generateEditToken();
    const participant = await participantRepository.create({
      id,
      eventId: event.id,
      name: input.name,
      email: input.email && input.email !== '' ? input.email : null,
      editToken,
    });

    // Create availabilities
    const availabilityRecords = this.flattenAvailabilities(id, input.availabilities);
    await participantRepository.createAvailabilities(availabilityRecords);

    logger.info(
      { participantId: id, eventId: event.id, name: input.name },
      'Participant created'
    );

    // Get participant count for webhook
    const participantCount = await participantRepository.countByEvent(event.id);

    // Trigger webhook (async, non-blocking)
    void webhookService.send(event.id, 'participant.created', {
      eventId: event.id,
      eventTitle: event.title,
      shareToken: event.shareToken,
      participant: {
        id,
        name: input.name,
        email: sanitizeEmailForWebhook(participant.email),
        availabilities: input.availabilities,
      },
      totalParticipants: participantCount,
    });

    return {
      id,
      name: participant.name,
      email: participant.email,
      availabilities: input.availabilities,
      editToken,
      createdAt: participant.createdAt instanceof Date
        ? participant.createdAt.toISOString()
        : new Date(participant.createdAt).toISOString(),
      updatedAt: participant.updatedAt instanceof Date
        ? participant.updatedAt.toISOString()
        : new Date(participant.updatedAt).toISOString(),
    };
  }

  /**
   * Update an existing participant (public).
   * L'autorisation repose sur le secret editToken : seul son porteur peut
   * modifier la réponse. Le partage du lien d'événement ne suffit pas.
   */
  async update(
    shareToken: string,
    editToken: string,
    input: UpdateParticipantInput
  ): Promise<ParticipantDetail> {
    // Find event by share token
    const event = await eventRepository.findByShareToken(shareToken);

    if (!event) {
      throw AppError.notFound('Event not found');
    }

    // Autorisation : participant résolu par son token secret, pas par un id
    // devinable ou listable.
    const participant = editToken
      ? await participantRepository.findByEventAndEditToken(event.id, editToken)
      : undefined;

    if (participant?.eventId !== event.id) {
      throw AppError.notFound('Participant not found');
    }

    const participantId = participant.id;

    if (input.availabilities) {
      this.assertSlotsBelongToEvent(event, input.availabilities);
    }

    // Check for name conflict if updating name
    if (input.name && input.name !== participant.name) {
      const existing = await participantRepository.findByEventAndName(event.id, input.name);
      if (existing) {
        throw AppError.badRequest('Un participant avec ce nom existe déjà');
      }
    }

    // Update participant
    const updated = await participantRepository.update(participantId, {
      name: input.name ?? participant.name,
      email: input.email !== undefined
        ? (input.email === '' ? null : input.email)
        : participant.email,
    });

    if (!updated) {
      throw AppError.internal('Failed to update participant');
    }

    // Update availabilities if provided
    let availabilities: Availabilities;
    if (input.availabilities) {
      const availabilityRecords = this.flattenAvailabilities(participantId, input.availabilities);
      participantRepository.replaceAvailabilities(participantId, availabilityRecords);
      availabilities = input.availabilities;
    } else {
      // Fetch existing availabilities
      const existingAvailabilities = await participantRepository.findAvailabilitiesByParticipant(participantId);
      availabilities = this.groupAvailabilities(existingAvailabilities);
    }

    logger.info(
      { participantId, eventId: event.id },
      'Participant updated'
    );

    // Get participant count for webhook
    const participantCount = await participantRepository.countByEvent(event.id);

    // Trigger webhook (async, non-blocking)
    void webhookService.send(event.id, 'participant.updated', {
      eventId: event.id,
      eventTitle: event.title,
      shareToken: event.shareToken,
      participant: {
        id: participantId,
        name: updated.name,
        email: sanitizeEmailForWebhook(updated.email),
        availabilities,
      },
      totalParticipants: participantCount,
    });

    return {
      id: participantId,
      name: updated.name,
      email: updated.email,
      availabilities,
      editToken: participant.editToken ?? undefined,
      createdAt: updated.createdAt instanceof Date
        ? updated.createdAt.toISOString()
        : new Date(updated.createdAt).toISOString(),
      updatedAt: updated.updatedAt instanceof Date
        ? updated.updatedAt.toISOString()
        : new Date(updated.updatedAt).toISOString(),
    };
  }

  /**
   * Lecture propriétaire : le participant derrière son token secret, pour
   * pré-remplir le formulaire de ré-édition.
   */
  async getByEditToken(shareToken: string, editToken: string): Promise<ParticipantDetail> {
    const event = await eventRepository.findByShareToken(shareToken);
    if (!event) {
      throw AppError.notFound('Event not found');
    }

    const participant = editToken
      ? await participantRepository.findByEventAndEditToken(event.id, editToken)
      : undefined;
    if (participant?.eventId !== event.id) {
      throw AppError.notFound('Participant not found');
    }

    const avail = await participantRepository.findAvailabilitiesByParticipant(participant.id);

    return {
      id: participant.id,
      name: participant.name,
      email: participant.email,
      availabilities: this.groupAvailabilities(avail),
      editToken: participant.editToken ?? undefined,
      createdAt: participant.createdAt instanceof Date
        ? participant.createdAt.toISOString()
        : new Date(participant.createdAt).toISOString(),
      updatedAt: participant.updatedAt instanceof Date
        ? participant.updatedAt.toISOString()
        : new Date(participant.updatedAt).toISOString(),
    };
  }

  /**
   * Replace a participant's availabilities from the admin panel.
   * Ownership is checked against the event's creator (not the share token).
   */
  async updateAvailabilitiesByAdmin(
    eventId: string,
    participantId: string,
    userId: string,
    availabilities: Availabilities
  ): Promise<ParticipantDetail> {
    const event = await eventRepository.findById(eventId);
    if (event?.createdBy !== userId) {
      throw AppError.notFound('Event not found');
    }

    const participant = await participantRepository.findById(participantId);
    if (participant?.eventId !== eventId) {
      throw AppError.notFound('Participant not found');
    }

    this.assertSlotsBelongToEvent(event, availabilities);

    const records = this.flattenAvailabilities(participantId, availabilities);
    participantRepository.replaceAvailabilities(participantId, records);

    logger.info({ participantId, eventId, userId }, 'Participant availabilities updated by admin');

    const participantCount = await participantRepository.countByEvent(eventId);
    void webhookService.send(eventId, 'participant.updated', {
      eventId,
      eventTitle: event.title,
      shareToken: event.shareToken,
      participant: {
        id: participantId,
        name: participant.name,
        email: sanitizeEmailForWebhook(participant.email),
        availabilities,
      },
      totalParticipants: participantCount,
    });

    return {
      id: participantId,
      name: participant.name,
      email: participant.email,
      availabilities,
      createdAt: participant.createdAt instanceof Date
        ? participant.createdAt.toISOString()
        : new Date(participant.createdAt).toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  /**
   * Delete a participant (admin only via API)
   */
  async delete(eventId: string, participantId: string, userId: string): Promise<void> {
    // Verify event ownership
    const event = await eventRepository.findById(eventId);

    if (event?.createdBy !== userId) {
      throw AppError.notFound('Event not found');
    }

    // Find participant
    const participant = await participantRepository.findByIdWithAvailabilities(participantId);

    if (participant?.eventId !== eventId) {
      throw AppError.notFound('Participant not found');
    }

    // Get availabilities before deletion for webhook
    const availabilities = this.groupAvailabilities(participant.availabilities);

    // Delete participant (cascade will delete availabilities)
    await participantRepository.delete(participantId);

    logger.info(
      { participantId, eventId },
      'Participant deleted'
    );

    // Get updated participant count for webhook
    const participantCount = await participantRepository.countByEvent(eventId);

    // Trigger webhook (async, non-blocking)
    void webhookService.send(eventId, 'participant.deleted', {
      eventId,
      eventTitle: event.title,
      shareToken: event.shareToken,
      participant: {
        id: participantId,
        name: participant.name,
        email: participant.email,
        availabilities,
      },
      totalParticipants: participantCount,
    });
  }

  /**
   * Get a participant of the event behind this share token (public).
   * A valid token must not give access to participants of other events.
   */
  async getByShareToken(shareToken: string, participantId: string): Promise<ParticipantDetail> {
    const event = await eventRepository.findByShareToken(shareToken);
    if (!event) {
      throw AppError.notFound('Event not found');
    }

    const participant = await participantRepository.findByIdWithAvailabilities(participantId);
    if (participant?.eventId !== event.id) {
      throw AppError.notFound('Participant not found');
    }

    return {
      id: participant.id,
      name: participant.name,
      email: participant.email,
      availabilities: this.groupAvailabilities(participant.availabilities),
      createdAt: participant.createdAt instanceof Date
        ? participant.createdAt.toISOString()
        : new Date(participant.createdAt).toISOString(),
      updatedAt: participant.updatedAt instanceof Date
        ? participant.updatedAt.toISOString()
        : new Date(participant.updatedAt).toISOString(),
    };
  }

  /**
   * Get all participants for an event (public)
   */
  async getByEventToken(shareToken: string): Promise<ParticipantDetail[]> {
    const event = await eventRepository.findByShareToken(shareToken);

    if (!event) {
      throw AppError.notFound('Event not found');
    }

    const participants = await participantRepository.findByEventWithAvailabilities(event.id);

    return participants.map((p) => ({
      id: p.id,
      name: p.name,
      email: null, // Don't expose email publicly
      availabilities: this.groupAvailabilities(p.availabilities),
      createdAt: p.createdAt instanceof Date
        ? p.createdAt.toISOString()
        : new Date(p.createdAt).toISOString(),
      updatedAt: p.updatedAt instanceof Date
        ? p.updatedAt.toISOString()
        : new Date(p.updatedAt).toISOString(),
    }));
  }

  /**
   * Convert availabilities record to flat array for database
   */
  /**
   * Seuls les créneaux proposés par l'événement sont acceptés : le formulaire
   * de vote ne contraint pas le format, et ces valeurs finissent dans les vues.
   */
  private assertSlotsBelongToEvent(
    event: Pick<Event, 'dates' | 'timeStart' | 'timeEnd'>,
    availabilities: Availabilities
  ): void {
    const eventDates = new Set(parseDatesFromDb(event.dates));
    const eventSlots = new Set(generateTimeSlots(event.timeStart, event.timeEnd));

    for (const [date, slots] of Object.entries(availabilities)) {
      const outsideEvent = !eventDates.has(date) || slots.some((slot) => !eventSlots.has(slot));
      if (outsideEvent) {
        throw AppError.badRequest("Créneau en dehors des dates ou horaires de l'événement");
      }
    }
  }

  private flattenAvailabilities(
    participantId: string,
    availabilities: Availabilities
  ): NewAvailability[] {
    const records: NewAvailability[] = [];

    for (const [date, timeSlots] of Object.entries(availabilities)) {
      for (const timeSlot of timeSlots) {
        records.push({
          id: generateId(),
          participantId,
          date,
          timeSlot,
        });
      }
    }

    return records;
  }

  /**
   * Convert flat availability array to grouped record
   */
  private groupAvailabilities(
    availabilities: { date: string; timeSlot: string }[]
  ): Availabilities {
    const result: Availabilities = {};

    for (const a of availabilities) {
      const existing = result[a.date];
      if (existing) {
        existing.push(a.timeSlot);
      } else {
        result[a.date] = [a.timeSlot];
      }
    }

    return result;
  }
}

export const participantService = new ParticipantService();
