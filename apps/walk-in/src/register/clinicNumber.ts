import { clinicCode } from '@/clinic/catalogue'
import type { useDataEngine } from '@dhis2/app-runtime'
import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'

type Engine = ReturnType<typeof useDataEngine>

const generatedSchema = z.looseObject({ value: z.string().min(1) })

/** A clinic number DHIS2 reserves for the clinic, from the attribute's pattern and the clinic's code. Read once per form and never kept, so each registration has its own. */
export const clinicNumberOptions = (
    engine: Engine,
    clinic: string,
    attribute: string
) =>
    queryOptions({
        queryKey: ['walk-in', 'clinic-number', clinic],
        queryFn: async ({ signal }) => {
            const code = clinicCode(clinic)
            if (code === undefined) {
                throw new Error('The clinic has no code to number from.')
            }
            const answer = await engine.query(
                {
                    number: {
                        resource: `trackedEntityAttributes/${attribute}/generate`,
                        params: { ORG_UNIT_CODE: code },
                    },
                },
                { signal }
            )
            return generatedSchema.parse(answer.number).value
        },
        staleTime: Infinity,
        gcTime: 0,
    })
