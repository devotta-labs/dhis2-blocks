# Visit Viewer

One visit of a person at a clinic, read: when, what the rules flag, each stored form as its summary, and what was
booked in the same sitting.

```sh
pnpm dlx shadcn@latest add devotta-labs/dhis2-blocks/visit-viewer
```

```tsx
<VisitViewer trackedEntityId={personId} orgUnitId={clinicId} date={date} />
```

It is the companion of `visit-form`: the same props and the same `VisitSource`, so a source that serves the form serves
the viewer. It changes nothing: no edit, save or print buttons. It needs the DHIS2 app-runtime provider and a React
Query `QueryClientProvider`.

Props: `trackedEntityId`, `orgUnitId`, `date` (`YYYY-MM-DD`), `source?`, `client?`, `headingLevel?`, `collapsible?`,
`defaultOpen?`, `open?`, `onOpenChange?`, `children?`, `className?`. `headingLevel` is `2` (the default) or `3`: the visit's heading; its forms and `Next visits` are one
deeper, and the forms' sections and notes one deeper again.

## Collapsed

With `collapsible` the visit's heading is a button that closes the visit to its heading and one line, and opens it
again: `defaultOpen` (`true` by default) says how it starts, and `open` with `onOpenChange` lets the host hold it. The
line says the visit: its forms' names, `<n> to look at` when the rules flag any, `Completed` when every form is, and
`Next visit <date>`, the soonest booked. What is not so is not said. A closed visit keeps its forms loaded, hidden, so
the count of flags is true; a list of closed visits loads every form in it.

## Parts

Without `children` the viewer draws these, in this order. Each carries `data-slot` and takes `className`.

| Part                | Draws                                                                                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VisitViewerHeader` | `Visit on <date>` in the visit's calendar, then `1 form` or `<n> forms`. Its `children`, such as a host's actions, sit beside the heading             |
| `VisitViewerFlags`  | Each rule warning and error across the forms, one line each: the field and its answer, the message, then the form. Nothing with none                  |
| `VisitViewerForms`  | Each stored form, a `section` named `<stage> · <programme>`: its own date when it is not the visit's, `Completed` and by whom, the summary, the notes |
| `VisitViewerBooked` | `Next visits`: what was booked in the same sitting, each its stage, programme and day. Nothing with none                                              |
| `VisitViewerEmpty`  | `Nothing recorded on this date`, while the visit has no stored form                                                                                   |

The parts throw a plain error outside `VisitViewer`.

## Reading the visit

The viewer mounts the source's `useLoad`, behind a skeleton; a failed load shows its message, and a `notice` shows above
the visit as a warning. Once ready it mounts `useSession` and reads the entries that are `saved`, the `settings` and
`reads`; it calls nothing else on the session. It is keyed by person, clinic and date: another date is another visit.
Each new `loaded` from `useLoad` mounts the session afresh, so a visit changed elsewhere reads as stored once her record
is read again; a source keeps its `loaded` the same object while it is the same read.

## Width

The viewer fills its container; the host's pane, or `className`, decides how wide it is. Each form's sections sit side
by side in as many columns as fit (`EventFormSummary`'s `columns`), and a label goes over its answer in a narrow
column. The flags, the notes and `Next visits` keep to a reading width however wide the pane is.

## Forms

Each form is an `EventForm` for the entry's event, dated by the entry's day, with `blame="off"`, and as its children
only `EventFormSummary` with `flags` and `columns`, and a part that reports `useEventFormFlags()` to the viewer. Each form loads its
stage and rules, so five forms cost five loads. A form takes its values once, when it opens, so each first drops
the copy of its event another form may have left in the query cache (`eventFormQueryKeys.event`) and opens on the
event as DHIS2 holds it now.

`Completed`, who completed it, the notes and `Next visits` come from `reads.visit.record`, the stored event by id. Under
a source without `reads` the viewer shows the forms and their flags, and none of those. Only `COMPLETED` is said; any
other status says nothing.

The header leaves out the clinic: neither the session nor `reads` carries its name.

## Flags

The list gathers each form's warnings and errors in page order, forms in the visit's order, each as
`<field> <answer>: <message> · <stage>`; a message on the form as a whole has no field. Messages that speak to
completing are left out. It is bordered whole in the warning colour, or in the error colour once any flag is an error,
and is a region named by how many there are, `<n> to look at`, with no heading of its own.

## Booked in the same sitting

DHIS2 does not link a scheduled event to the visit that booked it. `bookedWith(record, visitEvents, date)` lists her
events that are not the visit's own, are scheduled after the visit's day, are still ahead (`SCHEDULE` or `OVERDUE`, with
no visit date), and were created on a day the visit was typed in, soonest first. Those days are the ones, on or after
the visit's day, that one of its events was created on: a visit typed in the next morning books that morning, and is
still matched, while an event of the visit that was itself booked weeks before says nothing of this sitting. Days are
compared as stored strings (`storedDay`), with no calendar arithmetic.
