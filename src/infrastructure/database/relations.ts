import { relations } from 'drizzle-orm';
import { users, sessions } from '../../features/auth/auth.schema.js';
import { events } from '../../features/event/event.schema.js';
import { participants, availabilities } from '../../features/participant/participant.schema.js';
import { webhookLogs } from '../../features/webhook/webhook.schema.js';

// Users relations
export const usersRelations = relations(users, ({ many }) => ({
  events: many(events),
  sessions: many(sessions),
}));

// Sessions relations
export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

// Events relations
export const eventsRelations = relations(events, ({ one, many }) => ({
  createdByUser: one(users, {
    fields: [events.createdBy],
    references: [users.id],
  }),
  participants: many(participants),
  webhookLogs: many(webhookLogs),
}));

// Participants relations
export const participantsRelations = relations(participants, ({ one, many }) => ({
  event: one(events, {
    fields: [participants.eventId],
    references: [events.id],
  }),
  availabilities: many(availabilities),
}));

// Availabilities relations
export const availabilitiesRelations = relations(availabilities, ({ one }) => ({
  participant: one(participants, {
    fields: [availabilities.participantId],
    references: [participants.id],
  }),
}));

// Webhook logs relations
export const webhookLogsRelations = relations(webhookLogs, ({ one }) => ({
  event: one(events, {
    fields: [webhookLogs.eventId],
    references: [events.id],
  }),
}));
