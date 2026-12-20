/** Request policy for the hub-readonly app: loopback only, deny by default. */

export const ALLOWED_API = new Set(['/api/hub/decisions', '/api/hub/decision'])

const LOOPBACK_HOST = /^(127\.0\.0\.1|localhost|\[::1\])(:\d{1,5})?$/
const LOOPBACK_ADDR = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

export interface GuardInput {
  method: string
  /** Request path, query string included or not. */
  path: string
  host?: string
  origin?: string
  fetchSite?: string
  remoteAddress?: string
}

/** Returns why a request is refused, or null to let it through. */
export function refusal(req: GuardInput): string | null {
  if (req.remoteAddress !== undefined && !LOOPBACK_ADDR.has(req.remoteAddress)) return 'non-loopback client'
  if (!req.host || !LOOPBACK_HOST.test(req.host)) return 'non-loopback host'
  if (req.origin !== undefined && req.origin !== `http://${req.host}`) return 'foreign origin'
  if (req.fetchSite === 'cross-site') return 'cross-site request'

  let pathname: string
  try {
    pathname = decodeURIComponent(req.path.split('?')[0]!).toLowerCase()
  } catch {
    return 'malformed path'
  }
  pathname = pathname.replace(/\/{2,}/g, '/')
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    if (!ALLOWED_API.has(pathname)) return 'route not allowed'
    if (req.method !== 'GET') return 'method not allowed'
  }
  return null
}
