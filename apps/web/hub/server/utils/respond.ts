import { HubError } from './hub-client'

/** Only HubError messages reach the browser. No fallback data, ever. */
export async function respond<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (err) {
    const known = err instanceof HubError
    throw createError({
      statusCode: known ? err.status : 500,
      statusMessage: known ? err.message : 'Unexpected adapter error',
    })
  }
}
