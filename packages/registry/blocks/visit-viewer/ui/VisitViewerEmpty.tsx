import i18n from '@dhis2/d2-i18n'
import { cn } from '@/components/dhis2/ui/cn'
import { useVisitViewerContext } from './context'

/** `Nothing recorded on this date`, while the visit has no stored form; nothing otherwise. */
export const VisitViewerEmpty = ({ className }: { className?: string }) => {
    const { entries, open } = useVisitViewerContext()
    return entries.length > 0 || !open ? null : (
        <p
            data-slot="visit-viewer-empty"
            className={cn('m-0 text-sm text-dhis2-muted-foreground', className)}
        >
            {i18n.t('Nothing recorded on this date')}
        </p>
    )
}
