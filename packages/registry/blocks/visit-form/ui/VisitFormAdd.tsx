import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import i18n from '@dhis2/d2-i18n'
import { IconAdd16 } from '@dhis2/ui-icons'
import { useEffect, useMemo, useRef, useState } from 'react'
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
import type { VisitAddable } from '../source/types'
import { useVisitFormContext } from './context'

const matches = ({ title, context }: VisitAddable, query: string) =>
    `${title} ${context}`
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase())

/**
 * The forms she can have now, filtered as typed; the first added closes it. A visit places one: the ids it gives its
 * controls are the visit's.
 *
 * Either way **Add a form** opens a dropdown with a search at its top and the forms under it by programme; keys typed
 * on it go to the search. `look` draws what opens it: `button` (the default) is a button, for the visit's own column;
 * `row` is the last row of an outline. `onAdd()` is called after a form is added, such as to close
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
    return <DropdownAdd pick={pick} look={look} />
}

interface Programme {
    value: string
    items: VisitAddable[]
}

const byProgramme = (addable: readonly VisitAddable[]) => {
    const groups = new Map<string, VisitAddable[]>()
    for (const each of addable) {
        const forms = groups.get(each.context)
        if (forms) forms.push(each)
        else groups.set(each.context, [each])
    }
    return [...groups].map(([value, items]) => ({ value, items }))
}

const ROW =
    'flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-dhis2-md border-0 bg-transparent py-1 ps-3 pe-2 text-start text-sm text-dhis2-muted-foreground outline-none hover:bg-dhis2-accent-strong hover:text-dhis2-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-dhis2-ring focus-visible:outline-solid data-popup-open:bg-dhis2-accent-strong data-popup-open:text-dhis2-foreground print:hidden'

const DropdownAdd = ({
    pick,
    look,
}: {
    pick(id: string): void
    look: 'button' | 'row'
}) => {
    const { formId, addable, adding, setAdding } = useVisitFormContext()
    const programmes = useMemo(() => byProgramme(addable), [addable])
    const opened = useRef(false)
    const added = useRef(false)
    const [query, setQuery] = useState('')
    useEffect(() => () => setAdding(false), [setAdding])
    const typedOnTrigger = (
        event: Parameters<
            NonNullable<ComboboxPrimitive.Trigger.Props['onKeyDown']>
        >[0]
    ) => {
        const printable =
            event.key.length === 1 &&
            event.key !== ' ' &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey
        if (!printable) return
        event.preventDefault()
        event.preventBaseUIHandler()
        setQuery((current) => (adding ? current : '') + event.key)
        if (!adding) {
            opened.current = true
            added.current = false
            setAdding(true)
        }
    }
    return (
        <Combobox<VisitAddable>
            items={programmes}
            filter={matches}
            itemToStringLabel={(each) => each.title}
            isItemEqualToValue={(each, other) => each.id === other.id}
            value={null}
            onValueChange={(each) => {
                if (each === null) return
                added.current = true
                pick(each.id)
            }}
            inputValue={query}
            onInputValueChange={setQuery}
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
                aria-label={i18n.t('Add a form')}
                onKeyDown={typedOnTrigger}
                {...(look === 'row'
                    ? { className: ROW }
                    : {
                          render: (
                              <Button
                                  variant="secondary"
                                  className="self-start print:hidden"
                              />
                          ),
                      })}
            >
                <span aria-hidden="true" className="flex shrink-0">
                    <IconAdd16 />
                </span>
                {i18n.t('Add a form')}
            </ComboboxPrimitive.Trigger>
            <ComboboxContent
                sideOffset={4}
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
