import { ErrorAlert } from '@/components/dhis2/ui/alert'
import { Skeleton } from '@/components/dhis2/ui/skeleton'
import { useOrgUnit, type OrgUnit } from '@/components/org-unit-switcher'
import { useDataEngine } from '@dhis2/app-runtime'
import { Column } from '@/frame/Column'
import i18n from '@dhis2/d2-i18n'
import { useQuery } from '@tanstack/react-query'
import { createContext, useContext, useId, type ReactNode } from 'react'
import { z } from 'zod'
import { clinicIds, isClinic } from './catalogue'

const ClinicContext = createContext<OrgUnit | null>(null)

/** The clinic chosen in the app bar; only pages under `ClinicGate` read it. */
export function useClinic() {
    const clinic = useContext(ClinicContext)
    if (clinic === null) {
        throw new Error('useClinic must be used inside ClinicGate')
    }
    return clinic
}

const clinicsSchema = z.object({
    organisationUnits: z.array(
        z.object({ id: z.string(), displayName: z.string(), path: z.string() })
    ),
})

function useOwnClinics() {
    const engine = useDataEngine()
    return useQuery({
        queryKey: ['walk-in', 'own-clinics'],
        queryFn: async ({ signal }) =>
            clinicsSchema.parse(
                (
                    await engine.query(
                        {
                            clinics: {
                                resource: 'organisationUnits',
                                params: {
                                    filter: `id:in:[${clinicIds.join(',')}]`,
                                    withinUserHierarchy: true,
                                    fields: 'id,displayName,path',
                                    order: 'displayName:asc',
                                    paging: false,
                                },
                            },
                        },
                        { signal }
                    )
                ).clinics
            ).organisationUnits,
        staleTime: Infinity,
    })
}

function ChooseClinic() {
    const headingId = useId()
    const { setOrgUnit } = useOrgUnit()
    const clinics = useOwnClinics()
    return (
        <section
            aria-labelledby={headingId}
            className="mx-auto flex max-w-md flex-col gap-4 rounded-dhis2-md border border-dhis2-border-strong bg-dhis2-background p-6"
        >
            <h1 id={headingId} className="m-0 text-lg font-semibold">
                {i18n.t('Choose a clinic')}
            </h1>
            {clinics.status === 'pending' ? (
                <Skeleton className="h-24 w-full" />
            ) : null}
            {clinics.status === 'error' ? (
                <ErrorAlert
                    title={i18n.t('Your clinics could not be loaded')}
                />
            ) : null}
            {clinics.data?.length === 0 ? (
                <p className="m-0 text-sm text-dhis2-muted-foreground">
                    {i18n.t('No clinic assigned')}
                </p>
            ) : null}
            {clinics.data !== undefined && clinics.data.length > 0 ? (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {clinics.data.map((clinic) => (
                        <li key={clinic.id}>
                            <button
                                type="button"
                                className="w-full cursor-pointer rounded-dhis2-md border border-dhis2-border-strong bg-dhis2-background px-4 py-3 text-start text-sm font-medium text-dhis2-foreground hover:border-dhis2-selected-strong hover:bg-dhis2-selected focus-visible:outline-3 focus-visible:outline-dhis2-ring"
                                onClick={() => setOrgUnit(clinic)}
                            >
                                {clinic.displayName}
                            </button>
                        </li>
                    ))}
                </ul>
            ) : null}
        </section>
    )
}

/** The one place that handles having no clinic yet, so pages below it always have one. */
export function ClinicGate({ children }: { children: ReactNode }) {
    const { orgUnit, status } = useOrgUnit()

    if (orgUnit !== undefined && isClinic(orgUnit.id)) {
        return (
            <ClinicContext.Provider value={orgUnit} key={orgUnit.id}>
                {children}
            </ClinicContext.Provider>
        )
    }
    if (status === 'pending') {
        return (
            <Column>
                <div aria-busy="true" className="min-h-40" />
            </Column>
        )
    }
    if (status === 'failed') {
        return (
            <Column>
                <ErrorAlert
                    title={i18n.t('Your clinics could not be loaded')}
                />
            </Column>
        )
    }
    if (status === 'none') {
        return (
            <Column>
                <p className="m-0 text-sm text-dhis2-muted-foreground">
                    {i18n.t(
                        'You are not assigned to a clinic. Ask your administrator for access.'
                    )}
                </p>
            </Column>
        )
    }
    return (
        <Column>
            <ChooseClinic />
        </Column>
    )
}
