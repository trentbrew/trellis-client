import { getDecision, hubCall } from '../../utils/decisions'
import { respond } from '../../utils/respond'

export default defineEventHandler((event) => respond(() => getDecision(hubCall, getQuery(event).id)))
