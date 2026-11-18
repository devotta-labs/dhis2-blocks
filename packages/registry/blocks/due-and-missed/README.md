# Due and Missed

List a person's open bookings with how late each is, from her record and the page.

```sh
pnpm dlx shadcn@latest add devotta-labs/dhis2-blocks/due-and-missed
```

```tsx
<DueAndMissed record={record} schedule={schedule}>
    <DueAndMissedHeading />
    <DueAndMissedList action={<StartAction />} />
    <DueAndMissedEmpty />
</DueAndMissed>
```

`record` is her events and enrolments; `visit-form`'s `PersonRecord` fits, and the block does not import it. It lists the
open bookings (scheduled, not yet held) of her active enrolments, sorted by day, then programme name, then label.

| Prop           | Meaning                                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------------------------ |
| `record`       | `events`, `enrollments` and, optionally, `unavailable`: the programmes whose events could not be read.             |
| `schedule`     | A `VisitSchedule`: a step's `label` names its booking and `lateAfterDays` is how long it is late before missed.    |
| `today`        | The day lateness counts to, `YYYY-MM-DD`. Default: the device's day.                                               |
| `dueBy`        | Only bookings due on or before this day.                                                                           |
| `orgUnitId`    | Only bookings at this clinic.                                                                                      |
| `exclude`      | Booking ids not to list, such as ones a form on the page is filling.                                               |
| `calendar`     | The system calendar. Default: read from `system/info`. Dates are never added or compared by hand, on any calendar. |
| `headingLevel` | `2`, `3` or `4`. Default `2`.                                                                                      |
| `client`       | Reads the programme names and the calendar; the default is app-runtime's engine.                                   |

Programme names come in one request, cached for the session. Until they load the programme name is a short skeleton; if
they cannot be read the items still show, labelled from the schedule or "A booked form", with no programme name.

## Parts

The root is a `section` named by its heading. Without children it shows the first four, in this order.

- `DueAndMissedHeading` (`id?`, children): "Due and missed" by default, with `tabIndex={-1}` so a jump can focus it.
- `DueAndMissedNotice`: names each programme that could not be read, so a short list is not taken for a full one.
- `DueAndMissedList` (`action?`): a `ul`, one `li` per booking: label, state in words, programme name, then `action`.
  A late booking reads "Due Nov 12, 2026" with a `6 days late` badge; a missed one a `Missed` badge, then "due Jun 12,
  2026, 5 months late". Colour never carries the state alone.
- `DueAndMissedEmpty`: "Nothing due." when there are no items.
- `DueAndMissedAction` (`onClick` or `href`, children): a button or link for an action. Its name is its text and then the
  booking's label, so ten "Start" buttons tell apart. Place it in the list's `action`, where `useDueItem()` returns the
  booking.

## Hooks and functions

`useDueAndMissed(props)` returns `{ items, unavailable, status, calendar }` for a host that needs the count or its own
list. Each item has `eventId`, `programId`, `programStageId`, `enrollmentId`, `scheduledAt`, `label`, `programName?`,
`state` (`upcoming`, `today`, `late` or `missed`) and `late?` (`{ count, unit }`). `dueItems` is the same without React.

`<DueLateness scheduledAt calendar today? />` renders "5 months late" for a booking that is past, else nothing; use it
in `visit-form`'s `formNote` for a form filling a late booking. `lateText({ count, unit })` is its text.
