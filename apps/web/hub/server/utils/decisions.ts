import { HubError, createHubClient, type ReadTool } from './hub-client'

export const PAGE_LIMIT = 1000
const DECISION_ID = /^decision:[A-Za-z0-9._:-]{1,200}$/

export interface DecisionRow {
  id: string
  title: string
  toolName: string
  createdBy: string
  createdAt: string
}

type Call = (tool: ReadTool, args: Record<string, unknown>) => Promise<unknown>

const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** Summary fields only: tool inputs stay on the server until a record is opened. */
export async function listDecisions(call: Call) {
  const res = (await call('query_graph', {
    query: 'find ?e where type = "Decision"',
    limit: PAGE_LIMIT,
  })) as { bindings?: Record<string, unknown>[]; total?: number; truncated?: boolean }
  if (!Array.isArray(res?.bindings)) throw new HubError('Hub sent an unexpected list shape', 502)
  const rows: DecisionRow[] = res.bindings.map((b) => ({
    id: str(b.id),
    title: str(b.title),
    toolName: str(b.toolName),
    createdBy: str(b.createdBy),
    createdAt: str(b.createdAt),
  }))
  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return { rows, total: res.total ?? rows.length, truncated: Boolean(res.truncated) }
}

/** Restricted to Decision records so this app cannot be used to read mail etc. */
export async function getDecision(call: Call, id: unknown) {
  if (typeof id !== 'string' || !DECISION_ID.test(id)) throw new HubError('Invalid decision id', 400)
  const node = (await call('get_node', { id })) as Record<string, unknown> | null
  if (!node || node.type !== 'Decision') throw new HubError('Decision not found', 404)
  return node
}

export const hubCall: Call = createHubClient()
