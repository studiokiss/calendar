import { z } from 'zod';

export const webhookEventTypes = [
  'event.created',
  'event.updated',
  'event.deleted',
  'participant.created',
  'participant.updated',
  'participant.deleted',
] as const;

export const createWebhookSchema = z.object({
  url: z.url('URL invalide'),
  events: z.array(z.enum(webhookEventTypes)).min(1, 'Au moins un evenement requis'),
});

export const webhookIdSchema = z.object({
  id: z.uuid(),
});

export type CreateWebhookInput = z.infer<typeof createWebhookSchema>;
