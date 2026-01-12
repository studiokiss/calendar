import { eq, and, gt, sql } from 'drizzle-orm';
import { getDb } from '../../infrastructure/database/index.js';
import { users, sessions, loginAttempts } from './auth.schema.js';

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type LoginAttempt = typeof loginAttempts.$inferSelect;
export type NewLoginAttempt = typeof loginAttempts.$inferInsert;

export class AuthRepository {
  // ============ USERS ============

  async findUserById(id: string): Promise<User | undefined> {
    const db = getDb();
    const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async findUserByUsername(username: string): Promise<User | undefined> {
    const db = getDb();
    const result = await db.select().from(users).where(eq(users.username, username)).limit(1);
    return result[0];
  }

  async findUsersWithApiKey(): Promise<User[]> {
    const db = getDb();
    return db.select().from(users).where(sql`${users.apiKeyHash} IS NOT NULL`);
  }

  async deleteUser(id: string): Promise<void> {
    const db = getDb();
    await db.delete(users).where(eq(users.id, id));
  }

  async createUser(data: NewUser): Promise<User> {
    const db = getDb();
    const result = await db.insert(users).values(data).returning();
    const user = result[0];
    if (!user) throw new Error('Failed to create user');
    return user;
  }

  async updateUser(id: string, data: Partial<Omit<User, 'id' | 'createdAt'>>): Promise<User | undefined> {
    const db = getDb();
    const result = await db
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return result[0];
  }

  async incrementFailedAttempts(userId: string): Promise<number> {
    const db = getDb();
    const result = await db
      .update(users)
      .set({
        failedAttempts: sql`${users.failedAttempts} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning({ failedAttempts: users.failedAttempts });
    return result[0]?.failedAttempts ?? 0;
  }

  async lockUser(userId: string, lockUntil: Date): Promise<void> {
    const db = getDb();
    await db
      .update(users)
      .set({
        lockedUntil: lockUntil,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  }

  async resetFailedAttempts(userId: string): Promise<void> {
    const db = getDb();
    await db
      .update(users)
      .set({
        failedAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  }

  async updateLastLogin(userId: string, ip: string): Promise<void> {
    const db = getDb();
    await db
      .update(users)
      .set({
        lastLoginAt: new Date(),
        lastLoginIp: ip,
        failedAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  }

  // ============ SESSIONS ============

  async findSessionById(id: string): Promise<Session | undefined> {
    const db = getDb();
    const result = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date())))
      .limit(1);
    return result[0];
  }

  async createSession(data: NewSession): Promise<Session> {
    const db = getDb();
    const result = await db.insert(sessions).values(data).returning();
    const session = result[0];
    if (!session) throw new Error('Failed to create session');
    return session;
  }

  async deleteSession(id: string): Promise<void> {
    const db = getDb();
    await db.delete(sessions).where(eq(sessions.id, id));
  }

  async deleteUserSessions(userId: string): Promise<void> {
    const db = getDb();
    await db.delete(sessions).where(eq(sessions.userId, userId));
  }

  async deleteExpiredSessions(): Promise<number> {
    const db = getDb();
    const result = await db
      .delete(sessions)
      .where(sql`${sessions.expiresAt} < ${Date.now() / 1000}`)
      .returning({ id: sessions.id });
    return result.length;
  }

  // ============ LOGIN ATTEMPTS ============

  async createLoginAttempt(data: NewLoginAttempt): Promise<LoginAttempt> {
    const db = getDb();
    const result = await db.insert(loginAttempts).values(data).returning();
    const attempt = result[0];
    if (!attempt) throw new Error('Failed to create login attempt');
    return attempt;
  }

  async countRecentFailedAttemptsByIp(ip: string, windowMs: number): Promise<number> {
    const db = getDb();
    const since = new Date(Date.now() - windowMs);
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(loginAttempts)
      .where(
        and(
          eq(loginAttempts.ipAddress, ip),
          eq(loginAttempts.success, false),
          gt(loginAttempts.attemptedAt, since)
        )
      );
    return result[0]?.count ?? 0;
  }

  async deleteOldLoginAttempts(olderThanMs: number): Promise<number> {
    const db = getDb();
    const cutoff = new Date(Date.now() - olderThanMs);
    const result = await db
      .delete(loginAttempts)
      .where(sql`${loginAttempts.attemptedAt} < ${Math.floor(cutoff.getTime() / 1000)}`)
      .returning({ id: loginAttempts.id });
    return result.length;
  }
}

export const authRepository = new AuthRepository();
