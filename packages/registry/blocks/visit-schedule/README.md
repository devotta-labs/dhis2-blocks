# DHIS2 Visit Schedule

What a programme books and when, as plain data, plus the functions that read it. Types and functions only, with no React: `due-and-missed` and `next-visits` read the same `VisitSchedule`, and a host can build its own view from it. It builds on `dhis2-value-types` for date sums and `dhis2-value-display` for the calendar.

```sh
pnpm dlx shadcn@latest add devotta-labs/dhis2-blocks/visit-schedule
```

## Describe the schedule

A `VisitSchedule` lists programmes in the order they are shown. Each is one of three kinds:

- `sequence`: steps in order, each in its own stage, each counted from an anchor (`enrollmentDate`, `incidentDate`, a date `attribute`, or her latest `event` in a stage). `passed` says what happens to a step whose date has gone: `'skip'` leaves it out, `'catchUp'` keeps it as the next, booked as soon as allowed (`minAfterPrevious` sets the least gap after the step before). `offerClose` offers to close the enrolment when nothing is next.
- `repeat`: one step that books itself again from her latest event in its stage, by a fixed `timing` or one chosen by a data element's value (`byValue`, with `otherwise`).
- `onRequest`: one step booked only when she asks.

Durations are years, months and days, added in that order on the system calendar. Weeks are written as days, seven to a week. `label` and `reason` are plain strings the host translates. `lateAfterDays` (default 0) is how many days past its date a booking stays late before it is missed.

```ts
import type { VisitSchedule } from '@/components/visit-schedule'

const schedule: VisitSchedule = {
    programs: [
        {
            programId: 'pregnancy1',
            kind: 'sequence',
            passed: 'skip',
            offerClose: true,
            steps: [
                {
                    programStageId: 'ancContact5',
                    label: 'ANC contact 5',
                    anchor: { from: 'incidentDate' },
                    after: { days: 238 },
                    reason: '34 weeks',
                    lateAfterDays: 14,
                },
                {
                    programStageId: 'postnatal01',
                    label: 'Postnatal check 1',
                    anchor: { from: 'event', programStageId: 'birthStage1' },
                    after: { days: 3 },
                    reason: '3 days',
                    lateAfterDays: 3,
                },
            ],
        },
        {
            programId: 'famPlan0001',
            kind: 'repeat',
            step: {
                programStageId: 'fpVisit0001',
                label: 'Family planning visit',
                lateAfterDays: 14,
                timing: {
                    dataElementId: 'fpMethod001',
                    byValue: {
                        INJECTABLE: {
                            after: { days: 91 },
                            reason: 'resupply in 13 weeks',
                        },
                        IMPLANT: { after: { years: 1 }, reason: 'in a year' },
                    },
                    otherwise: { after: { months: 3 }, reason: 'in 3 months' },
                },
            },
        },
        {
            programId: 'checkup0001',
            kind: 'onRequest',
            step: {
                programStageId: 'checkupFoll1',
                label: 'Check-up follow-up',
                reason: 'Asked for',
                lateAfterDays: 7,
            },
        },
    ],
}
```

## API

```ts
stepOf(schedule, programStageId): { program, step } | undefined // the step a stage belongs to and its programme
lateness(scheduledAt, lateAfterDays, today, calendar): Lateness // how a booking stands today
nextVisit(program, facts): NextVisit // what to suggest next for one programme
```

`lateness` takes a day or a stored timestamp for `scheduledAt`, and returns `{ state, late? }`. `state` is `upcoming` (after today), `today`, `late` (past, within `lateAfterDays`) or `missed` (further past). `late` is `{ count, unit }` for `late` and `missed`, in whole units: days under 2 weeks, weeks under 2 months, months under 2 years, then years, counted on the calendar given.

```ts
lateness('2026-11-04', 14, '2026-11-18', 'gregorian')
// { state: 'late', late: { count: 2, unit: 'week' } }
lateness('2026-11-03', 14, '2026-11-18', 'gregorian')
// { state: 'missed', late: { count: 2, unit: 'week' } }
```

## `nextVisit`

`nextVisit(program, facts)` works out what the next visit of one programme should be. `facts` is a `ScheduleFacts`: the `visitDate` (empty while it is not chosen), the system `calendar`, the `enrollment` dates (`enrolledAt`, `occurredAt`), her `attributes`, her `events` in the enrolment as stored (`visit-form`'s `PersonEvent` fits), and the `forms` on the page in this programme, with their live `values`. It returns a `NextVisit`:

- `{ kind: 'suggested', step, date, reason }`: book this step on `date`, because of `reason`.
- `{ kind: 'waiting', step }`: the step's anchor is not recorded (no Birth yet, no date of birth, no incident date), the visit date is empty, or a repeat has nothing to count from. She can still type a date.
- `{ kind: 'nothingNext' }`: every step is reached or passed over.
- `{ kind: 'onRequest', step }`: always, for an `onRequest` programme.

Dates are read from stored timestamps (`2026-10-07T00:00:00.000`) as days, and every sum is on the system calendar.

For a `sequence`:

- An event is recorded when it has a visit date and a status other than `SCHEDULE` or `OVERDUE`. A step is reached when its stage holds a recorded or `SKIPPED` event, or a form on the page is in it. The last reached step is the one latest in the order.
- When she has the event a step is anchored to (a recorded one, or a form on the page), every step before that step is passed over: after a Birth, the antenatal contacts left are not owed. An `event` anchor counts from the latest such event or form.
- The next step is the first after both. With `passed: 'skip'`, a step dated on or before the visit date is passed over and the next one is tried.
- With `passed: 'catchUp'`, the date is the latest of the step's own date, `minAfterPrevious` after the latest recorded step before it (a form counts; a skipped step does not), and the day after the visit.
- A step whose anchor is not recorded gives `waiting`; no later step is tried.

For a `repeat`, the date counts from the form on the page in the step's stage, else her latest recorded event there; with neither, the result is `waiting`. A `byValue` timing reads the value from the form's live `values`, else the saved event of the same id, else the counted event, and takes `otherwise` when there is no value or no match (`waiting` without one). The date is never on or before the visit date: it is raised to the day after.

```ts
import { nextVisit } from '@/components/visit-schedule'

nextVisit(schedule.programs[0], {
    visitDate: '2026-08-05',
    calendar: 'gregorian',
    enrollment: { occurredAt: '2026-04-01T00:00:00.000' },
    attributes: [],
    events: [],
    forms: [],
})
// { kind: 'suggested', step: <ANC contact 2>, date: '2026-08-19', reason: '20 weeks' }
```
