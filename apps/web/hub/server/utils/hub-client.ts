/**
 * Read-only client for the machine hub's `/mcp` endpoint (turtleos ADR 0034).
 *
 * The Bearer token may be write-capable, so read-only is enforced HERE: only the
 * tools in READ_TOOLS are ever sent, and callers pass validated values, never
 * raw query text. Server-side only.
 */
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const READ_TOOLS = ['query_graph', 'get_node'] as const
export type ReadTool = (typeof READ_TOOLS)[number]

export interface HubTarget {
  url: string
  apiKey?: string
}

/** Carries a fixed, safe message. Never put hub responses or tokens in it. */
export class HubError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'HubError'
  }
}

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]'])

/** Same resolution order as turtle-graphd's resolveHub. */
export function resolveHub(env: Record<string, string | undefined> = process.env): HubTarget | null {
  if (env.TRELLIS_HUB_URL) return { url: env.TRELLIS_HUB_URL, apiKey: env.TRELLIS_HUB_API_KEY }
  const dataHome = env.XDG_DATA_HOME || join(homedir(), '.local', 'share')
  const dir = env.TRELLIS_HUB_DIR || join(dataHome, 'trellis', 'hub')
  try {
    const cfg = JSON.parse(readFileSync(join(dir, '.trellis-db.json'), 'utf8'))
    const url = cfg.url ?? (cfg.port ? `http://127.0.0.1:${cfg.port}` : null)
    return url ? { url, apiKey: cfg.apiKey } : null
  } catch {
    return null
  }
}

/** The token is only ever sent to this machine. */
function endpoint(target: HubTarget): string {
  let url: URL
  try {
    url = new URL(target.url)
  } catch {
    throw new HubError('Hub URL is invalid', 500)
  }
  if (!LOOPBACK.has(url.hostname)) throw new HubError('Hub URL must be a loopback address', 500)
  return `${url.origin}/mcp`
}

function parsePayload(raw: string): any {
  const text = raw.trim()
  if (text.startsWith('event:') || text.startsWith('data:')) {
    const last = text
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .at(-1)
    return JSON.parse(last ? last.slice(5) : '')
  }
  return JSON.parse(text)
}

export function createHubClient(
  opts: { target?: HubTarget | null; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
) {
  const fetchImpl = opts.fetchImpl ?? fetch
  let sessionId: string | null = null
  let initialized = false
  let counter = 0

  async function post(target: HubTarget, body: Record<string, unknown>): Promise<string> {
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    }
    if (target.apiKey) headers.authorization = `Bearer ${target.apiKey}`
    if (sessionId) headers['mcp-session-id'] = sessionId
    const url = endpoint(target)
    let res: Response
    let text: string
    try {
      res = await fetchImpl(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
      })
      text = await res.text()
    } catch {
      throw new HubError('Hub is unreachable', 502)
    }
    if (!res.ok) {
      // A restarted hub forgets sessions; start over on the next request.
      initialized = false
      sessionId = null
      throw new HubError(`Hub returned HTTP ${res.status}`, 502)
    }
    sessionId = res.headers.get('mcp-session-id') ?? sessionId
    return text
  }

  async function rpc(target: HubTarget, method: string, params: Record<string, unknown>): Promise<any> {
    const text = await post(target, { jsonrpc: '2.0', id: ++counter, method, params })
    let payload: any
    try {
      payload = parsePayload(text)
    } catch {
      throw new HubError('Hub sent an unreadable response', 502)
    }
    if (payload?.error) throw new HubError('Hub rejected the request', 502)
    return payload?.result
  }

  return async function callTool(tool: ReadTool, args: Record<string, unknown>): Promise<unknown> {
    if (!(READ_TOOLS as readonly string[]).includes(tool)) {
      throw new HubError('Tool is not allowed in read-only mode', 403)
    }
    const target = opts.target !== undefined ? opts.target : resolveHub()
    if (!target) throw new HubError('Hub is not configured', 503)

    if (!initialized) {
      await rpc(target, 'initialize', {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'trellis-client-hub-readonly', version: '0.1.0' },
      })
      initialized = true
      if (sessionId) await post(target, { jsonrpc: '2.0', method: 'notifications/initialized' }).catch(() => {})
    }

    const result = await rpc(target, 'tools/call', { name: tool, arguments: args })
    if (result?.isError) {
      // The hub's text is only classified, never forwarded.
      if (String(result.content?.[0]?.text).startsWith('Not found:')) throw new HubError('Record not found', 404)
      throw new HubError('Hub could not answer the request', 502)
    }
    try {
      return JSON.parse(result.content[0].text)
    } catch {
      throw new HubError('Hub sent an unreadable result', 502)
    }
  }
}
