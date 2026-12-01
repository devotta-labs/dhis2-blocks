import { CustomDataProvider } from '@dhis2/app-runtime'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode, useState } from 'react'
import type { ReactNode } from 'react'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { z } from 'zod'
import { VisitViewer } from '../ui/VisitViewer'
import type { VisitViewerProps } from '../ui/VisitViewer'

type Json = z.infer<ReturnType<typeof z.json>>

type HeldEvent = { event: string } & Record<string, Json>

const PERSON = 'person00001'
const CLINIC = 'clinic00001'
const TODAY = '2026-11-16'
export const EARLIER = '2026-11-02'
export const CHILD = 'progChild01'
export const CHILD_VISIT = 'stgChildV01'
const FOLLOW_UP = 'stgFollow01'
export const CHILD_ENROLMENT = 'enrolChild1'
const ANC = 'progAnc0001'
export const ANC_VISIT = 'stgAncVis01'
const ANC_ENROLMENT = 'enrolAnc001'
const WEIGHT = 'deWeight001'
const NOTE = 'deNote00001'

export const CHILD_FORM = 'Child visit · Child health'
export const ANC_FORM = 'ANC visit · Antenatal care'

const access = { data: { write: true } }

const STAGE_ELEMENTS: Json[] = [
    {
        dataElement: {
            id: WEIGHT,
            displayFormName: 'Weight (kg)',
            valueType: 'NUMBER',
        },
    },
    {
        dataElement: { id: NOTE, displayFormName: 'Note', valueType: 'TEXT' },
    },
]

const stage = (id: string, displayName: string, sortOrder = 1) => ({
    id,
    displayName,
    name: displayName,
    sortOrder,
    minDaysFromStart: 0,
    repeatable: true,
    access,
    programStageDataElements: STAGE_ELEMENTS,
    programStageSections: [],
})

const program = (id: string, displayName: string, programStages: Json[]) => ({
    id,
    displayName,
    name: displayName,
    trackedEntityType: { id: 'typePerson1' },
    access,
    programStages,
    programTrackedEntityAttributes: [],
})

const PROGRAMS = [
    program(CHILD, 'Child health', [
        stage(CHILD_VISIT, 'Child visit'),
        stage(FOLLOW_UP, 'Follow-up', 2),
    ]),
    program(ANC, 'Antenatal care', [stage(ANC_VISIT, 'ANC visit')]),
]

const ENROLMENTS = [
    {
        enrollment: CHILD_ENROLMENT,
        program: CHILD,
        status: 'ACTIVE',
        enrolledAt: '2026-01-10T00:00:00.000',
    },
    {
        enrollment: ANC_ENROLMENT,
        program: ANC,
        status: 'ACTIVE',
        enrolledAt: '2026-06-01T00:00:00.000',
    },
]

const action = (id: string, type: string, content: string) => ({
    id,
    programRuleActionType: type,
    content,
    displayContent: content,
})

const fieldAction = (
    id: string,
    type: string,
    content: string,
    dataElement: string
) => ({ ...action(id, type, content), dataElement: { id: dataElement } })

const rule = (id: string, condition: string, actions: Json[]) => ({
    id,
    name: id,
    displayName: id,
    condition,
    programRuleActions: actions,
})

const RULES = {
    programRules: [
        rule('ruleHeavy01', '#{weight} > 100', [
            fieldAction(
                'actHeavy001',
                'SHOWWARNING',
                'Heavy for her age',
                WEIGHT
            ),
            fieldAction(
                'actCheck001',
                'WARNINGONCOMPLETE',
                'Check the scale before completing',
                WEIGHT
            ),
        ]),
        rule('ruleWhy0001', '#{weight} > 100 && !d2:hasValue(#{note})', [
            fieldAction(
                'actWhy00001',
                'SHOWWARNING',
                'Say why she is heavy',
                NOTE
            ),
            fieldAction(
                'actNoteErr1',
                'ERRORONCOMPLETE',
                'A note is needed before completing',
                NOTE
            ),
        ]),
        rule('ruleScale01', '#{weight} > 200', [
            fieldAction('actScale001', 'SHOWERROR', 'Weigh her again', WEIGHT),
            action('actRefer001', 'SHOWWARNING', 'Refer her today'),
        ]),
    ],
}

const VARIABLES = {
    programRuleVariables: [
        {
            id: 'varWeight01',
            name: 'weight',
            programRuleVariableSourceType: 'DATAELEMENT_CURRENT_EVENT',
            dataElement: { id: WEIGHT, valueType: 'NUMBER' },
        },
        {
            id: 'varNote0001',
            name: 'note',
            programRuleVariableSourceType: 'DATAELEMENT_CURRENT_EVENT',
            dataElement: { id: NOTE, valueType: 'TEXT' },
        },
    ],
}

/** A form of hers at the clinic, stored on `day` and typed in that morning. */
export const stored = ({
    event,
    stageId = CHILD_VISIT,
    day = TODAY,
    status = 'ACTIVE',
    weight,
    note,
    ...over
}: {
    event: string
    stageId?: string
    day?: string
    status?: string
    weight?: string
    note?: string
} & Record<string, Json>) => {
    const anc = stageId === ANC_VISIT
    const held: HeldEvent = {
        event,
        status,
        program: anc ? ANC : CHILD,
        programStage: stageId,
        enrollment: anc ? ANC_ENROLMENT : CHILD_ENROLMENT,
        orgUnit: CLINIC,
        occurredAt: `${day}T09:30:00.000`,
        createdAt: `${day}T09:31:00.000`,
        dataValues: [
            ...(weight === undefined
                ? []
                : [{ dataElement: WEIGHT, value: weight }]),
            ...(note === undefined ? [] : [{ dataElement: NOTE, value: note }]),
        ],
        ...over,
    }
    return held
}

/** A Follow-up booked for `scheduledAt`, typed in on `createdDay`. */
export const booking = (
    event: string,
    scheduledAt: string,
    createdDay: string
) =>
    ({
        event,
        status: 'SCHEDULE',
        program: CHILD,
        programStage: FOLLOW_UP,
        enrollment: CHILD_ENROLMENT,
        orgUnit: CLINIC,
        scheduledAt: `${scheduledAt}T00:00:00.000`,
        createdAt: `${createdDay}T09:40:00.000`,
        dataValues: [],
    }) satisfies HeldEvent

interface Request {
    resource: string
    id?: string
    params?: Record<string, Json | undefined>
}

const serve = (events: HeldEvent[]) => {
    let held = [...events]
    const answer =
        (body: (request: Request) => Json | undefined) =>
        async (_type: string, request: Request) =>
            z.json().parse(JSON.parse(JSON.stringify(body(request) ?? null)))
    const data = {
        'system/info': answer(() => ({
            calendar: 'iso8601',
            dateFormat: 'yyyy-MM-dd',
        })),
        programs: answer((request) =>
            request.id === undefined
                ? { programs: PROGRAMS }
                : PROGRAMS.find(({ id }) => id === request.id)
        ),
        'tracker/trackedEntities': answer(() => ({
            trackedEntity: PERSON,
            trackedEntityType: 'typePerson1',
            attributes: [],
            enrollments: ENROLMENTS,
        })),
        'tracker/events': answer((request) =>
            request.id === undefined
                ? {
                      events: held.filter(
                          ({ program: each }) =>
                              each === String(request.params?.program)
                      ),
                  }
                : held.find(({ event }) => event === request.id)
        ),
        'tracker/enrollments': answer((request) => ({
            enrollment: request.id ?? CHILD_ENROLMENT,
            status: 'ACTIVE',
            enrolledAt: '2026-01-10T00:00:00.000',
            occurredAt: '2026-01-10T00:00:00.000',
            orgUnit: CLINIC,
            attributes: [],
            events: [],
        })),
        programRules: answer(() => RULES),
        programRuleVariables: answer(() => VARIABLES),
        constants: answer(() => ({ constants: [] })),
        me: answer(() => ({ userRoles: [], userGroups: [] })),
        organisationUnits: answer(() => ({ path: `/${CLINIC}` })),
    }
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    const wrapper = ({ children }: { children: ReactNode }) => (
        <CustomDataProvider data={data}>
            <QueryClientProvider client={queryClient}>
                {children}
            </QueryClientProvider>
        </CustomDataProvider>
    )
    const reread = async (next: HeldEvent[]) => {
        held = [...next]
        await queryClient.invalidateQueries({
            queryKey: ['visit-form', 'person', PERSON],
        })
    }
    return { wrapper, reread }
}

const Host = (props: Partial<VisitViewerProps>) => {
    const [date, setDate] = useState(props.date ?? TODAY)
    return (
        <>
            <button type="button" onClick={() => setDate(EARLIER)}>
                Show the earlier visit
            </button>
            <VisitViewer
                trackedEntityId={PERSON}
                orgUnitId={CLINIC}
                {...props}
                date={date}
            />
        </>
    )
}

export const renderViewer = async (
    events: HeldEvent[],
    props: Partial<VisitViewerProps> = {},
    { strict = false }: { strict?: boolean } = {}
) => {
    const server = serve(events)
    await render(
        strict ? (
            <StrictMode>
                <Host {...props} />
            </StrictMode>
        ) : (
            <Host {...props} />
        ),
        { wrapper: server.wrapper }
    )
    return server
}

export const showEarlier = () =>
    userEvent.click(
        page.getByRole('button', { name: 'Show the earlier visit' })
    )

/** Waits for the visit on `day`, `Nov 16, 2026` by default, to load. */
export const loaded = async (day = 'Nov 16, 2026') => {
    await expect
        .element(page.getByRole('heading', { name: `Visit on ${day}` }), {
            timeout: 10_000,
        })
        .toBeVisible()
}

/** The form whose heading is `heading`, as a region. */
export const formOf = (heading: string) =>
    page.getByRole('region', { name: heading, exact: true })

/** Each row of the form's summary as its label and its answer, as text. */
export const rowsOf = (heading: string) =>
    [
        ...formOf(heading)
            .element()
            .querySelectorAll('[data-slot="event-form-summary"] dl > div'),
    ].map((row) => [
        row.querySelector('dt')?.textContent,
        row.querySelector('dd')?.textContent,
    ])

/** Waits until the form's summary lists `label`. */
export const summarised = async (heading: string, label: string) => {
    await expect
        .poll(() => rowsOf(heading).map(([each]) => each), { timeout: 10_000 })
        .toContain(label)
}
