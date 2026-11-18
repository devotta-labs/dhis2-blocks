# DHIS2 Visit Schedule

What a programme books and when, as plain data, plus the two functions that read it. Types and functions only, with no React: `due-and-missed` and `next-visits` read the same `VisitSchedule`, and a host can build its own view from it. It builds on `dhis2-value-types` for date sums and `dhis2-value-display` for the calendar.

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
```

`lateness` takes a day or a stored timestamp for `scheduledAt`, and returns `{ state, late? }`. `state` is `upcoming` (after today), `today`, `late` (past, within `lateAfterDays`) or `missed` (further past). `late` is `{ count, unit }` for `late` and `missed`, in whole units: days under 2 weeks, weeks under 2 months, months under 2 years, then years, counted on the calendar given.

```ts
lateness('2026-11-04', 14, '2026-11-18', 'gregorian')
// { state: 'late', late: { count: 2, unit: 'week' } }
lateness('2026-11-03', 14, '2026-11-18', 'gregorian')
// { state: 'missed', late: { count: 2, unit: 'week' } }
```
