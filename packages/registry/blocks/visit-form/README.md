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
form's heading, read with it (`aria-describedby`), such as how late the form is; `eventId` is absent for a form with no stored event.
A form in a programme she is not in carries a new enrolment (`newEnrollment`): its heading asks for the
incident date when the programme shows one, else the visit date is sent, and for the mandatory attributes she lacks
(`missingAttributes`), counting those her other enrolments hold. Its scheduled events, for the stages the user can
write, are dated in the system calendar.

Save and Complete collect every open form; each shows what blocks it, and focus goes to the first form that blocks.
The new and changed forms are sent with their enrolments in one tracker import (`visitPayload`,
`{ async: false, importStrategy: 'CREATE_AND_UPDATE', atomicMode: 'ALL' }`): Save keeps each event's status, Complete
sends `COMPLETED` after one question listing every form's warnings on completing. A refused import goes to each form's fields (`splitReport`), the forms
keep what they hold, an enrolment's error naming a field its form asks for goes on that field, and `VisitFormFeedback`
lists the rest. After a save the visit says
**Saved**, announces **Visit saved** and calls `onSaved({ eventIds, enrollmentIds })`.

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

Parts: `VisitFormDate`, `VisitFormForms`, `VisitFormAdd`, `VisitFormFeedback` and `VisitFormActions`, in that order
without children. `className` styles the container they share, and wins over its own classes. `VisitFormActions` shows **Cancel** when the host passes `onCancel`; leaving the visit, and asking
about unsaved changes, is the host's navigation.

See `/blocks/visit-form` in the docs.
