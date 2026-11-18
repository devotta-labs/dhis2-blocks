# Visit Form

Record one visit of a person at a clinic: event forms from any of her programmes, stacked, saved with one Save.

```sh
pnpm dlx shadcn@latest add devotta-labs/dhis2-blocks/visit-form
```

```tsx
<VisitForm
    trackedEntityId={personId}
    orgUnitId={clinicId}
    date={date}
    onDateChange={setDate}
    formNote={({ eventId }) => lateness(eventId)}
    onSaved={() => openChart(personId)}
    onDirtyChange={setDirty}
    onCancel={() => openChart(personId)}
/>
```

A visit is derived, never stored: her events at `orgUnitId` with a visit date on `date` (`visitOf`). Opening a visit
that has some shows each as a collapsed form with **Edit**. A new visit opens with no forms and the add menu open.
`addEventId` adds the form of one of her scheduled events at open. Inside `VisitForm`, `useVisitFormActions()` gives
`addScheduled(eventId)` and `addStage(programStageId)` to add a form at any time, such as from a Due list a host places
among the children; a form already on the page is unfolded and focused instead, and a form it adds takes focus.
`addScheduled` returns `true` when it added or focused a form, and `false` for an event it cannot add: one
`useVisitFormEvents` lists with `addable: false`.
`offerStage({ programId, programStageId })` keeps a stage out of the add menu and `addStage`; `addEventId` and
`addScheduled` still add a scheduled event in it.

`date` is the date new forms take, and changing it (with `onDateChange`) changes every new form's date; without
`onDateChange` it is fixed. A saved form shows its own date in the form, as in Capture: changing it moves only that
event. The forms on the page stay when `date` changes.

The add menu lists the stages she can have now in one list (`addableStages`): due for her at `orgUnitId` first,
soonest first, then the stages of programmes she has recorded forms in (not only scheduled ones), then every other stage the clinic offers, each by
programme name and stage order. Each shows its name with the programme beside it; only programmes of her tracked
entity type and stages the user can write are offered, and a stage that is not repeatable only while she has no event
in it. It filters on the page as typed.
Each form is a `section` headed by an `h2`, `<stage> · <programme>`, set apart from the next by a rule above its
heading rather than a box. It holds an `EventForm` with a controller and `headingLevel={3}`, so its sections are `h3`,
with `EventFormFields`, `EventFormFeedback` and `EventFormNotes`; the visit has its own actions. A form can be removed
until it is saved. Its heading is a button (`aria-expanded`) that folds and unfolds it, and opens a saved one as
**Edit** does; a folded form stays on the page with what it holds, and unfolds when a Save or Complete stops at it,
with focus on what stops it. `formNote({ programId, programStageId, eventId })` puts the host's content beside a
form's heading, read with it (`aria-describedby`), such as how late the form is; `eventId` is absent for a form with no stored event,
and a new form's, once saved, is the id it was created under, as in `useVisitFormVisit().forms`.
A form in a programme she is not in carries a new enrolment (`newEnrollment`): its heading asks for the
incident date when the programme shows one, else the visit date is sent, and for the mandatory attributes she lacks
(`missingAttributes`), counting those her other enrolments hold. Its scheduled events, for the stages the user can
write, are dated in the system calendar.

Save and Complete collect every open form; each shows what blocks it, and focus goes to the first form that blocks.
A new form that has nothing to send, because its program rules did not load, blocks too; a stored one sends nothing.
The new and changed forms are sent with their enrolments in one tracker import (`visitPayload`,
`{ async: false, importStrategy: 'CREATE_AND_UPDATE', atomicMode: 'ALL' }`): Save keeps each event's status, Complete
sends `COMPLETED` after one question listing every form's warnings on completing. A refused import goes to each form's fields (`splitReport`), the forms
keep what they hold, an enrolment's error naming a field its form asks for goes on that field, and `VisitFormFeedback`
lists the rest. After a save the visit says
**Saved**, announces **Visit saved** and calls `onSaved({ eventIds, enrollmentIds })`. A Save or Complete with no
changed form and no `dirty` contribution sends nothing and says, and announces, **Nothing to save**.

`VisitFormActions` shows one line beside the buttons: the forms on the page, the rule flags across them and the
required fields still empty, from each form's outline (`3 forms · 2 flags · 4 required left`, or `nothing missing`);
contributions are not counted. After a Save or Complete held back it says how many fields to fix in place of the last
(`1 to fix`), or `something to fix` when a contribution or a rule on a form as a whole holds it back. The line is
announced politely on each held-back Save or Complete, even when it reads the same; edits change it unannounced.
Removing a form returns the line to its counts.

A part placed among the children can join the visit's one import with `useVisitFormContribution(id, contribution)`,
such as a Next visits list that books her next contact:

```tsx
const enrollments = useVisitFormEnrollments()
useVisitFormContribution('next-visits', {
    dirty: date !== savedDate,
    collect: () =>
        date === ''
            ? { ok: false, focus: () => input.current?.focus() }
            : { ok: true, events: [booking(date)] },
    placeReport: (report) => setErrors(report.validationReport.errorReports),
    markSaved: () => setSavedDate(date),
})
```

Save and Complete collect every form, then every contribution in the order they joined; one not ok holds the save back,
and focus goes to the first that blocks, forms first. A contribution's `events` (a recorded event, or one `SCHEDULE`d or
`SKIPPED` with a `scheduledAt` and no `occurredAt`) and `enrollments` go in the same import (`mergeById`): one object per
id, a contribution's fields laid over the visit's object with the same id (shallow: its `dataValues`, if any, replace the
visit's), a later contribution over an earlier one. So a part can move the event a new enrolment schedules by itself, or
complete the enrolment the visit starts, without sending it twice. Save sends when a form changed or a contribution is
`dirty`, which also counts toward `onDirtyChange`; `onSaved` lists the contributed ids too, and each contribution's
`markSaved` is called. A refused import's errors on a contributed object go to that contribution's `placeReport`.

What parts read:

- `useVisitFormVisit()`: the visit's `date`, `orgUnitId`, `settings`, the `record` it stands on, and its `forms`, each
  with `programId`, `programStageId`, `eventId`, `enrollmentId` and `occurredAt`; and `programs`, the clinic's
  registration programmes with their stages (`canWrite` included), as the add menu reads them.
- `useVisitFormEnrollments()`: per programme id, the enrolment the visit uses: the active one she is in, or the one the
  visit is starting (`starting`, `isNew`), with `enrollmentId`, `enrolledAt` and `occurredAt`, which follow what is
  typed for a new one. While `date` is empty a new one has no dates, and its `auto` events are not listed.
- `useVisitFormEvents()`: per programme id, what the save leaves scheduled, each with `eventId`, `programStageId`,
  `scheduledAt`, `auto` and `addable`: her open scheduled events no form on the page fills, and the events a new
  enrolment schedules by itself (`auto`), whose ids are made when its form is added and kept until it is removed.
  `addable` is true exactly when `addScheduled` would add the event: hers at `orgUnitId`, in a programme the clinic
  offers and a stage the user can write; never for an `auto` one.
- `useVisitFormValue(eventId, dataElementId)`: a form's committed value of one data element, as `EventForm`'s
  `onValuesChange` reports it, re-rendering only when that value changes.

Dates are `YYYY-MM-DD`. `personRecordQueryOptions` reads each enrolment's `orgUnit`, which sending it again needs.

`client` reads the person and the clinic's programmes (`createVisitFormClient`); the forms and the import go through
app-runtime's engine, as `EventForm` does.

`personRecordQueryOptions(client, trackedEntityId)` is the query the visit reads her with: her enrolments, then her
events in every programme she is enrolled in, with the dates and notes a timeline of her shows. A host that reads the
same query, for her chart, shares the one request with the visit and can give its events to the timeline and
observation-cards blocks. A programme whose events cannot be read is named in `unavailable`, and the rest are kept; one
with more than 1000 events keeps the newest 1000 and is named in `truncated`. The visit does not open while a
programme the clinic offers is unavailable, since a missing event could offer a form that takes one event twice; a
later read missing one takes every other programme fresh, keeps that programme's earlier events (`visitRecord`) and says
the visit may be out of date:

```tsx
const { data: person } = useQuery(personRecordQueryOptions(client, personId))
```

`VisitFormOutline` is a part for a long visit, not in the default children: it needs a column of its own, which only
the host can lay out (the block draws nothing fixed or sticky). It is a `nav` named `This visit` listing, in page order,
the host's `before` entries, each form by its heading with its named sections under it, marked as `EventFormOutline`
marks them (`2 flags`, `3 left`, `To fix`, and the sections the rules hide named under them), then the host's `after`
entries. A folded form lists only its heading. Each host entry is `{ id, label, targetId, badge? }`: `targetId` is the
id of the element to jump to, a heading, and `badge` a short count or word beside the label. Pressing an entry scrolls
its target to the top, smoothly unless the user prefers reduced motion, and moves focus to it; a folded form is
unfolded first. The entry in view, across the forms and the host's entries, is `aria-current="location"`. When the
rules hide a section whose heading has focus, the form itself moves focus on, to its next field still on the page.

```tsx
<VisitForm
    trackedEntityId={personId}
    orgUnitId={clinicId}
    date={date}
    onDateChange={setDate}
    className="max-w-5xl"
>
    <div className="grid gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
        <VisitFormOutline
            before={[
                {
                    id: 'due',
                    label: 'Due and overdue',
                    targetId: 'due-heading',
                    badge: '2',
                },
            ]}
            after={[
                { id: 'next', label: 'Next visits', targetId: 'next-heading' },
            ]}
            className="md:sticky md:top-4 md:self-start"
        />
        <div className="flex min-w-0 flex-col gap-6">
            <VisitFormDate />
            <DueList headingId="due-heading" />
            <VisitFormForms />
            <VisitFormAdd />
            <NextVisits headingId="next-heading" />
            <VisitFormFeedback />
            <VisitFormActions />
        </div>
    </div>
</VisitForm>
```

Parts: `VisitFormDate`, `VisitFormForms`, `VisitFormAdd`, `VisitFormFeedback` and `VisitFormActions`, in that order
without children. `className` styles the container they share, and wins over its own classes. `VisitFormActions` shows **Cancel** when the host passes `onCancel`; leaving the visit, and asking
about unsaved changes, is the host's navigation.

See `/blocks/visit-form` in the docs.
