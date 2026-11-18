# Next Visits

Suggest and book a person's next visit per programme, saved with the visit.

```sh
pnpm dlx shadcn@latest add devotta-labs/dhis2-blocks/next-visits
```

```tsx
<VisitForm ...>
    ...
    <NextVisits schedule={schedule}>
        <NextVisitsHeading id="next" />
        <NextVisitsList />
    </NextVisits>
    <VisitFormActions />
</VisitForm>
```

`NextVisits` throws a plain error when placed outside `VisitForm`. Without children it shows the heading and the list.
`headingLevel` is `2`, `3` or `4` (default `2`, the forms' level). The root is a `section` named by its heading, which
carries `tabIndex={-1}` for the outline's jump. `schedule` is a `VisitSchedule` from `visit-schedule`.

## Rows

One row per programme the schedule names that she is in, or that the visit is starting, in the schedule's order. A
programme the clinic does not offer, or a step in a stage she cannot write, has no row. Each row is a `role="group"`
named by the programme and the step's text, so its controls are announced with it.

| Case                                | Row                                                                                                                           |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| An open booking in the step's stage | The step's label and reason, the date field holding the booked date, "Booked", and how late if it is past. Not moved for her. |
| `suggested`, no open booking        | The step's label and reason, the date field holding the suggestion, "Suggested".                                              |
| `waiting`                           | The label, "No suggestion: the date it counts from is not recorded.", an empty date field.                                    |
| `nothingNext`                       | "Nothing next." With `offerClose` on a sequence: an unticked checkbox "Close {programme}", see below.                         |
| `onRequest`, not asked              | "Not booked." and a "Book a date" button, named "Book a date for {programme}".                                                |
| `onRequest`, asked                  | An empty date field that takes focus, and "Don't book", which returns focus to "Book a date".                                 |

- An open booking of any kind in the step's stage owns the row, including one a new enrolment schedules (`auto`): that
  one is moved by its id and never doubled. Only bookings in the step's own stage are moved; other stages are left alone.
- Close is offered only for an enrolment she is already in, with an org unit, and when every open booking it would skip
  is in a stage she can write. Its hint reads "Any bookings left open in it are marked skipped."
- The date field is `dhis2-value-input`'s `ValueInput` (`valueType: 'DATE'`) with the visit's settings, labelled "Date".
  When the suggestion changes after she has edited the date, her date stays and the hint reads "Suggested 9 Dec 2026".
  Her edits are kept per programme while the page is open.
- "Book a date" with no date typed is not dirty.

## Saving

`NextVisits` registers one contribution per row with `useVisitFormContribution`, so Save and Complete send the same
bookings in the visit's one tracker import.

- `dirty`: she changed a date, asked for or removed a follow-up, or ticked Close. An untouched suggestion is not dirty,
  so opening a visit does not warn on leaving, but it is sent with any save.
- `collect`, per row, in this order:
    - A date equal to the booked one, or no date: nothing.
    - A date on or before the visit date, or not a real date: the save is held back and focus goes to the field, which
      shows "Pick a day after the visit."
    - An open booking in the step's stage: that event with the new `scheduledAt`. A saved one is sent whole, since the
      import replaces an event's fields; one a new enrolment schedules is named by id and laid over.
    - Otherwise a new event: an id made once per row, the step's stage, the enrolment, status `SCHEDULE`.
    - Every event it writes is booked at the visit's clinic.
    - Close ticked and the row still showing "Nothing next.": the enrolment, sent whole, `COMPLETED` with `completedAt` the
      visit date, and each open booking left in it sent whole as `SKIPPED`.
- `placeReport`: an error naming one of its objects shows under that row and is tied to the date field with
  `aria-describedby`.
- `markSaved`: edits are cleared. After a save the row keeps the date it sent until her record is read again, so a
  second Save, or Complete straight after, updates the booking instead of adding another.

## Parts

`NextVisits` (`schedule`, `headingLevel?`, `className?`), `NextVisitsHeading` (`id?`, children), `NextVisitsList` and
`NextVisitsRow` (`program`). `rowOf`, `rowDirty` and `rowSends` are the row's logic without React.

## What it reads from `visit-form`

- `useVisitFormVisit()`: the date, clinic, settings, her record, the forms and `programs`, the programmes the clinic
  offers with their stages.
- `useVisitFormEnrollments()`: the programmes she is in or is starting.
- `useVisitFormEvents()`: her open bookings, including the ones a new enrolment will schedule.
- `useVisitFormValue(eventId, dataElementId)`: live values from forms on the page, for repeat steps.
- `useVisitFormContribution(id, { dirty, collect, placeReport, markSaved })`: its part of the save.

It also uses `visit-schedule` for the dates, `due-and-missed` for lateness, and `dhis2-value-input` and
`dhis2-value-display` for the field and the calendar. The text goes through `@dhis2/d2-i18n` as literal `i18n.t` calls.
