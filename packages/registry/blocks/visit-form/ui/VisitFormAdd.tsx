// The entry the combobox component imports, so the trigger shares its root's context.
import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import i18n from '@dhis2/d2-i18n'
import { IconAdd16 } from '@dhis2/ui-icons'
import { useMemo, useRef, useState } from 'react'
import { Button } from '@/components/dhis2/ui/button'
import {
    Combobox,
    ComboboxCollection,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxGroup,
    ComboboxInput,
    ComboboxItem,
    ComboboxLabel,
    ComboboxList,
} from '@/components/dhis2/ui/combobox'
import { Field, FieldLabel } from '@/components/dhis2/ui/field'
import { Input } from '@/components/dhis2/ui/input'
import type { VisitAddable } from '../source/types'
import { useVisitFormContext } from './context'

/** Whether a form matches what is typed: by name and programme, ignoring case and the spaces around it. */
const matches = ({ title, context }: VisitAddable, query: string) =>
    `${title} ${context}`
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase())

/**
 * The forms she can have now, filtered as typed; the first added closes it. A visit places one: the ids it gives its
 * controls are the visit's.
 *
 * `look` draws it: `button` (the default) is an **Add a form** button with a search field and the list under it, for
 * the visit's own column; `row` is the last row of an outline, an **Add a form** row that opens a dropdown with a
 * search at its top and the forms under it by programme. `onAdd()` is called after a form is added, such as to close
 * a dialog the control sits in.
 */
export const VisitFormAdd = ({
    look = 'button',
    onAdd,
}: {
    look?: 'button' | 'row'
    onAdd?(): void
}) => {
    const { add } = useVisitFormContext()
    const pick = (id: string) => {
        add(id)
        onAdd?.()
    }
    return look === 'row' ? <RowAdd pick={pick} /> : <ButtonAdd pick={pick} />
}

/** By name with the programme beside it, under a button. */
const ButtonAdd = ({ pick }: { pick(id: string): void }) => {
    const { formId, addable, adding, setAdding } = useVisitFormContext()
    const [query, setQuery] = useState('')
    const menuId = `${formId}-add-menu`
    const shown = addable.filter((each) => matches(each, query))
    let empty: string | undefined
    if (addable.length === 0) {
        empty = i18n.t('No form to add')
    } else if (shown.length === 0) {
        empty = i18n.t('No form matches')
    }
    return (
        <div className="flex flex-col gap-3 print:hidden">
            <Button
                id={`${formId}-add`}
                type="button"
                variant="secondary"
                className="self-start"
                aria-expanded={adding}
                aria-controls={adding ? menuId : undefined}
                onClick={() => setAdding(!adding)}
            >
                {i18n.t('Add a form')}
            </Button>
            {adding ? (
                <div id={menuId} className="flex flex-col gap-4">
                    <Field className="gap-1">
                        <FieldLabel htmlFor={`${formId}-find`}>
                            {i18n.t('Find a form')}
                        </FieldLabel>
                        <Input
                            id={`${formId}-find`}
                            type="search"
                            autoComplete="off"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                        />
                    </Field>
                    {empty === undefined ? null : (
                        <p className="m-0 text-sm text-dhis2-muted-foreground">
                            {empty}
                        </p>
                    )}
                    {shown.length === 0 ? null : (
                        <ul className="m-0 flex list-none flex-col p-0">
                            {shown.map((each) => (
                                <li key={each.id}>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="w-full justify-start gap-2"
                                        onClick={() => pick(each.id)}
                                    >
                                        <span>{each.title}</span>{' '}
                                        <span className="text-dhis2-muted-foreground">
                                            {each.context}
                                        </span>
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            ) : null}
        </div>
    )
}

interface Programme {
    value: string
    items: VisitAddable[]
}

/** The forms by programme, the programmes in the order the menu first offers them. */
const byProgramme = (addable: readonly VisitAddable[]) => {
    const groups = new Map<string, VisitAddable[]>()
    for (const each of addable) {
        const forms = groups.get(each.context)
        if (forms) forms.push(each)
        else groups.set(each.context, [each])
    }
    return [...groups].map(([value, items]): Programme => ({ value, items }))
}

/** A row under an outline that opens a dropdown: a search at its top, the forms under it by programme. */
const RowAdd = ({ pick }: { pick(id: string): void }) => {
    const { formId, addable, adding, setAdding } = useVisitFormContext()
    const programmes = useMemo(() => byProgramme(addable), [addable])
    // Set when she opens it, so the visit opening with it open does not take focus.
    const opened = useRef(false)
    // Set when a form is picked: focus goes to its heading, not back to the row.
    const added = useRef(false)
    return (
        <Combobox<VisitAddable>
            items={programmes}
            filter={matches}
            itemToStringLabel={(each) => each.title}
            isItemEqualToValue={(each, other) => each.id === other.id}
            // Nothing stays picked: each pick is a form added.
            value={null}
            onValueChange={(each) => {
                if (each === null) return
                added.current = true
                pick(each.id)
            }}
            open={adding}
            onOpenChange={(open) => {
                opened.current = open
                if (open) added.current = false
                setAdding(open)
            }}
            autoHighlight
        >
            <ComboboxPrimitive.Trigger
                id={`${formId}-add`}
                className="flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-dhis2-md border-0 bg-transparent py-1 ps-3 pe-2 text-start text-sm text-dhis2-muted-foreground outline-none hover:bg-dhis2-accent hover:text-dhis2-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-dhis2-ring focus-visible:outline-solid data-popup-open:bg-dhis2-accent data-popup-open:text-dhis2-foreground print:hidden"
            >
                <span aria-hidden="true" className="flex shrink-0">
                    <IconAdd16 />
                </span>
                {i18n.t('Add a form')}
            </ComboboxPrimitive.Trigger>
            <ComboboxContent
                sideOffset={4}
                // Its own width, not the row's, with or without the search in it.
                className="w-72 min-w-0 data-[chips=false]:not-has-[>[data-slot=input-group]]:min-w-0"
                initialFocus={() => opened.current}
                finalFocus={() => !added.current}
            >
                {addable.length === 0 ? (
                    <p className="m-0 px-3 py-2 text-sm text-dhis2-muted-foreground">
                        {i18n.t('No form to add')}
                    </p>
                ) : (
                    <>
                        <ComboboxInput
                            id={`${formId}-find`}
                            showTrigger={false}
                            aria-label={i18n.t('Find a form')}
                            placeholder={i18n.t('Find a form')}
                        />
                        <ComboboxEmpty>
                            {i18n.t('No form matches')}
                        </ComboboxEmpty>
                        <ComboboxList className="pb-1">
                            {(programme: Programme) => (
                                <ComboboxGroup
                                    key={programme.value}
                                    items={programme.items}
                                >
                                    <ComboboxLabel className="[overflow-wrap:anywhere]">
                                        {programme.value}
                                    </ComboboxLabel>
                                    <ComboboxCollection>
                                        {(each: VisitAddable) => (
                                            <ComboboxItem
                                                key={each.id}
                                                value={each}
                                                className="[overflow-wrap:anywhere]"
                                            >
                                                {each.title}
                                            </ComboboxItem>
                                        )}
                                    </ComboboxCollection>
                                </ComboboxGroup>
                            )}
                        </ComboboxList>
                    </>
                )}
            </ComboboxContent>
        </Combobox>
    )
}
