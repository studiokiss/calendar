export interface User {
  id: string;
  username: string;
  passwordHash: string;
  createdAt: Date;
  lastLoginAt: Date | null;
}

export interface Session {
  id: string;
  userId: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface LoginDTO {
  username: string;
  password: string;
}

export interface AuthResult {
  user: Omit<User, 'passwordHash'>;
  sessionId: string;
}
