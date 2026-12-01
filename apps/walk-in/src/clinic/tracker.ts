import { useDataEngine } from '@dhis2/app-runtime'
import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

/** What a tracker import gives back: done, or refused with the reasons it lists. */
export type ImportResult = { ok: true } | { ok: false; reasons: string[] }

const reportSchema = z.looseObject({
    status: z.string().optional(),
    validationReport: z
        .looseObject({
            errorReports: z
                .array(z.looseObject({ message: z.string() }))
                .optional(),
        })
        .optional(),
})

const reasonsIn = (report: z.infer<typeof reportSchema> | undefined) =>
    report?.validationReport?.errorReports?.map(({ message }) => message)

const errorDetails = z.looseObject({ details: z.unknown() })

/** Sends one tracker import, all or nothing, and reads its answer; on success everything loaded is asked for again. */
export const useTrackerImport = () => {
    const engine = useDataEngine()
    const queryClient = useQueryClient()
    return async (data: { trackedEntities: unknown[] }) => {
        try {
            const answer = await engine.mutate({
                resource: 'tracker',
                type: 'create',
                params: {
                    async: false,
                    importStrategy: 'CREATE',
                    atomicMode: 'ALL',
                },
                data,
            })
            const report = reportSchema.safeParse(answer).data
            if (report?.status === 'ERROR') {
                return {
                    ok: false,
                    reasons: reasonsIn(report) ?? [],
                } satisfies ImportResult
            }
        } catch (error) {
            const details = errorDetails.safeParse(error).data?.details
            const message = error instanceof Error ? error.message : ''
            return {
                ok: false,
                reasons:
                    reasonsIn(reportSchema.safeParse(details).data) ??
                    (message === '' ? [] : [message]),
            } satisfies ImportResult
        }
        void queryClient.invalidateQueries()
        return { ok: true } satisfies ImportResult
    }
}
