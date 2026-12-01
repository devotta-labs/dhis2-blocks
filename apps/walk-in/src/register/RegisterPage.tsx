import {
    ATTRIBUTES,
    attributeField,
    attributeId,
    attributeIds,
    personTypeId,
    programId,
} from '@/clinic/catalogue'
import { useClinic } from '@/clinic/ClinicGate'
import { useTrackerImport } from '@/clinic/tracker'
import { useValueSettings } from '@/clinic/useValueSettings'
import { Button, buttonVariants } from '@/components/dhis2/ui/button'
import { ValueInput, type EditorProblem } from '@/components/dhis2-value-input'
import { todayIso } from '@/components/dhis2-value-types'
import { generateUid } from '@/components/event-form'
import { ImportProblem } from '@/frame/ImportProblem'
import { LeaveGuard } from '@/frame/LeaveGuard'
import { Page } from '@/frame/Page'
import { paths } from '@/paths'
import i18n from '@dhis2/d2-i18n'
import { useQuery } from '@tanstack/react-query'
import { useId, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { clinicNumberOptions } from './clinicNumber'
import { useDataEngine } from '@dhis2/app-runtime'

type Values = Readonly<Record<string, string | null>>

const A = attributeIds

const ASKED = ATTRIBUTES.filter((attribute) => attribute.generated !== true)

const filled = (value: string | null | undefined): value is string =>
    value !== null && value !== undefined && value.trim() !== ''

const valuesFrom = (params: URLSearchParams) =>
    Object.fromEntries(
        (
            [
                ['name', A.LAST_NAME],
                ['dob', A.DOB],
                ['phone', A.PHONE],
            ] as const
        ).flatMap(([key, attribute]) => {
            const value = params.get(key)?.trim() ?? ''
            return value === '' ? [] : [[attribute, value]]
        })
    )

function ClinicNumber({
    number,
    failed,
}: {
    number: string | undefined
    failed: boolean
}) {
    const labelId = useId()
    return (
        <section
            aria-labelledby={labelId}
            className="flex flex-col gap-1 rounded-dhis2-md border border-dhis2-border-strong bg-dhis2-background p-4"
        >
            <span id={labelId} className="text-sm text-dhis2-muted-foreground">
                {i18n.t('Clinic number')}
            </span>
            {failed ? (
                <p role="alert" className="m-0 text-sm text-dhis2-destructive">
                    {i18n.t('The clinic number could not be made')}
                </p>
            ) : (
                <span
                    className="text-2xl font-medium tabular-nums"
                    aria-busy={number === undefined}
                >
                    {number ?? '…'}
                </span>
            )}
        </section>
    )
}

/** A person the clinic has never seen: her details, then one import of her and her enrolment in Clinic care here, enrolled today. */
export function RegisterPage() {
    const settings = useValueSettings()
    const engine = useDataEngine()
    const clinic = useClinic()
    const navigate = useNavigate()
    const send = useTrackerImport()
    const [searchParams] = useSearchParams()
    const [values, setValues] = useState<Values>(() => valuesFrom(searchParams))
    const [unreadable, setUnreadable] = useState<ReadonlySet<string>>(new Set())
    const [attempted, setAttempted] = useState(false)
    const [saving, setSaving] = useState(false)
    const [problem, setProblem] = useState<string[]>()
    const [personId] = useState(generateUid)
    const unsaved = useRef(false)
    const number = useQuery(
        clinicNumberOptions(engine, clinic.id, A.CLINIC_NUMBER)
    )

    const lacking = ASKED.filter(
        ({ code, mandatory }) =>
            mandatory === true && !filled(values[attributeId(code)])
    ).map(({ code }) => attributeId(code))

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault()
        setAttempted(true)
        if (
            saving ||
            lacking.length > 0 ||
            unreadable.size > 0 ||
            number.data === undefined
        ) {
            return
        }
        setSaving(true)
        setProblem(undefined)
        const today = todayIso()
        const attributes = [
            { attribute: A.CLINIC_NUMBER, value: number.data },
            ...Object.entries(values).flatMap(([attribute, value]) =>
                filled(value) ? [{ attribute, value: value.trim() }] : []
            ),
        ]
        const result = await send({
            trackedEntities: [
                {
                    trackedEntity: personId,
                    trackedEntityType: personTypeId,
                    orgUnit: clinic.id,
                    attributes,
                    enrollments: [
                        {
                            program: programId,
                            orgUnit: clinic.id,
                            enrolledAt: today,
                            occurredAt: today,
                            status: 'ACTIVE',
                        },
                    ],
                },
            ],
        })
        if (!result.ok) {
            setProblem(result.reasons)
            setSaving(false)
            return
        }
        unsaved.current = false
        navigate(paths.person(personId))
    }

    return (
        <Page title={i18n.t('Register a person')}>
            <form
                noValidate
                className="flex max-w-2xl flex-col gap-5"
                onSubmit={(event) => void onSubmit(event)}
            >
                <ClinicNumber
                    number={number.data}
                    failed={number.status === 'error'}
                />
                <div className="flex flex-col gap-4 rounded-dhis2-md border border-dhis2-border-strong bg-dhis2-background p-4">
                    {ASKED.map((attribute) => {
                        const id = attributeId(attribute.code)
                        const required = attribute.mandatory === true
                        return (
                            <ValueInput
                                key={id}
                                field={attributeField(attribute)}
                                settings={settings}
                                label={attribute.name}
                                required={required}
                                value={values[id] ?? null}
                                messages={
                                    attempted &&
                                    lacking.includes(id) &&
                                    !unreadable.has(id)
                                        ? [
                                              {
                                                  tone: 'error',
                                                  text: i18n.t('Enter this'),
                                              },
                                          ]
                                        : []
                                }
                                onChange={(
                                    value: string | null,
                                    reported?: EditorProblem
                                ) => {
                                    unsaved.current = true
                                    setValues((held) => ({
                                        ...held,
                                        [id]: value,
                                    }))
                                    setUnreadable((held) => {
                                        const next = new Set(held)
                                        if (reported === undefined) {
                                            next.delete(id)
                                        } else {
                                            next.add(id)
                                        }
                                        return next
                                    })
                                }}
                            />
                        )
                    })}
                </div>
                {problem === undefined ? null : (
                    <ImportProblem
                        title={i18n.t('The person could not be registered')}
                        retry={i18n.t(
                            'Check your connection and register again.'
                        )}
                        reasons={problem}
                    />
                )}
                <div className="flex gap-2">
                    <Button
                        type="submit"
                        disabled={saving || number.status === 'error'}
                    >
                        {i18n.t('Register')}
                    </Button>
                    <Link
                        to={paths.find}
                        className={buttonVariants({ variant: 'secondary' })}
                    >
                        {i18n.t('Cancel')}
                    </Link>
                </div>
            </form>
            <LeaveGuard
                unsaved={unsaved}
                description={i18n.t('What you entered has not been saved.')}
            />
        </Page>
    )
}
