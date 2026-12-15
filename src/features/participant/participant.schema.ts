import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
import { events } from '../event/event.schema.js';

export const participants = sqliteTable(
  'participants',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    email: text('email'), // Optionnel
    // Secret remis au participant : seul son porteur peut rééditer sa réponse.
    // Nullable au niveau SQL pour la migration des lignes existantes (backfill),
    // mais toujours renseigné à la création.
    editToken: text('edit_token'),
    ipAddress: text('ip_address'), // Pour audit
    userAgent: text('user_agent'), // Pour audit
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index('participants_event_id_idx').on(table.eventId),
    index('participants_event_name_idx').on(table.eventId, table.name),
    index('participants_edit_token_idx').on(table.editToken),
  ]
);

export const availabilities = sqliteTable(
  'availabilities',
  {
    id: text('id').primaryKey(),
    participantId: text('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    date: text('date').notNull(), // YYYY-MM-DD
    timeSlot: text('time_slot').notNull(), // HH:MM
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index('availabilities_participant_idx').on(table.participantId),
    index('availabilities_date_idx').on(table.date),
  ]
);

export type Participant = typeof participants.$inferSelect;
export type NewParticipant = typeof participants.$inferInsert;

export type Availability = typeof availabilities.$inferSelect;
export type NewAvailability = typeof availabilities.$inferInsert;
