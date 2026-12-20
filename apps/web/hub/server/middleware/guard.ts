import { refusal } from '../utils/guard'

export default defineEventHandler((event) => {
  const reason = refusal({
    method: event.method,
    path: event.path,
    host: getRequestHeader(event, 'host'),
    origin: getRequestHeader(event, 'origin'),
    fetchSite: getRequestHeader(event, 'sec-fetch-site'),
    remoteAddress: event.node.req.socket.remoteAddress,
  })
  if (reason) throw createError({ statusCode: 403, statusMessage: `Refused: ${reason}` })
})
