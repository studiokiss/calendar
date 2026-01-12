export interface DashboardStats {
  totalEvents: number;
  activeEvents: number;
  expiredEvents: number;
  totalParticipants: number;
  totalWebhooks: number;
}

export interface EventSummary {
  id: string;
  title: string;
  participantCount: number;
  createdAt: Date;
  expiresAt: Date | null;
  shareToken: string;
}
