import type { CookieOptions } from 'express'

export const cookieSettings: CookieOptions = {
  httpOnly: true, // Browser JavaScript cannot access HTTP-only cookies.
  secure: !['test', 'development'].includes(process.env.NODE_ENV),
  // Chrome rejects secure cookies on http://localhost.
  sameSite: 'lax',
  // Explicit lax behavior protects older browsers with weaker defaults.
}
