export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface RequestContext {
  requestId: string;
  userId?: string;
  sessionId?: string;
}

export interface Timestamps {
  createdAt: Date;
  updatedAt?: Date;
}
