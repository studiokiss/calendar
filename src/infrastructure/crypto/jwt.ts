import jwt, { type JwtPayload } from 'jsonwebtoken';
import { config } from '../config/index.js';

export interface TokenPayload {
  sub: string;
  type: 'access' | 'refresh';
  iat?: number;
  exp?: number;
}

export function signToken(payload: Omit<TokenPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
}

export function verifyToken(token: string): TokenPayload {
  const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;

  if (!decoded.sub || !decoded.type) {
    throw new Error('Invalid token payload');
  }

  return decoded as TokenPayload;
}

export function decodeToken(token: string): TokenPayload | null {
  const decoded = jwt.decode(token) as JwtPayload | null;

  if (!decoded?.sub || !decoded.type) {
    return null;
  }

  return decoded as TokenPayload;
}
