import i18n from '@dhis2/d2-i18n'
import { ErrorAlert } from '@/components/dhis2/ui/alert'
import { Button } from '@/components/dhis2/ui/button'
import { entryTitle, useVisitFormContext } from './context'

/** What stopped the last Save or Complete: the forms to look at, as buttons to each, and what no form owns. */
export const VisitFormFeedback = () => {
    const { problem, entries, focusEntry } = useVisitFormContext()
    if (problem === undefined) {
        return null
    }
    const forms = entries.filter(({ key }) => problem.keys.includes(key))
    let title = i18n.t('Fix these forms before saving')
    if (problem.kind === 'refused') {
        title = i18n.t("Didn't save")
    } else if (problem.attempt === 'complete') {
        title = i18n.t('Fix these forms before completing')
    }
    const items = [
        ...problem.lines.map((line) => <p key={line}>{line}</p>),
        ...forms.map((entry) => (
            <Button
                key={entry.key}
                type="button"
                variant="link"
                className="h-auto px-0"
                onClick={() => focusEntry(entry.key)}
            >
                {entryTitle(entry)}
            </Button>
        )),
    ]
    return (
        <ErrorAlert title={title} className="print:hidden">
            {items.length === 0 ? undefined : items}
        </ErrorAlert>
    )
}
