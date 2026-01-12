import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
import { users } from '../auth/auth.schema.js';

export const events = sqliteTable(
  'events',
  {
    id: text('id').primaryKey(), // UUID sans tirets (32 chars)
    shareToken: text('share_token').notNull().unique(), // Token public (16 chars)
    title: text('title').notNull(),
    description: text('description'),
    dates: text('dates').notNull(), // JSON array de dates YYYY-MM-DD
    timeStart: text('time_start').notNull(), // HH:MM
    timeEnd: text('time_end').notNull(), // HH:MM
    webhookUrl: text('webhook_url'), // URL de notification
    webhookSecret: text('webhook_secret'), // Secret pour signer les payloads
    discordWebhookUrl: text('discord_webhook_url'), // URL webhook Discord
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index('events_share_token_idx').on(table.shareToken),
    index('events_created_by_idx').on(table.createdBy),
  ]
);

// Relations defined in relations.ts
export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
