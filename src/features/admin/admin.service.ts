import { eventRepository } from '../event/event.repository.js';
import { participantRepository } from '../participant/participant.repository.js';
import { webhookRepository } from '../webhook/webhook.repository.js';
import { parseDatesFromDb } from '../../shared/utils/index.js';

export interface DashboardStats {
  totalEvents: number;
  activeEvents: number;
  totalParticipants: number;
  totalWebhooks: number;
  recentEvents: RecentEvent[];
}

export interface RecentEvent {
  id: string;
  title: string;
  participantCount: number;
  hasNewResponses: boolean;
  lastResponseAt: string | null;
  createdAt: string;
}

export interface EventListItem {
  id: string;
  title: string;
  description: string | null;
  dates: string[];
  timeStart: string;
  timeEnd: string;
  shareToken: string;
  participantCount: number;
  hasWebhook: boolean;
  lastResponseAt: string | null;
  createdAt: string;
}

export interface EventDetailView {
  id: string;
  title: string;
  description: string | null;
  dates: string[];
  timeStart: string;
  timeEnd: string;
  shareToken: string;
  webhookUrl: string | null;
  webhookSecret: string | null;
  discordWebhookUrl: string | null;
  participants: ParticipantView[];
  webhookLogs: WebhookLogView[];
  availabilityMatrix: AvailabilityMatrix;
  createdAt: string;
}

export interface ParticipantView {
  id: string;
  name: string;
  email: string | null;
  availabilities: Record<string, string[]>;
  createdAt: string;
}

export interface WebhookLogView {
  id: string;
  success: boolean;
  statusCode: number | null;
  duration: number;
  errorMessage: string | null;
  createdAt: string;
}

export interface AvailabilityMatrix {
  dates: string[];
  timeSlots: string[];
  matrix: Record<string, Record<string, number>>;
  totalParticipants: number;
  bestSlots: { date: string; timeSlot: string; count: number }[];
}

export class AdminService {
  /**
   * Get dashboard statistics
   */
  async getDashboardStats(userId: string): Promise<DashboardStats> {
    const totalEvents = await eventRepository.countByUser(userId);
    const totalParticipants = await participantRepository.countByUser(userId);
    const totalWebhooks = await webhookRepository.countByUser(userId);
    const recentEventsData = await eventRepository.getRecentByUser(userId, 5);

    // Calculate active events (events with dates >= today)
    const todayStr = new Date().toISOString().split('T')[0];
    const today = todayStr ?? '';
    let activeEvents = 0;

    const recentEvents: RecentEvent[] = recentEventsData.map((event) => {
      const dates = parseDatesFromDb(event.dates);
      const latestDate = dates.sort().reverse()[0];
      const isActive = latestDate !== undefined && latestDate >= today;

      if (isActive) activeEvents++;

      // Get last response time
      const participants = event.participants;
      let lastResponseAt: string | null = null;

      if (participants.length > 0) {
        // participants are already sorted by createdAt desc from repository
        const firstParticipant = participants[0];
        if (firstParticipant) {
          lastResponseAt = firstParticipant.createdAt instanceof Date
            ? firstParticipant.createdAt.toISOString()
            : new Date(firstParticipant.createdAt).toISOString();
        }
      }

      // Check if there are new responses in last 24 hours
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const hasNewResponses = lastResponseAt
        ? new Date(lastResponseAt) > oneDayAgo
        : false;

      return {
        id: event.id,
        title: event.title,
        participantCount: participants.length,
        hasNewResponses,
        lastResponseAt,
        createdAt: event.createdAt instanceof Date
          ? event.createdAt.toISOString()
          : new Date(event.createdAt).toISOString(),
      };
    });

    return {
      totalEvents,
      activeEvents,
      totalParticipants,
      totalWebhooks,
      recentEvents,
    };
  }

  /**
   * Get paginated event list
   */
  async getEventList(
    userId: string,
    page: number,
    limit: number
  ): Promise<{ events: EventListItem[]; total: number; page: number; totalPages: number }> {
    const events = await eventRepository.findByUserWithStats(userId);
    const total = events.length;
    const totalPages = Math.ceil(total / limit);
    const offset = (page - 1) * limit;
    const paginatedEvents = events.slice(offset, offset + limit);

    const eventList: EventListItem[] = paginatedEvents.map((event) => {
      const participants = event.participants;

      return {
        id: event.id,
        title: event.title,
        description: event.description,
        dates: parseDatesFromDb(event.dates),
        timeStart: event.timeStart,
        timeEnd: event.timeEnd,
        shareToken: event.shareToken,
        participantCount: participants.length,
        hasWebhook: !!event.webhookUrl,
        lastResponseAt: null, // Would need to fetch participants with createdAt
        createdAt: event.createdAt instanceof Date
          ? event.createdAt.toISOString()
          : new Date(event.createdAt).toISOString(),
      };
    });

    return { events: eventList, total, page, totalPages };
  }

  /**
   * Get event detail with availability matrix
   */
  async getEventDetail(eventId: string, userId: string): Promise<EventDetailView | null> {
    const event = await eventRepository.findByIdWithDetails(eventId, userId);

    if (!event) {
      return null;
    }

    const dates = parseDatesFromDb(event.dates);
    const participants = event.participants;

    // Build participant views
    const participantViews: ParticipantView[] = participants.map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      availabilities: this.groupAvailabilities(p.availabilities),
      createdAt: p.createdAt instanceof Date
        ? p.createdAt.toISOString()
        : new Date(p.createdAt).toISOString(),
    }));

    // Build webhook log views
    const webhookLogs: WebhookLogView[] = event.webhookLogs.map((log) => ({
      id: log.id,
      success: log.success,
      statusCode: log.responseStatus,
      duration: log.duration ?? 0,
      errorMessage: log.errorMessage,
      createdAt: log.createdAt instanceof Date
        ? log.createdAt.toISOString()
        : new Date(log.createdAt).toISOString(),
    }));

    // Calculate availability matrix
    const availabilityMatrix = this.calculateAvailabilityMatrix(
      dates,
      event.timeStart,
      event.timeEnd,
      participantViews
    );

    return {
      id: event.id,
      title: event.title,
      description: event.description,
      dates,
      timeStart: event.timeStart,
      timeEnd: event.timeEnd,
      shareToken: event.shareToken,
      webhookUrl: event.webhookUrl,
      webhookSecret: null, // Never expose webhook secret to templates
      discordWebhookUrl: event.discordWebhookUrl,
      participants: participantViews,
      webhookLogs,
      availabilityMatrix,
      createdAt: event.createdAt instanceof Date
        ? event.createdAt.toISOString()
        : new Date(event.createdAt).toISOString(),
    };
  }

  /**
   * Generate time slots between start and end
   */
  private generateTimeSlots(timeStart: string, timeEnd: string): string[] {
    const slots: string[] = [];
    const [startHour, startMin] = timeStart.split(':').map(Number);
    const [endHour, endMin] = timeEnd.split(':').map(Number);

    if (startHour === undefined || startMin === undefined ||
        endHour === undefined || endMin === undefined) {
      return slots;
    }

    let currentHour = startHour;
    let currentMin = startMin;

    while (
      currentHour < endHour ||
      (currentHour === endHour && currentMin < endMin)
    ) {
      slots.push(
        `${String(currentHour).padStart(2, '0')}:${String(currentMin).padStart(2, '0')}`
      );

      currentMin += 30;
      if (currentMin >= 60) {
        currentMin = 0;
        currentHour++;
      }
    }

    return slots;
  }

  /**
   * Calculate availability matrix for heatmap display
   */
  private calculateAvailabilityMatrix(
    dates: string[],
    timeStart: string,
    timeEnd: string,
    participants: ParticipantView[]
  ): AvailabilityMatrix {
    const timeSlots = this.generateTimeSlots(timeStart, timeEnd);
    const matrix: Record<string, Record<string, number>> = {};

    // Initialize matrix with zeros
    for (const date of dates) {
      matrix[date] = {};
      for (const slot of timeSlots) {
        matrix[date][slot] = 0;
      }
    }

    // Count availabilities
    for (const participant of participants) {
      for (const [date, slots] of Object.entries(participant.availabilities)) {
        const dateMatrix = matrix[date];
        if (dateMatrix) {
          for (const slot of slots) {
            if (dateMatrix[slot] !== undefined) {
              dateMatrix[slot]++;
            }
          }
        }
      }
    }

    // Find best slots (where all or most participants are available)
    const bestSlots: { date: string; timeSlot: string; count: number }[] = [];
    const totalParticipants = participants.length;

    if (totalParticipants > 0) {
      for (const date of dates) {
        const dateMatrix = matrix[date];
        if (dateMatrix) {
          for (const slot of timeSlots) {
            const count = dateMatrix[slot] ?? 0;
            if (count === totalParticipants) {
              bestSlots.push({ date, timeSlot: slot, count });
            }
          }
        }
      }
    }

    return {
      dates,
      timeSlots,
      matrix,
      totalParticipants,
      bestSlots,
    };
  }

  /**
   * Group flat availability array into date -> timeSlots format
   */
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
}

export const adminService = new AdminService();
