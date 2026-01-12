import { eq, desc, sql } from 'drizzle-orm';
import { getDb } from '../../infrastructure/database/index.js';
import { webhookLogs, type WebhookLog, type NewWebhookLog } from './webhook.schema.js';
import { events } from '../event/event.schema.js';

export class WebhookRepository {
  // ============ WEBHOOK LOGS CRUD ============

  async create(data: NewWebhookLog): Promise<WebhookLog> {
    const db = getDb();
    const result = await db.insert(webhookLogs).values(data).returning();
    const log = result[0];
    if (!log) throw new Error('Failed to create webhook log');
    return log;
  }

  async findById(id: string): Promise<WebhookLog | undefined> {
    const db = getDb();
    const result = await db.select().from(webhookLogs).where(eq(webhookLogs.id, id)).limit(1);
    return result[0];
  }

  async findByEventId(eventId: string, limit = 10): Promise<WebhookLog[]> {
    const db = getDb();
    return db
      .select()
      .from(webhookLogs)
      .where(eq(webhookLogs.eventId, eventId))
      .orderBy(desc(webhookLogs.createdAt))
      .limit(limit);
  }

  async update(id: string, data: Partial<Omit<WebhookLog, 'id' | 'createdAt'>>): Promise<WebhookLog | undefined> {
    const db = getDb();
    const result = await db.update(webhookLogs).set(data).where(eq(webhookLogs.id, id)).returning();
    return result[0];
  }

  // ============ CLEANUP ============

  async deleteOlderThan(days: number): Promise<number> {
    const db = getDb();
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const result = await db
      .delete(webhookLogs)
      .where(sql`${webhookLogs.createdAt} < ${Math.floor(cutoff.getTime() / 1000)}`)
      .returning({ id: webhookLogs.id });
    return result.length;
  }

  async deleteByEventId(eventId: string): Promise<number> {
    const db = getDb();
    const result = await db
      .delete(webhookLogs)
      .where(eq(webhookLogs.eventId, eventId))
      .returning({ id: webhookLogs.id });
    return result.length;
  }

  // ============ STATS ============

  async countByEventId(eventId: string): Promise<number> {
    const db = getDb();
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(webhookLogs)
      .where(eq(webhookLogs.eventId, eventId));
    return result[0]?.count ?? 0;
  }

  async countFailedByEventId(eventId: string): Promise<number> {
    const db = getDb();
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(webhookLogs)
      .where(sql`${webhookLogs.eventId} = ${eventId} AND ${webhookLogs.success} = 0`);
    return result[0]?.count ?? 0;
  }

  async countByUser(userId: string): Promise<number> {
    const db = getDb();
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(webhookLogs)
      .innerJoin(events, eq(webhookLogs.eventId, events.id))
      .where(eq(events.createdBy, userId));
    return result[0]?.count ?? 0;
  }
}

export const webhookRepository = new WebhookRepository();
