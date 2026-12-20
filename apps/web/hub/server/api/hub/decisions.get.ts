import { hubCall, listDecisions } from '../../utils/decisions'
import { respond } from '../../utils/respond'

export default defineEventHandler(() => respond(() => listDecisions(hubCall)))
