import { attributeIds, programId } from '@/clinic/catalogue'
import { useClinic } from '@/clinic/ClinicGate'
import { useFormatAge, useFormatDay } from '@/clinic/dates'
import { ErrorAlert } from '@/components/dhis2/ui/alert'
import { Skeleton } from '@/components/dhis2/ui/skeleton'
import { storedDay } from '@/components/dhis2-value-display'
import { paths } from '@/paths'
import { useDataEngine } from '@dhis2/app-runtime'
import i18n from '@dhis2/d2-i18n'
import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { Link } from 'react-router-dom'
import { z } from 'zod'

const A = attributeIds
const LIMIT = 10

const eventsSchema = z.object({
    events: z.array(
        z.object({
            trackedEntity: z.string().optional(),
            occurredAt: z.string().optional(),
        })
    ),
})

const peopleSchema = z.object({
    trackedEntities: z.array(
        z.object({
            trackedEntity: z.string(),
            attributes: z
                .array(z.object({ attribute: z.string(), value: z.string() }))
                .default([]),
        })
    ),
})

function useSeenRecently(clinic: string) {
    const engine = useDataEngine()
    return useQuery({
        queryKey: ['walk-in', 'seen-recently', clinic],
        queryFn: async ({ signal }) => {
            const answer = await engine.query(
                {
                    events: {
                        resource: 'tracker/events',
                        params: {
                            program: programId,
                            orgUnit: clinic,
                            order: 'occurredAt:desc,createdAt:desc',
                            pageSize: 100,
                            fields: 'trackedEntity,occurredAt',
                        },
                    },
                },
                { signal }
            )
            const seen = new Map<string, string>()
            for (const event of eventsSchema.parse(answer.events).events) {
                const day = storedDay(event.occurredAt ?? '')
                if (
                    event.trackedEntity === undefined ||
                    day === undefined ||
                    seen.has(event.trackedEntity)
                ) {
                    continue
                }
                seen.set(event.trackedEntity, day)
                if (seen.size === LIMIT) break
            }
            if (seen.size === 0) return []
            const people = await engine.query(
                {
                    people: {
                        resource: 'tracker/trackedEntities',
                        params: {
                            program: programId,
                            trackedEntities: [...seen.keys()].join(','),
                            fields: 'trackedEntity,attributes[attribute,value]',
                            pageSize: LIMIT,
                        },
                    },
                },
                { signal }
            )
            const byId = new Map(
                peopleSchema
                    .parse(people.people)
                    .trackedEntities.map(({ trackedEntity, attributes }) => [
                        trackedEntity,
                        Object.fromEntries(
                            attributes.map(({ attribute, value }) => [
                                attribute,
                                value,
                            ])
                        ),
                    ])
            )
            return [...seen].map(([id, day]) => ({
                id,
                day,
                attributes: byId.get(id) ?? {},
            }))
        },
    })
}

export function SeenRecently() {
    const headingId = useId()
    const clinic = useClinic()
    const seen = useSeenRecently(clinic.id)
    const formatDay = useFormatDay()
    const formatAge = useFormatAge()

    const content = () => {
        if (seen.status === 'pending') {
            return <Skeleton className="h-32 w-full" />
        }
        if (seen.status === 'error') {
            return <ErrorAlert title={i18n.t('The list could not be loaded')} />
        }
        if (seen.data.length === 0) {
            return (
                <p className="m-0 text-sm text-dhis2-muted-foreground">
                    {i18n.t('No one seen here yet')}
                </p>
            )
        }
        return (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {seen.data.map(({ id, day, attributes }) => {
                    const name = [
                        attributes[A.FIRST_NAME],
                        attributes[A.LAST_NAME],
                    ]
                        .filter(Boolean)
                        .join(' ')
                    const age = formatAge(attributes[A.DOB])
                    return (
                        <li key={id}>
                            <Link
                                to={paths.person(id)}
                                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-dhis2-md border border-dhis2-border-strong bg-dhis2-background px-4 py-3 text-dhis2-foreground no-underline hover:border-dhis2-selected-strong hover:bg-dhis2-selected focus-visible:outline-3 focus-visible:outline-dhis2-ring"
                            >
                                <span className="flex flex-wrap items-baseline gap-x-3">
                                    <span className="font-medium">
                                        {name === ''
                                            ? i18n.t('Name not recorded')
                                            : name}
                                    </span>
                                    <span className="text-sm text-dhis2-muted-foreground tabular-nums">
                                        {[age, attributes[A.CLINIC_NUMBER]]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </span>
                                </span>
                                <span className="text-sm text-dhis2-muted-foreground">
                                    {formatDay(day)}
                                </span>
                            </Link>
                        </li>
                    )
                })}
            </ul>
        )
    }

    return (
        <section aria-labelledby={headingId} className="flex flex-col gap-3">
            <h2 id={headingId} className="m-0 text-lg font-semibold">
                {i18n.t('Seen recently')}
            </h2>
            {content()}
        </section>
    )
}
