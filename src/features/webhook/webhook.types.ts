export interface Webhook {
  id: string;
  url: string;
  secret: string;
  events: WebhookEventType[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface WebhookLog {
  id: string;
  webhookId: string;
  eventType: WebhookEventType;
  payload: string;
  statusCode: number | null;
  response: string | null;
  error: string | null;
  attemptNumber: number;
  createdAt: Date;
}

export type WebhookEventType =
  | 'event.created'
  | 'event.updated'
  | 'event.deleted'
  | 'participant.created'
  | 'participant.updated'
  | 'participant.deleted';

export interface CreateWebhookDTO {
  url: string;
  events: WebhookEventType[];
}

export interface WebhookPayload {
  type: WebhookEventType;
  timestamp: string;
  data: unknown;
}
