import i18n from '@dhis2/d2-i18n'
import { useDueAndMissedContext } from './context'

export const DueAndMissedEmpty = () => {
    const { items, status } = useDueAndMissedContext()
    // Until the names are read the list is already there, so only a settled empty list says so.
    if (items.length > 0 || status === 'pending') {
        return null
    }
    return (
        <p className="m-0 text-sm text-dhis2-muted-foreground">
            {i18n.t('Nothing due.')}
        </p>
    )
}
