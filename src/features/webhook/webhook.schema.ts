import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
import { events } from '../event/event.schema.js';

export const webhookLogs = sqliteTable(
  'webhook_logs',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    method: text('method').notNull(),
    requestBody: text('request_body'),
    responseStatus: integer('response_status'),
    responseBody: text('response_body'),
    success: integer('success', { mode: 'boolean' }).notNull().default(false),
    errorMessage: text('error_message'),
    duration: integer('duration'), // ms
    attemptNumber: integer('attempt_number').notNull().default(1),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index('webhook_logs_event_id_idx').on(table.eventId),
    index('webhook_logs_created_at_idx').on(table.createdAt),
  ]
);

export type WebhookLog = typeof webhookLogs.$inferSelect;
export type NewWebhookLog = typeof webhookLogs.$inferInsert;
