import crypto from 'crypto';
import { eventRepository } from '../event/event.repository.js';
import { participantRepository } from '../participant/participant.repository.js';
import { webhookRepository } from './webhook.repository.js';
import { isValidWebhookUrl } from '../event/event.validators.js';
import { generateId } from '../../infrastructure/crypto/index.js';
import { logger } from '../../infrastructure/logger/index.js';
import { appConfig } from '../../infrastructure/config/app.config.js';
import type { WebhookEventType } from './webhook.types.js';

export interface WebhookPayload {
  event: WebhookEventType;
  timestamp: string;
  data: {
    eventId: string;
    eventTitle: string;
    shareToken?: string;
    participant?: {
      id: string;
      name: string;
      email?: string | null;
      availabilities: Record<string, string[]>;
    };
    totalParticipants: number;
  };
}

export interface WebhookResult {
  success: boolean;
  statusCode?: number;
  duration: number;
  error?: string;
}

export class WebhookService {
  private readonly TIMEOUT_MS = 5000;
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAYS = [1000, 5000, 30000]; // 1s, 5s, 30s
  private readonly DISCORD_TIMEOUT_MS = 10000;
  private readonly DISCORD_MIN_INTERVAL_MS = 2000; // Rate limit: 2s between Discord calls per URL
  private readonly discordLastSent = new Map<string, number>();

  /**
   * Send webhook for an event
   */
  async send(
    eventId: string,
    webhookEvent: WebhookEventType,
    data: WebhookPayload['data']
  ): Promise<void> {
    const event = await eventRepository.findById(eventId);

    const payload: WebhookPayload = {
      event: webhookEvent,
      timestamp: new Date().toISOString(),
      data,
    };

    // Send to event-specific webhook (if configured)
    if (event?.webhookUrl && event.webhookSecret) {
      this.sendWithRetry(event.id, event.webhookUrl, event.webhookSecret, payload).catch((err: unknown) => {
        logger.error({ err, eventId }, 'Webhook background send failed');
      });
    }

    // Send to Discord (if configured for this event)
    if (event?.discordWebhookUrl) {
      this.sendToDiscord(event.discordWebhookUrl, webhookEvent, data).catch((err: unknown) => {
        logger.error({ err, eventId }, 'Discord webhook failed');
      });
    }
  }

  /**
   * Trigger webhook for participant events
   */
  async trigger(eventType: WebhookEventType, data: unknown): Promise<void> {
    // This is called from other services with raw data
    // Parse and forward to send method
    const payload = data as {
      eventId: string;
      eventTitle: string;
      participant?: {
        id: string;
        name: string;
        email?: string | null;
        availabilities: Record<string, string[]>;
      };
      totalParticipants: number;
    };

    if (payload.eventId) {
      await this.send(payload.eventId, eventType, payload);
    }
  }

  /**
   * Send with retry logic
   */
  private async sendWithRetry(
    eventId: string,
    url: string,
    secret: string,
    payload: WebhookPayload,
    attempt = 1
  ): Promise<void> {
    const result = await this.sendRequest(url, secret, payload);

    // Log the result
    await this.logWebhook(eventId, url, payload, result, attempt);

    if (result.success) {
      logger.info(
        {
          eventId,
          url: this.maskUrl(url),
          event: payload.event,
          duration: result.duration,
        },
        'Webhook sent successfully'
      );
      return;
    }

    // Retry if failed
    if (attempt < this.MAX_RETRIES) {
      const delay = this.RETRY_DELAYS[attempt - 1] ?? this.RETRY_DELAYS[this.RETRY_DELAYS.length - 1] ?? 30000;
      logger.warn(
        {
          eventId,
          url: this.maskUrl(url),
          attempt,
          nextRetryIn: delay,
          error: result.error,
        },
        'Webhook failed, scheduling retry'
      );

      await this.sleep(delay);
      return this.sendWithRetry(eventId, url, secret, payload, attempt + 1);
    } else {
      logger.error(
        {
          eventId,
          url: this.maskUrl(url),
          attempts: attempt,
          error: result.error,
        },
        'Webhook failed after all retries'
      );
    }
  }

  /**
   * Send HTTP request
   */
  private async sendRequest(
    url: string,
    secret: string,
    payload: WebhookPayload
  ): Promise<WebhookResult> {
    const startTime = Date.now();

    // SSRF protection: validate URL before request (defense in depth)
    if (!isValidWebhookUrl(url)) {
      return {
        success: false,
        duration: Date.now() - startTime,
        error: 'URL blocked by SSRF protection',
      };
    }

    const body = JSON.stringify(payload);
    const signature = this.sign(body, secret, payload.timestamp);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => { controller.abort(); }, this.TIMEOUT_MS);

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signature,
          'X-Webhook-Timestamp': payload.timestamp,
          'User-Agent': 'KissCalendar-Webhook/1.0',
        },
        body,
        signal: controller.signal,
        redirect: 'error', // SSRF protection: block redirects to prevent bounce attacks
      });

      clearTimeout(timeoutId);

      const duration = Date.now() - startTime;

      if (response.ok) {
        return { success: true, statusCode: response.status, duration };
      }

      return {
        success: false,
        statusCode: response.status,
        duration,
        error: `HTTP ${String(response.status)}`,
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      if (error instanceof Error && error.name === 'AbortError') {
        return { success: false, duration, error: 'Request timeout' };
      }

      return {
        success: false,
        duration,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Sign payload with HMAC-SHA256
   * Format: t=<timestamp>,v1=<signature>
   */
  private sign(payload: string, secret: string, timestamp: string): string {
    const ts = new Date(timestamp).getTime().toString();
    const message = `${ts}.${payload}`;
    const signature = crypto.createHmac('sha256', secret).update(message).digest('hex');
    return `t=${ts},v1=${signature}`;
  }

  /**
   * Log webhook attempt to database
   */
  private async logWebhook(
    eventId: string,
    url: string,
    payload: WebhookPayload,
    result: WebhookResult,
    attempt: number
  ): Promise<void> {
    try {
      await webhookRepository.create({
        id: generateId(),
        eventId,
        url,
        method: 'POST',
        requestBody: JSON.stringify(payload),
        responseStatus: result.statusCode ?? null,
        success: result.success,
        errorMessage: result.error ?? null,
        duration: result.duration,
        attemptNumber: attempt,
      });
    } catch (err) {
      logger.error({ err, eventId }, 'Failed to log webhook');
    }
  }

  /**
   * Test webhook URL
   */
  async test(url: string, secret?: string): Promise<WebhookResult> {
    const testPayload: WebhookPayload = {
      event: 'participant.created',
      timestamp: new Date().toISOString(),
      data: {
        eventId: 'test-event-id',
        eventTitle: 'Test Event',
        participant: {
          id: 'test-participant-id',
          name: 'Test Participant',
          email: null,
          availabilities: {
            '2026-01-15': ['09:00', '09:30', '10:00'],
          },
        },
        totalParticipants: 1,
      },
    };

    return this.sendRequest(url, secret ?? 'test-secret', testPayload);
  }

  /**
   * Get webhook logs for an event
   */
  async getLogs(eventId: string, limit = 10) {
    return webhookRepository.findByEventId(eventId, limit);
  }

  /**
   * Mask URL for logging (hide sensitive parts)
   */
  private maskUrl(url: string): string {
    try {
      const parsed = new URL(url);
      return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
    } catch {
      return '[invalid-url]';
    }
  }

  /**
   * Sleep helper
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Send notification to Discord webhook
   */
  private async sendToDiscord(
    discordUrl: string,
    webhookEvent: WebhookEventType,
    data: WebhookPayload['data']
  ): Promise<void> {
    // Rate limit: skip if we sent too recently (simple in-memory throttle)
    const now = Date.now();
    const lastSent = this.discordLastSent.get(discordUrl) ?? 0;
    if (now - lastSent < this.DISCORD_MIN_INTERVAL_MS) {
      logger.warn({ discordUrl: this.maskUrl(discordUrl) }, 'Discord webhook rate limited');
      return;
    }
    this.discordLastSent.set(discordUrl, now);

    const eventLabels: Record<WebhookEventType, string> = {
      'participant.created': '✅ Nouvelle réponse',
      'participant.updated': '📝 Réponse modifiée',
      'participant.deleted': '❌ Réponse supprimée',
      'event.created': '📅 Événement créé',
      'event.updated': '📅 Événement modifié',
      'event.deleted': '🗑️ Événement supprimé',
    };

    const embedColor = webhookEvent.startsWith('participant.') ? 0x5865F2 : 0x57F287;

    const fields: { name: string; value: string; inline?: boolean }[] = [
      { name: 'Événement', value: data.eventTitle, inline: true },
      { name: 'Participants', value: String(data.totalParticipants), inline: true },
    ];

    if (data.participant) {
      fields.unshift({ name: 'Participant', value: data.participant.name, inline: true });
    }

    // Calculate best slots if we have participants
    if (data.totalParticipants > 0 && data.eventId) {
      const bestSlots = await this.calculateBestSlots(data.eventId);
      if (bestSlots.length > 0) {
        const bestSlotsText = bestSlots
          .slice(0, 5)
          .map((s) => `**${s.date}** à **${s.timeSlot}** (${String(s.count)}/${String(data.totalParticipants)})`)
          .join('\n');
        fields.push({ name: '🏆 Meilleurs créneaux', value: bestSlotsText, inline: false });
      } else {
        fields.push({ name: '🏆 Meilleurs créneaux', value: 'Aucun créneau commun trouvé', inline: false });
      }
    }

    // Add link to event
    const eventUrl = data.shareToken ? `${appConfig.baseUrl}/e/${data.shareToken}` : null;

    const embed: Record<string, unknown> = {
      title: eventLabels[webhookEvent] || webhookEvent,
      color: embedColor,
      fields,
      timestamp: new Date().toISOString(),
      footer: { text: 'KissCalendar' },
    };

    if (eventUrl) {
      embed.url = eventUrl;
    }

    const discordPayload = { embeds: [embed] };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => { controller.abort(); }, this.DISCORD_TIMEOUT_MS);

      const response = await fetch(discordUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(discordPayload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        logger.warn({ status: response.status }, 'Discord webhook returned non-OK status');
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        logger.error({ discordUrl: this.maskUrl(discordUrl) }, 'Discord webhook timeout');
      } else {
        logger.error({ err }, 'Failed to send Discord notification');
      }
    }
  }

  /**
   * Calculate best time slots where most participants are available
   */
  private async calculateBestSlots(
    eventId: string
  ): Promise<{ date: string; timeSlot: string; count: number }[]> {
    const participants = await participantRepository.findByEventWithAvailabilities(eventId);

    if (participants.length === 0) {
      return [];
    }

    // Count availability for each date/time slot
    const slotCounts: Record<string, number> = {};

    for (const participant of participants) {
      for (const availability of participant.availabilities) {
        const key = `${availability.date}|${availability.timeSlot}`;
        slotCounts[key] = (slotCounts[key] ?? 0) + 1;
      }
    }

    // Convert to array and sort by count (descending), then by date/time
    const slots = Object.entries(slotCounts)
      .map(([key, count]) => {
        const [date, timeSlot] = key.split('|');
        return { date: date ?? '', timeSlot: timeSlot ?? '', count };
      })
      .sort((a, b) => {
        // Sort by count (descending), then by date, then by time
        if (b.count !== a.count) return b.count - a.count;
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.timeSlot.localeCompare(b.timeSlot);
      });

    // Return top slots (best availability)
    return slots;
  }
}

export const webhookService = new WebhookService();
