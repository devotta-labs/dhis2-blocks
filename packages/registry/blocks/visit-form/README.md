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
that has some shows each as a collapsed form with **Edit**. A new visit opens with no forms.
`addEventId` adds the form of one of her scheduled events at open. Inside `VisitForm`, `useVisitFormActions()` gives
`addScheduled(eventId)` and `addStage(programStageId)` to add a form at any time (and `print(mode)`, under Printing), such as from a Due list a host places
among the children; a form already on the page is unfolded and focused instead, and a form it adds takes focus.
`addScheduled` returns `true` when it added or focused a form, and `false` for an event it cannot add: one
`useVisitFormEvents` lists with `addable: false`.
`offerStage({ programId, programStageId })` keeps a stage out of the add menu and `addStage`; `addEventId` and
`addScheduled` still add a scheduled event in it.

`date` is the date new forms take, and changing it (with `onDateChange`) changes every new form's date; without
`onDateChange` it is fixed. Each form's own date is a button on its heading row (`Date of <stage> · <programme>: <date>`),
muted while it is the visit's date: pressed, it opens a date field for that form alone, which a pick or Enter commits.
A form given its own date keeps it when `date` changes, as a saved form keeps the date it is stored on; given the
visit's date (or, saved, its stored one) again, it follows as before. A form dated off the visit's day is saved on that
day, so it belongs to that day's visit from then on; the forms on the page stay when `date` changes. A source gives a
stored form's day as `VisitEntry.occurredAt`.

The add menu lists the stages she can have now in one list (`addableStages`): due for her at `orgUnitId` first,
soonest first, then the stages of programmes she has recorded forms in (not only scheduled ones), then every other stage the clinic offers, each by
programme name and stage order. Each shows its name with the programme beside it; only programmes of her tracked
entity type and stages the user can write are offered, and a stage that is not repeatable only while she has no event
in it. It filters on the page as typed.
`VisitFormAdd` draws it; a visit places one, as the ids of its controls are the visit's. **Add a form** opens a
dropdown with a search at its top and the forms under it grouped by programme, each by its name: arrows move through
them, Enter adds one, Escape closes it, and keys typed on **Add a form** go to the search. `look="button"`, the
default, opens it from a button in the visit's own column; `look="row"` from the last row of an outline. Once a form is
added, focus is on its heading.
`onAdd()` is called after a form is added, by either look, such as to close a dialog the control sits in.
Each form is a `section` headed by an `h2`, `<stage> · <programme>`, set apart from the next by a rule above its
heading rather than a box (`VisitFormForms`'s `look="rules"`, the default). `VisitFormForms headingLevel={3}` heads
them with `h3` instead, for a page that titles the visit with an `h2`. It holds an `EventForm` with a
controller, its sections a level below the form's heading, with `EventFormFields`, `EventFormFeedback` and `EventFormNotes`; the visit has its own actions. A form can be removed
until it is saved. Its heading is a button (`aria-expanded`) that folds and unfolds it, and opens a saved one as
**Edit** does; a folded form stays on the page with what it holds, and unfolds when a Save or Complete stops at it,
with focus on what stops it. `formNote({ programId, programStageId, eventId })` puts the host's content beside a
form's heading, read with it (`aria-describedby`), such as how late the form is; `eventId` is absent for a form with no stored event,
and a new form's, once saved, is the id it was created under, as in `useVisitFormVisit().forms`.
`look="sheets"` draws each form as its own sheet instead, with the programme as a tag beside the name (the heading's
name is the same), and beside the heading **Saved** for a stored form not opened, else its sections' counts summed
(`2 flags` or `To fix`); a folded sheet shows the edge of a second under it. In print each sheet starts a page,
with its date on its heading row.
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

`VisitFormActions` is Cancel (with `onCancel`), Save and Complete, after any `children` it is given. The default
children give it `VisitFormStatus` and `VisitFormNext`; a visit whose outline carries its counts can leave them out:

```tsx
<VisitFormActions>
    <VisitFormStatus />
    <VisitFormNext />
</VisitFormActions>
```

`VisitFormStatus` is one line: the forms on the page, the rule flags across them and the
required fields still empty, from each form's outline (`3 forms · 2 flags · 4 required left`, or `nothing missing`);
contributions are not counted. After a Save or Complete held back it says how many fields to fix in place of the last
(`1 to fix`), or `something to fix` when a contribution or a rule on a form as a whole holds it back. With one form the
line leaves out the count of forms, says the flags only when there are some, and the last part only when fields are
left or an attempt was held back (`1 flag · 2 required left`); with nothing to say, or no form, there is no line. `VisitFormActions`
announces the line politely on each held-back Save or Complete, even when it reads the same and whether or not
`VisitFormStatus` draws it; edits change it unannounced. Removing a form returns the line to its counts.

`VisitFormNext` is one button to what is left, named for where it goes:
`Next: <section> · <stage>` for a named section, `Next: <stage> · <programme>` for a form's unnamed one. It goes to the
first section in page order with fields to fix after a held-back Save or Complete, else with required fields left. It
scrolls to that section's heading and moves focus there; when the form is folded, or the section has no heading on
the page, it unfolds the form and goes to the form's heading instead. It draws nothing when nothing is left, or when
the visit has fewer than three places to jump to (as `VisitFormOutline` counts them, without the host's entries).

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
marks them (`2 flags` or `To fix`, and the sections the rules hide named under them), then the host's `after`
entries. A folded form lists only its heading, with its sections' counts summed beside it (`2 flags` or `To fix`); unfolded,
its sections carry their own. Required fields left are not counted there, so a form does not read as done once its
required fields are; the status line and `VisitFormNext` still count them. `sections="current"` lists the sections of the form in view only
(the first unfolded form until a form is scrolled to), and of any form with an error or something to fix; every other
form lists its heading alone, with its counts summed as a folded form's are. The default, `sections="all"`, lists every
unfolded form's. Each host entry is `{ id, label, targetId, badge? }`: `targetId` is the
id of the element to jump to, a heading, and `badge` a short count or word beside the label. Pressing an entry scrolls
its target to the top, smoothly unless the user prefers reduced motion, and moves focus to it; a folded form is
unfolded first. The entry in view, across the forms and the host's entries, is `aria-current="location"`, and the name of the form it belongs to
is in full colour, the other forms' muted (`data-current` on its list item). When the
rules hide a section whose heading has focus, the form itself moves focus on, to its next field still on the page.
`onJump()` is called after each jump, from any entry, such as to close a sheet the outline sits in on a phone.

A place is a host entry, a form's heading, or a named section of an unfolded form. The outline draws from the first
place, so a column laid out for it holds still as forms are added; with none, it draws nothing. The `nav` carries
`data-slot="visit-form-outline"`, so a host's grid can find it with `:has()`. `useVisitFormPlaces(host?)` gives the
count, with `host` of the host's own entries, such as for a host that leaves the column out for a short visit.

```tsx
<VisitForm
    trackedEntityId={personId}
    orgUnitId={clinicId}
    date={date}
    onDateChange={setDate}
    className="max-w-5xl"
>
    <div className="grid gap-6 md:grid-cols-[14rem_minmax(0,1fr)] print:block">
        <div className="flex flex-col gap-2 md:sticky md:top-4 md:self-start">
            <VisitFormOutline
                after={[
                    {
                        id: 'next',
                        label: 'Next visits',
                        targetId: 'next-heading',
                    },
                ]}
                onJump={closeSheet}
            />
            <VisitFormAdd look="row" onAdd={closeSheet} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
            <VisitFormDate />
            <VisitFormForms />
            <BookNextVisit headingId="next-heading" />
            <VisitFormFeedback />
            <VisitFormActions />
        </div>
    </div>
</VisitForm>
```

Parts: `VisitFormDate`, `VisitFormForms`, `VisitFormAdd`, `VisitFormFeedback` and `VisitFormActions`, in that order
without children. `className` styles the container they share, and wins over its own classes. `VisitFormActions` shows **Cancel** when the host passes `onCancel`; leaving the visit, and asking
about unsaved changes, is the host's navigation.

## Printing

In print each form is its `EventFormSummary`: its heading, then what was recorded, its fields, feedback and notes
being for the screen only. The visit date prints as text (`Visit date: …`). With `look="sheets"` each sheet starts a
page headed by the visit's `printHeader`, such as her name and the clinic, and its own date, in place of that line. The outline, the add menu, the feedback,
the actions, a form's chevron, **Edit** and **Remove**, and what a form asks above its fields do not print. The
browser's own print prints the forms that are open as records; a folded form prints its heading alone, and a saved
form not opened prints nothing under its heading.

`VisitFormPrint`, not in the default children, is a **Print** menu with two choices: **What was recorded**, each form
listing its answered fields, and **Blank forms**, each listing every field the rules show with room to write, to fill
by hand and type in later. `useVisitFormActions().print('record' | 'blank')` does the same from a host's own button.
Either opens every form, shows every folded one, waits until each has loaded, then prints; once printed, the forms
folded by hand fold again and blank mode is put away. The forms it opened stay open. While it waits the menu reads
**Preparing…** and is disabled.

```tsx
<VisitForm trackedEntityId={personId} orgUnitId={clinicId} date={date}>
    <VisitFormDate />
    <VisitFormForms />
    <VisitFormAdd />
    <VisitFormFeedback />
    <div className="flex flex-wrap items-center justify-between gap-2">
        <VisitFormPrint />
        <VisitFormActions />
    </div>
</VisitForm>
```

## Source

A source decides what a visit is: which forms are on the page, what can be added, what a form asks before saving, and
how the visit is saved. It is two hooks. `useLoad(subject)` reads what the visit stands on and says `loading`, `failed`
or `ready`, with an optional `notice` shown above the visit as a warning. `useSession(subject, loaded)` holds the visit
being built; the form mounts it once `useLoad` is ready. `loaded` stays the same value from render to render while it
is the same read: a new one says the visit was read again. The subject is what the props say, live: `trackedEntityId`,
`orgUnitId`, `date`, `addEventId` and `offerStage`.

The default is `createTrackerVisitSource({ client })`, which is everything above: her events at the clinic on the date,
a new enrolment with a form of a programme she is not in, and one tracker import. `source` is read when the visit
opens, so a source made inline is kept.

| The source's session                                                       | The form                                                                                           |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Which forms are on the page, saved or not, opened or not                   | Focus, folding, the outline, the status line                                                       |
| What can be added; what adding does (an enrolment to start, ids made once) | The add menu's open state and its filter                                                           |
| What a form asks before saving, its answers and their errors               | Drawing those fields; focusing them                                                                |
| Building and sending the save; what a refusal means for each form and part | Collecting the forms and parts; busy, Saved, Nothing to save, the Complete question, announcements |
| What parts read (`reads`)                                                  | Dirty; `onSaved`, `onDirtyChange`, `onCancel`                                                      |

`reads` is optional. Under a session without it, `useVisitFormVisit`, `useVisitFormEnrollments` and
`useVisitFormEvents` throw.

A source of one fixed form, saved elsewhere:

```tsx
const bookSource: VisitSource<null> = {
    useLoad: () => ({ status: 'ready', loaded: null }),
    useSession: ({ trackedEntityId, orgUnitId }) => {
        const [saved, setSaved] = useState(false)
        const entry = {
            key: weighingId,
            title: 'Weighing',
            context: 'Under-fives',
            programId,
            programStageId,
            trackedEntityId,
            orgUnitId,
            saved,
            open: true,
        }
        return {
            settings: { calendar: 'gregorian', dateFormat: 'YYYY-MM-DD' },
            entries: [entry],
            addable: [],
            add: () => undefined,
            addScheduled: () => undefined,
            addStage: () => undefined,
            remove: () => {},
            open: () => {},
            asks: [],
            answer: () => {},
            begin: () => [],
            lacking: () => [],
            save: async ({ forms }) => {
                await keepInBook(forms.map(({ event }) => event))
                setSaved(true)
                return {
                    ok: true,
                    eventIds: forms.map(({ key }) => key),
                    enrollmentIds: [],
                }
            },
        }
    },
}
```

See `/blocks/visit-form` in the docs.
