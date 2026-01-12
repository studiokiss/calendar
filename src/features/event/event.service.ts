import { eventRepository } from './event.repository.js';
import { participantRepository } from '../participant/participant.repository.js';
import {
  generateId,
  generateShareToken,
  generateWebhookSecret,
} from '../../infrastructure/crypto/index.js';
import { logger } from '../../infrastructure/logger/index.js';
import { AppError } from '../../shared/errors/index.js';
import { parseDatesFromDb } from '../../shared/utils/index.js';
import type { CreateEventApiInput, UpdateEventApiInput, PaginationInput } from './event.validators.js';

export interface EventListItem {
  id: string;
  title: string;
  description: string | null;
  dates: string[];
  timeStart: string;
  timeEnd: string;
  shareUrl: string;
  participantCount: number;
  hasWebhook: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EventDetail {
  id: string;
  title: string;
  description: string | null;
  dates: string[];
  timeStart: string;
  timeEnd: string;
  shareToken: string;
  shareUrl: string;
  webhookUrl: string | null;
  discordWebhookUrl: string | null;
  participants: {
    id: string;
    name: string;
    email: string | null;
    availabilities: Record<string, string[]>;
    createdAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateEventResult {
  id: string;
  shareToken: string;
  shareUrl: string;
  webhookSecret: string | null;
}

export interface DashboardStats {
  totalEvents: number;
  totalParticipants: number;
  recentActivity: {
    eventId: string;
    title: string;
    participantCount: number;
    createdAt: string;
  }[];
}

export class EventService {
  async listEvents(
    userId: string,
    pagination: PaginationInput
  ): Promise<{ data: EventListItem[]; pagination: { page: number; limit: number; total: number } }> {
    const events = await eventRepository.findByUserWithStats(userId);

    // Manual pagination (Drizzle query API doesn't support offset in relational queries well)
    const offset = (pagination.page - 1) * pagination.limit;
    const paginatedEvents = events.slice(offset, offset + pagination.limit);

    const data = paginatedEvents.map((event) => ({
      id: event.id,
      title: event.title,
      description: event.description,
      dates: parseDatesFromDb(event.dates),
      timeStart: event.timeStart,
      timeEnd: event.timeEnd,
      shareUrl: `/e/${event.shareToken}`,
      participantCount: event.participants.length,
      hasWebhook: !!event.webhookUrl,
      createdAt: event.createdAt instanceof Date ? event.createdAt.toISOString() : new Date(event.createdAt).toISOString(),
      updatedAt: event.updatedAt instanceof Date ? event.updatedAt.toISOString() : new Date(event.updatedAt).toISOString(),
    }));

    return {
      data,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: events.length,
      },
    };
  }

  async createEvent(userId: string, input: CreateEventApiInput): Promise<CreateEventResult> {
    const id = generateId();
    const shareToken = generateShareToken();
    const webhookSecret = input.webhookUrl ? generateWebhookSecret() : null;

    await eventRepository.create({
      id,
      shareToken,
      title: input.title,
      description: input.description ?? null,
      dates: JSON.stringify(input.dates),
      timeStart: input.timeStart,
      timeEnd: input.timeEnd,
      webhookUrl: input.webhookUrl ?? null,
      webhookSecret,
      discordWebhookUrl: input.discordWebhookUrl ?? null,
      createdBy: userId,
    });

    logger.info({ eventId: id, userId }, 'Event created');

    return {
      id,
      shareToken,
      shareUrl: `/e/${shareToken}`,
      webhookSecret,
    };
  }

  async getEvent(eventId: string, userId: string): Promise<EventDetail | null> {
    const event = await eventRepository.findByIdWithDetails(eventId, userId);

    if (!event) {
      return null;
    }

    return {
      id: event.id,
      title: event.title,
      description: event.description,
      dates: parseDatesFromDb(event.dates),
      timeStart: event.timeStart,
      timeEnd: event.timeEnd,
      shareToken: event.shareToken,
      shareUrl: `/e/${event.shareToken}`,
      webhookUrl: event.webhookUrl,
      discordWebhookUrl: event.discordWebhookUrl,
      participants: event.participants.map((p) => ({
        id: p.id,
        name: p.name,
        email: p.email,
        availabilities: this.groupAvailabilities(p.availabilities),
        createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : new Date(p.createdAt).toISOString(),
      })),
      createdAt: event.createdAt instanceof Date ? event.createdAt.toISOString() : new Date(event.createdAt).toISOString(),
      updatedAt: event.updatedAt instanceof Date ? event.updatedAt.toISOString() : new Date(event.updatedAt).toISOString(),
    };
  }

  async getEventByShareToken(token: string): Promise<EventDetail | null> {
    const event = await eventRepository.findByShareTokenWithParticipants(token);

    if (!event) {
      return null;
    }

    return {
      id: event.id,
      title: event.title,
      description: event.description,
      dates: parseDatesFromDb(event.dates),
      timeStart: event.timeStart,
      timeEnd: event.timeEnd,
      shareToken: event.shareToken,
      shareUrl: `/e/${event.shareToken}`,
      webhookUrl: null, // Don't expose webhook URL publicly
      discordWebhookUrl: null, // Don't expose Discord webhook URL publicly
      participants: event.participants.map((p) => ({
        id: p.id,
        name: p.name,
        email: null, // Don't expose email publicly
        availabilities: this.groupAvailabilities(p.availabilities),
        createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : new Date(p.createdAt).toISOString(),
      })),
      createdAt: event.createdAt instanceof Date ? event.createdAt.toISOString() : new Date(event.createdAt).toISOString(),
      updatedAt: event.updatedAt instanceof Date ? event.updatedAt.toISOString() : new Date(event.updatedAt).toISOString(),
    };
  }

  async updateEvent(
    eventId: string,
    userId: string,
    input: UpdateEventApiInput
  ): Promise<{ success: boolean; webhookSecret?: string }> {
    const event = await eventRepository.findById(eventId);

    if (event?.createdBy !== userId) {
      throw AppError.notFound('Event not found');
    }

    // Generate new webhook secret if adding webhook URL for the first time
    const webhookSecret =
      input.webhookUrl && !event.webhookUrl ? generateWebhookSecret() : event.webhookSecret;

    await eventRepository.update(eventId, {
      title: input.title ?? event.title,
      description: input.description ?? event.description,
      webhookUrl: input.webhookUrl ?? event.webhookUrl,
      webhookSecret,
      discordWebhookUrl: input.discordWebhookUrl ?? event.discordWebhookUrl,
    });

    logger.info({ eventId, userId }, 'Event updated');

    return {
      success: true,
      webhookSecret: input.webhookUrl && !event.webhookUrl ? webhookSecret ?? undefined : undefined,
    };
  }

  async deleteEvent(eventId: string, userId: string): Promise<boolean> {
    const event = await eventRepository.findById(eventId);

    if (event?.createdBy !== userId) {
      throw AppError.notFound('Event not found');
    }

    await eventRepository.delete(eventId);

    logger.info({ eventId, userId }, 'Event deleted');

    return true;
  }

  async getParticipants(eventId: string, userId: string) {
    const event = await eventRepository.findById(eventId);

    if (event?.createdBy !== userId) {
      throw AppError.notFound('Event not found');
    }

    const participants = await participantRepository.findByEventWithAvailabilities(eventId);

    return participants.map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      availabilities: this.groupAvailabilities(p.availabilities),
      createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : new Date(p.createdAt).toISOString(),
    }));
  }

  private groupAvailabilities(
    availabilities: { date: string; timeSlot: string }[]
  ): Record<string, string[]> {
    const result: Record<string, string[]> = {};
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

  async getStats(userId: string): Promise<DashboardStats> {
    const totalEvents = await eventRepository.countByUser(userId);
    const totalParticipants = await participantRepository.countByUser(userId);
    const recentEvents = await eventRepository.getRecentByUser(userId, 5);

    return {
      totalEvents,
      totalParticipants,
      recentActivity: recentEvents.map((e) => ({
        eventId: e.id,
        title: e.title,
        participantCount: e.participants.length,
        createdAt: e.createdAt instanceof Date ? e.createdAt.toISOString() : new Date(e.createdAt).toISOString(),
      })),
    };
  }
}

export const eventService = new EventService();
