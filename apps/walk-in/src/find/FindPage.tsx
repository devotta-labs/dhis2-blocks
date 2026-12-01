import { attributeIds, programId } from '@/clinic/catalogue'
import { useFormatAge } from '@/clinic/dates'
import { buttonVariants } from '@/components/dhis2/ui/button'
import {
    FinderEmpty,
    FinderError,
    FinderField,
    FinderForm,
    FinderHint,
    FinderItem,
    FinderList,
    FinderPagination,
    FinderProvider,
    FinderResults,
    FinderSearching,
    FinderSubmit,
    FinderTooMany,
    FinderValue,
    useFinderForm,
    useFinderPerson,
    useFinderResults,
    type FinderValues,
} from '@/components/tracked-entity-finder'
import { Page } from '@/frame/Page'
import { paths } from '@/paths'
import i18n from '@dhis2/d2-i18n'
import { useStore } from '@tanstack/react-form'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SeenRecently } from './SeenRecently'

const A = attributeIds

const textOf = (values: FinderValues, attribute: string) => {
    const value = values[attribute]
    if (value?.kind === 'text') return value.text.trim()
    if (value?.kind === 'date') return value.date ?? ''
    return ''
}

const registerParams = (values: FinderValues) => {
    const params = new URLSearchParams()
    for (const [key, attribute] of [
        ['name', A.LAST_NAME],
        ['dob', A.DOB],
        ['phone', A.PHONE],
    ] as const) {
        const value = textOf(values, attribute)
        if (value !== '') params.set(key, value)
    }
    return params
}

function ReportValues({
    onValues,
}: {
    onValues: (values: FinderValues) => void
}) {
    const form = useFinderForm()
    const values = useStore(form.store, (state) => state.values)
    useEffect(() => onValues(values), [values, onValues])
    return null
}

function OpenOnlyMatch() {
    const { status, people, page, hasNext, select } = useFinderResults()
    const only = status === 'results' && page === 1 && !hasNext
    const person = only && people.length === 1 ? people[0] : undefined
    const opened = useRef(false)
    useEffect(() => {
        if (person !== undefined && !opened.current) {
            opened.current = true
            select(person)
        }
    }, [person, select])
    return null
}

function PersonRow() {
    const person = useFinderPerson()
    const formatAge = useFormatAge()
    const age = formatAge(person.attributes[A.DOB])
    return (
        <FinderItem className="flex flex-col gap-1 rounded-dhis2-md border-dhis2-border-strong px-4 py-3 hover:border-dhis2-selected-strong hover:bg-dhis2-selected">
            <span className="text-base font-medium text-dhis2-foreground">
                <FinderValue attribute={A.FIRST_NAME} />{' '}
                <FinderValue attribute={A.LAST_NAME} />
            </span>
            <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-dhis2-muted-foreground">
                {age === '' ? null : <span>{age}</span>}
                <FinderValue attribute={A.SEX} />
                <FinderValue
                    attribute={A.CLINIC_NUMBER}
                    className="tabular-nums"
                />
                <FinderValue attribute={A.VILLAGE} />
            </span>
        </FinderItem>
    )
}

/** The person in front of the clinician: by clinic number, else by last name with a date of birth or phone. One match opens her page. */
export function FindPage() {
    const navigate = useNavigate()
    const [typed, setTyped] = useState<FinderValues>({})
    const numberId = useId()
    const nameId = useId()
    return (
        <Page title={i18n.t('Find a person')}>
            <FinderProvider
                program={programId}
                onSelect={(person) =>
                    navigate(paths.person(person.trackedEntity))
                }
            >
                <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                    <section
                        aria-labelledby={numberId}
                        className="rounded-dhis2-md border border-dhis2-border-strong bg-dhis2-background p-4"
                    >
                        <h2
                            id={numberId}
                            className="m-0 mb-3 text-base font-semibold"
                        >
                            {i18n.t('By clinic number')}
                        </h2>
                        <FinderForm>
                            <FinderField attribute={A.CLINIC_NUMBER} />
                            <div>
                                <FinderSubmit>{i18n.t('Find')}</FinderSubmit>
                            </div>
                        </FinderForm>
                    </section>
                    <section
                        aria-labelledby={nameId}
                        className="rounded-dhis2-md border border-dhis2-border-strong bg-dhis2-background p-4"
                    >
                        <h2
                            id={nameId}
                            className="m-0 mb-3 text-base font-semibold"
                        >
                            {i18n.t('By name')}
                        </h2>
                        <FinderForm>
                            <div className="grid gap-3 sm:grid-cols-3">
                                <FinderField attribute={A.LAST_NAME} />
                                <FinderField attribute={A.DOB} />
                                <FinderField attribute={A.PHONE} />
                            </div>
                            <FinderHint />
                            <div>
                                <FinderSubmit variant="secondary">
                                    {i18n.t('Find')}
                                </FinderSubmit>
                            </div>
                            <ReportValues onValues={setTyped} />
                        </FinderForm>
                    </section>
                </div>
                <FinderResults aria-live="polite">
                    <FinderSearching />
                    <FinderEmpty className="flex flex-wrap items-center gap-3 rounded-dhis2-md border border-dhis2-border-strong bg-dhis2-background p-4">
                        <span>{i18n.t('No one found')}</span>
                        <Link
                            to={paths.register(registerParams(typed))}
                            className={buttonVariants({ variant: 'default' })}
                        >
                            {i18n.t('Register a new person')}
                        </Link>
                    </FinderEmpty>
                    <FinderTooMany />
                    <FinderError />
                    <FinderList>
                        <PersonRow />
                    </FinderList>
                    <FinderPagination />
                </FinderResults>
                <OpenOnlyMatch />
            </FinderProvider>
            <SeenRecently />
        </Page>
    )
}
