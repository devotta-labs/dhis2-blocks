import { z } from 'zod'
import { parseDhis2Calendar } from '@/components/dhis2-value-display'
import type { Dhis2Calendar } from '@/components/dhis2-value-display'

/** A programme's name and its stages' names, by id. */
export interface DueProgramNames {
    name: string
    stages: ReadonlyMap<string, string>
}

export const ProgramNamesResponseSchema = z
    .object({
        programs: z.array(
            z.object({
                id: z.string(),
                displayName: z.string(),
                programStages: z
                    .array(
                        z.object({ id: z.string(), displayName: z.string() })
                    )
                    .nullish(),
            })
        ),
    })
    .transform(
        ({ programs }): ReadonlyMap<string, DueProgramNames> =>
            new Map(
                programs.map((program) => [
                    program.id,
                    {
                        name: program.displayName,
                        stages: new Map(
                            (program.programStages ?? []).map((stage) => [
                                stage.id,
                                stage.displayName,
                            ])
                        ),
                    },
                ])
            )
    )

export const CalendarResponseSchema = z
    .object({ calendar: z.string().nullish() })
    .transform((info): Dhis2Calendar => parseDhis2Calendar(info.calendar))
