import { describe, expect, it, vi } from 'vitest'
import { getDecision, listDecisions } from '../server/utils/decisions'
import { refusal } from '../server/utils/guard'
import { HubError, READ_TOOLS, createHubClient } from '../server/utils/hub-client'

const TOKEN = 'secret-token-123'
const target = { url: 'http://127.0.0.1:4310', apiKey: TOKEN }

const reply = (result: unknown) => new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result }))
const toolResult = (value: unknown) => reply({ content: [{ type: 'text', text: JSON.stringify(value) }] })

function fakeHub(value: unknown) {
  return vi.fn(async (_url: any, init: any) => {
    return JSON.parse(init.body).method === 'tools/call' ? toolResult(value) : reply({})
  })
}

describe('adapter', () => {
  it('allows exactly two read tools', () => {
    expect([...READ_TOOLS]).toEqual(['query_graph', 'get_node'])
  })

  it.each(['create_node', 'update_node', 'delete_node', 'link_nodes', 'create_collection_record'])(
    'refuses %s without contacting the hub',
    async (tool) => {
      const fetchImpl = fakeHub({})
      const call = createHubClient({ target, fetchImpl })
      await expect(call(tool as any, {})).rejects.toMatchObject({ status: 403 })
      expect(fetchImpl).not.toHaveBeenCalled()
    },
  )

  it('sends only allowlisted tools and a server-built query to loopback', async () => {
    const fetchImpl = fakeHub({ bindings: [], total: 0 })
    await listDecisions(createHubClient({ target, fetchImpl }))
    const calls = fetchImpl.mock.calls.map(([url, init]) => ({ url, body: JSON.parse(init.body), init }))
    expect(calls.every((c) => c.url === 'http://127.0.0.1:4310/mcp' && c.init.redirect === 'error')).toBe(true)
    const tool = calls.filter((c) => c.body.method === 'tools/call')
    expect(tool.map((c) => c.body.params.name)).toEqual(['query_graph'])
    expect(tool[0]!.body.params.arguments.query).toBe('find ?e where type = "Decision"')
  })

  it('never sends the token off this machine', async () => {
    const fetchImpl = fakeHub({})
    const call = createHubClient({ target: { url: 'http://example.com', apiKey: TOKEN }, fetchImpl })
    await expect(call('get_node', { id: 'decision:a' })).rejects.toThrow('loopback')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it.each([
    ['network error', async () => Promise.reject(new Error(`boom ${TOKEN}`))],
    ['http error', async () => new Response(`bad ${TOKEN}`, { status: 401 })],
    ['rpc error', async () => new Response(JSON.stringify({ error: { message: TOKEN } }))],
    ['garbage', async () => new Response(TOKEN)],
  ])('keeps hub detail and token out of errors: %s', async (_name, impl) => {
    const call = createHubClient({ target, fetchImpl: impl as any })
    const err = await call('get_node', { id: 'decision:a' }).catch((e) => e)
    expect(err).toBeInstanceOf(HubError)
    expect(`${err.message} ${err.stack} ${JSON.stringify(err)}`).not.toContain(TOKEN)
  })

  it.each([
    ['Not found: decision:a', 404],
    [`kaboom ${TOKEN}`, 502],
  ])('maps tool error %j to %i', async (text, status) => {
    const fetchImpl = vi.fn(async () => reply({ isError: true, content: [{ type: 'text', text }] }))
    const err = await createHubClient({ target, fetchImpl })('get_node', { id: 'decision:a' }).catch((e) => e)
    expect(err.status).toBe(status)
    expect(err.message).not.toContain(TOKEN)
  })

  it('fails when unconfigured instead of falling back', async () => {
    await expect(listDecisions(createHubClient({ target: null }))).rejects.toMatchObject({ status: 503 })
  })

  it('returns summary fields only, newest first, and reports truncation', async () => {
    const call = async () => ({
      bindings: [
        { id: 'decision:old', createdAt: '2026-01-01', input: 'private' },
        { id: 'decision:new', createdAt: '2026-02-01', input: 'private' },
      ],
      total: 5,
      truncated: true,
    })
    const out = await listDecisions(call)
    expect(out.rows.map((r) => r.id)).toEqual(['decision:new', 'decision:old'])
    expect(JSON.stringify(out)).not.toContain('private')
    expect(out).toMatchObject({ total: 5, truncated: true })
  })

  it.each([undefined, '', 'gmail:abc', 'decision:', 'decision:a" or 1', ['decision:a']])(
    'rejects id %j before calling the hub',
    async (id) => {
      const call = vi.fn()
      await expect(getDecision(call, id)).rejects.toMatchObject({ status: 400 })
      expect(call).not.toHaveBeenCalled()
    },
  )

  it('hides records that are not decisions', async () => {
    await expect(getDecision(async () => ({ type: 'GmailMessage' }), 'decision:a')).rejects.toMatchObject({
      status: 404,
    })
  })
})

describe('guard', () => {
  const ok = { method: 'GET', path: '/api/hub/decisions', host: '127.0.0.1:1415', remoteAddress: '127.0.0.1' }

  it('lets the two read routes and pages through', () => {
    expect(refusal(ok)).toBeNull()
    expect(refusal({ ...ok, path: '/api/hub/decision?id=decision:a' })).toBeNull()
    expect(refusal({ ...ok, path: '/decision?id=decision:a' })).toBeNull()
  })

  it.each([
    '/api/graph/mutate',
    '/api/graph/purge',
    '/api/graph/backfill-links',
    '/api/integrations/gmail/sync',
    '/api/trellis/entities',
    '/API/graph/mutate',
    '//api/graph/mutate',
    '/%61pi/graph/mutate',
    '/api/hub/decisions/../../graph/mutate',
    '/api',
  ])('refuses %s', (path) => {
    expect(refusal({ ...ok, path })).not.toBeNull()
  })

  it('refuses writes on allowed routes', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) expect(refusal({ ...ok, method })).not.toBeNull()
  })

  it.each([
    { host: 'evil.example' },
    { host: '127.0.0.1.evil.example' },
    { host: undefined },
    { origin: 'http://evil.example' },
    { origin: 'null' },
    { origin: 'http://localhost:9999' },
    { fetchSite: 'cross-site' },
    { remoteAddress: '192.168.1.20' },
  ])('refuses %j', (override) => {
    expect(refusal({ ...ok, ...override })).not.toBeNull()
  })
})
