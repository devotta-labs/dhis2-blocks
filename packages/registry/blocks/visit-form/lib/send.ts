import { z } from 'zod'
import { reportIn } from '@/components/event-form'
import type { ImportReport } from '@/components/event-form'
import type { VisitImportBody } from './payload'

export type VisitSent =
    | { ok: true }
    | { ok: false; reason?: string; report?: ImportReport }

const json = z.json().catch(null)

type Json = z.infer<ReturnType<typeof z.json>>

/** Sends the visit as one tracker import. */
export const sendVisit = async (
    mutate: (body: VisitImportBody) => Promise<Json>,
    body: VisitImportBody
): Promise<VisitSent> => {
    try {
        const report = reportIn(json.parse(await mutate(body)))
        return report?.status === 'ERROR' ? { ok: false, report } : { ok: true }
    } catch (error) {
        // A refused import is an error whose details are the import report.
        const report =
            error instanceof Error && 'details' in error
                ? reportIn(json.parse(error.details))
                : undefined
        return report === undefined
            ? {
                  ok: false,
                  reason: error instanceof Error ? error.message : undefined,
              }
            : { ok: false, report }
    }
}
