import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

export const authRoleSchema = z.enum(['admin', 'viewer']);
export type AuthRole = z.infer<typeof authRoleSchema>;

const claimsSchema = z.object({
  sub: z.string().min(1),
  role: authRoleSchema,
  iat: z.number().int().positive(),
  exp: z.number().int().positive(),
  iss: z.literal('cpat-api'),
  aud: z.literal('cpat-web'),
});

const ephemeralDevelopmentSecret = randomBytes(32);
const tokenLifetimeSeconds = { admin: 8 * 60 * 60, viewer: 30 * 60 } as const;
const defaultCredentialValues = new Set([
  'admin',
  'administrator',
  'admin123',
  'test-admin',
  'test-password',
  'password',
  'password123',
  'demo',
  'demo123',
  'demo-admin',
  'demo-password',
  'example',
  'example-password',
  'change_me_admin_username',
  'change_me_strong_admin_password',
  'your-admin-username',
  'your-admin-password',
]);

const isExampleValue = (value: string): boolean => {
  const normalized = value.trim().toLowerCase();
  return (
    defaultCredentialValues.has(normalized) ||
    normalized.startsWith('change_me') ||
    normalized.startsWith('your-')
  );
};

export function assertProductionEnvironment(environment: NodeJS.ProcessEnv = process.env): void {
  if (environment.NODE_ENV !== 'production') return;

  const jwtSecret = environment.JWT_SECRET;
  if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32 || isExampleValue(jwtSecret)) {
    throw new Error('Production requires a non-example JWT_SECRET of at least 32 bytes.');
  }

  for (const name of ['ADMIN_USERNAME', 'ADMIN_PASSWORD'] as const) {
    const value = environment[name];
    if (!value || isExampleValue(value)) {
      throw new Error(`Production requires a non-default ${name}.`);
    }
  }
}

function signingSecret(): Buffer {
  const configured = process.env.JWT_SECRET;
  if (configured && Buffer.byteLength(configured) >= 32) return Buffer.from(configured);
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured with at least 32 bytes in production.');
  }
  return ephemeralDevelopmentSecret;
}

function base64Url(value: Buffer | string): string {
  return Buffer.from(value).toString('base64url');
}

export function issueAccessToken(
  role: AuthRole,
  expiresInSeconds = tokenLifetimeSeconds[role],
  subject: string = role,
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({
      sub: subject,
      role,
      iat: now,
      exp: now + expiresInSeconds,
      iss: 'cpat-api',
      aud: 'cpat-web',
    }),
  );
  const signingInput = `${header}.${payload}`;
  const signature = createHmac('sha256', signingSecret()).update(signingInput).digest();
  return `${signingInput}.${base64Url(signature)}`;
}

export function verifyAccessToken(token: string): z.infer<typeof claimsSchema> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0]!, 'base64url').toString('utf8')) as unknown;
    if (
      typeof header !== 'object' ||
      header === null ||
      !('alg' in header) ||
      header.alg !== 'HS256' ||
      !('typ' in header) ||
      header.typ !== 'JWT'
    ) {
      return null;
    }

    const signingInput = `${parts[0]}.${parts[1]}`;
    const expected = createHmac('sha256', signingSecret()).update(signingInput).digest();
    const provided = Buffer.from(parts[2]!, 'base64url');
    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;

    const payload = claimsSchema.safeParse(
      JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8')) as unknown,
    );
    if (!payload.success || payload.data.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload.data;
  } catch {
    return null;
  }
}

function bearerToken(req: Request): string | null {
  const value = req.get('authorization');
  if (!value) return null;
  const match = /^Bearer ([^\s]+)$/i.exec(value);
  return match?.[1] ?? '';
}

export function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const token = bearerToken(req);
  if (token === null) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (!token) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  let claims: z.infer<typeof claimsSchema> | null;
  try {
    claims = verifyAccessToken(token);
  } catch (error) {
    console.error('Authentication is unavailable.', error);
    res.status(503).json({ error: 'Authentication is unavailable.' });
    return;
  }

  if (!claims) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  res.locals.auth = claims;
  next();
}

export function requireViewerOrAdmin(req: Request, res: Response, next: NextFunction): void {
  authenticate(req, res, () => {
    next();
  });
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  authenticate(req, res, () => {
    const claims = res.locals.auth as z.infer<typeof claimsSchema> | undefined;
    if (claims?.role !== 'admin') {
      res.status(403).json({ error: 'Read-only demo' });
      return;
    }
    next();
  });
}

export function authorizePublicWrite(req: Request, res: Response, next: NextFunction): void {
  const token = bearerToken(req);
  if (token === null) {
    next();
    return;
  }
  if (!token) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  let claims: z.infer<typeof claimsSchema> | null;
  try {
    claims = verifyAccessToken(token);
  } catch (error) {
    console.error('Authentication is unavailable.', error);
    res.status(503).json({ error: 'Authentication is unavailable.' });
    return;
  }
  if (!claims) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }
  if (claims.role === 'viewer') {
    res.status(403).json({ error: 'Read-only demo' });
    return;
  }

  res.locals.auth = claims;
  next();
}

export function safeCredentialMatch(provided: string, expected: string | undefined): boolean {
  if (!expected) return false;
  const providedBytes = Buffer.from(provided);
  const expectedBytes = Buffer.from(expected);
  const comparisonLength = Math.max(providedBytes.length, expectedBytes.length, 1);
  const paddedProvided = Buffer.alloc(comparisonLength);
  const paddedExpected = Buffer.alloc(comparisonLength);
  providedBytes.copy(paddedProvided);
  expectedBytes.copy(paddedExpected);
  const matches = timingSafeEqual(paddedProvided, paddedExpected);
  return matches && providedBytes.length === expectedBytes.length;
}
