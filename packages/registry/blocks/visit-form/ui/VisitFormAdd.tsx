import i18n from '@dhis2/d2-i18n'
import { useState } from 'react'
import { Button } from '@/components/dhis2/ui/button'
import { Field, FieldLabel } from '@/components/dhis2/ui/field'
import { Input } from '@/components/dhis2/ui/input'
import { useVisitFormContext } from './context'

/** The forms she can have now, by name with the programme beside it, filtered as typed; the first added closes it. */
export const VisitFormAdd = () => {
    const { formId, addable, adding, setAdding, add } = useVisitFormContext()
    const [query, setQuery] = useState('')
    const menuId = `${formId}-add-menu`
    const needle = query.trim().toLocaleLowerCase()
    const shown = addable.filter(({ stage, program }) =>
        `${stage.name} ${program.name}`.toLocaleLowerCase().includes(needle)
    )
    let empty: string | undefined
    if (addable.length === 0) {
        empty = i18n.t('No form to add')
    } else if (shown.length === 0) {
        empty = i18n.t('No form matches')
    }
    return (
        <div className="flex flex-col gap-3">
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
                                <li
                                    key={
                                        each.scheduledEvent?.event ??
                                        `${each.program.id}/${each.stage.id}`
                                    }
                                >
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="w-full justify-start gap-2"
                                        onClick={() => add(each)}
                                    >
                                        <span>{each.stage.name}</span>{' '}
                                        <span className="text-dhis2-muted-foreground">
                                            {each.program.name}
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
