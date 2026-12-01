import { Button } from '@/components/dhis2/ui/button'
import { cn } from '@/components/dhis2/ui/cn'
import type { VisitSource } from '@/components/visit-form'
import {
    VisitViewer,
    VisitViewerBooked,
    VisitViewerEmpty,
    VisitViewerFlags,
    VisitViewerForms,
    VisitViewerHeader,
} from '@/components/visit-viewer'

interface Props {
    trackedEntityId: string
    orgUnitId: string
    date: string
    width: 'desktop' | 'phone'
    source?: VisitSource
    onEdit(): void
}

/** The visit on a canvas of `width`, read from what is stored, with Edit and Print beside its heading. */
export const VisitViewerCanvas = ({
    trackedEntityId,
    orgUnitId,
    date,
    width,
    source,
    onEdit,
}: Props) => (
    <div
        className={cn(
            'w-full min-w-0 rounded-lg bg-dhis2-background p-4 print:bg-transparent',
            width === 'phone' && 'mx-auto max-w-[390px]'
        )}
    >
        <VisitViewer
            trackedEntityId={trackedEntityId}
            orgUnitId={orgUnitId}
            date={date}
            source={source}
            collapsible
        >
            <VisitViewerHeader>
                <div className="flex gap-2 print:hidden">
                    <Button variant="outline" size="sm" onClick={onEdit}>
                        Edit
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => window.print()}
                    >
                        Print
                    </Button>
                </div>
            </VisitViewerHeader>
            <VisitViewerFlags />
            <VisitViewerForms />
            <VisitViewerBooked />
            <VisitViewerEmpty />
        </VisitViewer>
    </div>
)
