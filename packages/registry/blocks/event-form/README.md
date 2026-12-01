# Event Form

Enter or edit one event of a program stage, with every program rule applied.

```sh
pnpm dlx shadcn@latest add devotta-labs/dhis2-blocks/event-form
```

`EventForm` loads the stage's sections and data elements, shows each through `ValueInput` (a coordinate through
`LocationInput`), and runs the stage's program
rules on every commit: a rule hides a field or section, sets a value, makes a field required, limits options or shows a
message. Save sends the event in one tracker import, Complete sends it completed, and DHIS2's errors land on the shown
fields they name. Until DHIS2 answers, every field is read-only, drawn as it was; after 15 seconds the form offers
`Stop waiting`, and then ignores the late answer. A save shows `Saved` by the buttons until the next edit
(`confirmSaved="off"` for a host that confirms its own way). Give it `eventId` to edit an event; without it the form creates one at `orgUnitId`. It needs the DHIS2
app-runtime provider and a React Query `QueryClientProvider`. The stage and its rules load together, behind a skeleton,
so the form opens ready to type in.

```tsx
<EventForm
    programId={programId}
    programStageId={stageId}
    orgUnitId={orgUnitId}
    enrollmentId={enrollmentId}
    onSaved={({ eventId, status }) => close(eventId, status)}
    onDirtyChange={setDirty}
/>
```

A field a rule set, made required or gave fewer options has one marker beside its label (`Set automatically`,
`Required here` or `Fewer options`, `blame="markers"`, the default) that opens why: what each rule did in plain words
(`Set to 300 because Weight (kg) is 150.`), the answers it read, each on the form a button to its field, then what it
read outside the form as plain text with where it came from (`Birth date (from the enrolment): Jan 18, 1991`,
`Smoking (Care at birth): Yes`), the rule's name, and its condition behind `Show rule`. Rule messages show under the
field without the rule's name, a warning or an error after the word `Warning:` or `Error:`; a field the rules only give
messages has no marker. A set field is read-only, its reason (`Set by rule "Paracetamol dose" because Weight (kg) is
150`) read with it by screen readers. Tab goes field to field, passing the markers, which a pointer opens. Fields and sections a rule hid are listed at the
end of their section, closed until pressed. A field or section a rule stops hiding simply appears. After each change,
screen readers hear what the rules changed (`Pregnant shown.`). With `blame="off"` the rules apply the same, a set field
reads `Set by a program rule`, hidden fields simply leave the form, and the changes are still announced. An empty
required field says `Required` only after a Save or Complete it held back. When a commit removes the focused element,
focus goes on to the next field.

A date or date-and-time data element the stage does not allow future dates for (`allowFutureDate` off, DHIS2's default)
says `A date in the future is not allowed` under a value whose day is after today, as soon as it holds one, and holds
back Save and Complete under either validation strategy; DHIS2 itself would store it. The event date takes any day, as
in the Capture app.

A program with a non-default category combination gets one required choice per category after the event date, offering
only the options the user may write to, that apply to the org unit (or an ancestor) and whose dates include the event
date. A chosen option the event date no longer covers stays, says why and holds back Save. The choices are sent as
`attributeCategoryOptions`. Programs with the default combination show none.

A stage whose feature type is `POINT`, `POLYGON` or `MULTI_POLYGON` gets a location field after the categories, not
required: `LocationInput` from `location-input`, a `Coordinate` for a point stage and an `Area` for the others, placed
against the event's org unit, whose name and geometry the form fetches. With `locationWarnKm`, a point further than
that from a point org unit is a warning, never a reason to hold back Save. The location is sent as the event's
`geometry`, of the stage's feature type since DHIS2 refuses any other (E1012): an area goes to a `MULTI_POLYGON` stage
as a multi-polygon of one part, and a stored one of one part opens as an area the field can change. A cleared location
goes as `null`; an area with holes or several parts is shown read-only and sent back as it is. DHIS2's errors about the
geometry are shown on the field. The maps load OpenStreetMap's tiles, which tell OpenStreetMap the area being looked at; `mapTiles` gives a tile
server of your own, or `null` for no background.

A data element of value type `COORDINATE` is a point on `LocationInput` too, said against the same org unit and stored
as `[lng,lat]`. It takes the rules, required marks, messages and read-only states as every other field does, and text
that is not a coordinate holds back Save as an invalid value would.

`history` gives each data element's earlier values, newest first, by data element id (`{ [id]: [{ occurredAt, value }] }`). A
field with some has an `Earlier values for <label>` button on its label row that opens them in a popover: each value as
the element's value type shows it (an option shows its name) with the day it was recorded, and for a number with two or
more values a line over them. Nothing is fetched when it opens; the form stays clean until it is asked.

`EventFormNotes` lists the event's notes, oldest first, with who wrote each and when, and a box for one more. The note
goes with the next Save or Complete, under an id made for it, makes the form dirty, and is listed once DHIS2 has saved
it; the notes listed are never changed or sent back. A read-only form lists them without the box.

A completed event offers `Reopen` to a user who holds `F_UNCOMPLETE_EVENT` (or `ALL`) and may enter data in the stage,
as the Capture app does; DHIS2 refuses anyone else (`E1083`). On a stage that blocks entry it is the one action, with
`This event is completed and locked`; elsewhere it sits with Save. It sends the event as DHIS2 holds it, as active,
never what was typed since or what the rules changed, which stays in the form unsaved. It saves as Save does, then the
form is an active event, `onSaved` gets `ACTIVE`, and `Reopened` is announced. The user's authorities load with the
stage.

DHIS2's refusals of the program (`E1091`), of the org unit for the program (`E1029`) and of the org unit (`E1000`) read
as plain sentences with the program's and org unit's names (`Ngelehun CHC is not set up for Child Programme. (E1029)`),
else DHIS2's own text.

## Collecting the event instead of saving it

A host that sends several forms in one import passes `controller` from `useEventFormController()` and renders its own
buttons: the form then draws no Save, Complete or Reopen (`EventFormActions` draws nothing, placed or not) and calls no
`onSaved`. `controller.collect()` checks the form as Save does, shows what blocks it, leaves focus where it is and
returns `{ ok: true, eventId, event, changed, warnings }`, the event Save would send, without sending it.
`collect('COMPLETED')` returns the event completed, with the warnings on completing instead of the dialog. `changed` is
false for a stored event nothing was changed in, and true when Complete would change only its status. A form nothing can be entered in (a locked completed event, a stage the
user cannot write) returns `{ ok: true, changed: false }` with no event; a form that cannot be collected right now
returns `{ ok: false, reason }`, with `blocked`, `loading`, `unbound`, or `saving` while a save the form started before
it was given the controller is in flight (under a controller it starts none).

After the host's import, `placeReport(report)` puts the errors of a refused import that name this form's event on their
fields, and those that name no field under `EventFormFeedback` as `Didn't save`; `unplacedErrors(report, eventIds)`
gives the host the rest (enrolment, person and unnamed). `markSaved()` takes what the last `collect` returned as saved,
without a word: edits made since stay unsaved. `focusFirstError()` focuses the first field that blocked. For the
host's own import the block exports `TrackerPayload`, `TrackerEventPayload`, `ImportReport`, `reportIn` (the report in
a refusal's body), `IMPORT_PARAMS` and `generateUid`.

`occurredAt` is the event's date as a `YYYY-MM-DD` day when the host owns it: the form shows no date field and the
event carries that day, new or stored; a stored event keeps its stored time of day while the day is its own.
`newEnrollment={{ enrollment, enrolledAt, occurredAt }}` is for an enrolment the host imports with the event: the event
carries that enrolment id, the rules see an enrolment with those dates and no attributes, and nothing is fetched for it.
`newEventId` is the id a new event is created under, for a host that names the event before it is saved, such as in
another object of the same import; without it the form makes one.

```tsx
const booking = useEventFormController()

<EventForm
    programId={programId}
    programStageId={stageId}
    orgUnitId={orgUnitId}
    newEnrollment={{ enrollment: enrollmentId, enrolledAt: today, occurredAt: today }}
    occurredAt={visitDate}
    controller={booking}
/>
```

Parts: `EventFormFields` (the form's status, the event date unless the host dates it, the categories, the location and the sections), `EventFormFeedback` (what the rules say
of the whole form), `EventFormNotes` (the notes) and `EventFormActions` (what to fix, Save, Complete and Reopen). Without children
the form shows all four, in that order; place them yourself to put something between them, or leave one out.
`EventFormOutline` (the named sections as links, below) is never shown unless placed.

See `/blocks/event-form` in the docs for a live example, and `/playground/event-form` for a lab with every rule effect,
each value type and DHIS2 refusing a save.

`onUnsavedRuleChanges(count)` is called when the number of answers the rules alone changed since DHIS2 last saved the
event changes, such as a stored dose a rule now sets otherwise or a stored answer a rule now hides: 0 once there are
none, or once the user changes anything. It never makes the form dirty.

A named section's name is a heading, at `headingLevel` (2 by default, under the page's `h1`; 3 when the form sits under
a heading of its own), with the id `outline.sections[i].anchorId` and `tabIndex={-1}`, so a host can scroll to it and
move focus there. `onOutlineChange(outline)` is called once the form has loaded and whenever the outline changes, never
twice with an equal one, so a host can keep it in state. `outline` is `{ formId, sections }`, each section in the stage's
order with:

- `id`, `name` (absent for a stage without sections, which is one unnamed section) and `anchorId`, its heading's id;
- `hidden`: the rules hide every field in it, or it has none, so it is not a place to jump to. A section a rule hides
  as a whole has no heading; one whose fields the rules hide one by one keeps its heading under `blame="markers"`,
  over the list of its hidden fields;
- `empty`: it has no fields at all, so it is hidden by no rule;
- `warnings`, `errors`: the rule warnings and errors shown in it now;
- `missing`: its empty required fields shown now, required by the stage or by a rule; live, before any Save;
- `blocking`: its fields that held back the last Save or Complete (or the controller's last `collect`), 0 before any.
  The event date, categories and location sit above the first section, so one of them held back counts toward it.

`EventFormOutline` is a part for a long form, not in the default children: place it beside `EventFormFields` (the
layout is yours; the block draws nothing fixed or sticky). It is a `nav` named `Sections of <stage>` listing the shown
named sections in order, each a link to its heading: pressing one scrolls the heading to the top, smoothly unless the
user prefers reduced motion, and moves focus to it. The section in view is `aria-current="location"`, followed as the
page or the nearest scrolling container scrolls. A section with rule messages says how many (`2 flags`), one with empty
required fields how many are left (`3 left`); after a Save or Complete it held back, `To fix` instead of both. Sections
the rules hide are not links but named once under the list (`Cough, Diarrhoea hidden by rules`), and leave it when the
rules show them. When the rules hide the section whose heading has focus, focus goes on to the next shown heading. It
reads the outline `onOutlineChange` reports, so the two never disagree. For a host's own outline, the block exports
`useCurrentAnchor(anchorIds)` (the one in view, following a heading that appears later; scrolled to the end, the one a
jump focused, else the last one in view), `jumpTo(anchorId)` (any element, made focusable from script if it is not,
scrolled at once under reduced motion), `useHeadingFocusMovesOn(anchorIds)` (focus on a heading that leaves goes to the
next one still there), `OutlineLink` (a link marked and styled as the outline's, with its badges) and
`outlineBadges(section)` (what the outline says beside a section).

```tsx
<EventForm
    programId={programId}
    programStageId={stageId}
    orgUnitId={orgUnitId}
    className="max-w-4xl"
>
    <div className="grid gap-6 md:grid-cols-[12rem_minmax(0,1fr)]">
        <EventFormOutline className="md:sticky md:top-4 md:self-start" />
        <div className="flex min-w-0 flex-col gap-6">
            <EventFormFields />
            <EventFormActions />
        </div>
    </div>
</EventForm>
```

## Printing the form

`EventFormSummary` is the form as text, for printing; it is not in the default children. It lists the event date
unless the host dates the form, then each section the rules show, its name a heading over a list of label and answer.
As a record it lists only the answered fields, each answer as its value type reads (an option by its name, a yes/no as
`Yes` or `No`, an org unit or a file by its name), and only the sections with one; with nothing answered it says
`Nothing recorded`. With `blank` it lists every field the rules show, answered or not, and prints no answer: a field
with six options or fewer, or a yes/no, gets a box per option (leaving out the options the rules hide), a long text
three ruled lines and every other field one, and a required field says `Required` after its label. Fields and sections
the rules hide are left out in both, and so are the categories and the location. Its headings are at `headingLevel`
and carry no id, so it can sit beside `EventFormFields`.

```tsx
<EventForm programId={programId} programStageId={stageId} orgUnitId={orgUnitId}>
    <div className="print:hidden">
        <EventFormFields />
    </div>
    <EventFormSummary className="hidden print:block" />
    <EventFormActions />
</EventForm>
```

With `flags`, a record also says what the rules warn about: an answer with rule messages of kind `warning` or
`error` is marked with an icon, its messages listed under it after the word `Warning:` or `Error:`, and a flagged field
with no answer gets a row of its messages. The form's own messages are listed above the sections. Messages that speak to
completing (`warningOnComplete`, `errorOnComplete`) are left out. Off by default, and never with `blank`.

With `columns`, a record is laid out for a screen of any width: its sections side by side in as many columns as fit, each
at least 24rem wide, each label as wide as its section's labels need up to 60% of the column, and a label over its
answer in a column under 18rem. Print is one column either way. Off by default.

`useEventFormFlags()`, called inside `EventForm`, gives the same warnings and errors as data, in page order: those on
the fields the rules show (`{ fieldId, label, value?, kind, text }`, `value` the answer as the summary reads it), then
the form's own (`{ kind, text }`).

`eventFormQueryKeys.event(eventId)` is the query key the form reads its stored event under, for a host that must drop
or refresh it; a form takes its values once, when it opens.

`onValuesChange(values)` is called with the form's values by data element id, as the rules settle them (a value a rule
set included, a field it hid left out), once the form has loaded and whenever a commit changes them; never per
keystroke, and never twice with equal values.

The rules run again on the values they set or clear until the answers settle, at most 4 times, so a rule reading a
field another rule set sees the new value however long the chain. Rules that hide or set each other's fields stop at 4
runs, with a warning in development. A commit to an answer no rule reads runs no rule, and the next runs start from the
values the last ones settled on, so a commit that leaves a chain as it was confirms it in one run (`settleRules` in
`program-rules`, whose `overlay`, `explain` and `outsideReads` the form also uses).
