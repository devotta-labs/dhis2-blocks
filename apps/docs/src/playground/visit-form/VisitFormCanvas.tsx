import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Button } from '@/components/dhis2/ui/button'
import { cn } from '@/components/dhis2/ui/cn'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/dhis2/ui/dialog'
import {
    useVisitFormActions,
    VisitForm,
    VisitFormActions,
    VisitFormAdd,
    VisitFormDate,
    VisitFormFeedback,
    VisitFormForms,
    VisitFormOutline,
    VisitFormPrint,
    type VisitFormSaved,
    type VisitSource,
} from '@/components/visit-form'

interface Props {
    trackedEntityId: string
    orgUnitId: string
    personName: string
    clinicName: string
    date: string
    outline: boolean
    width: 'desktop' | 'phone'
    look: 'rules' | 'sheets'
    sections: 'all' | 'current'
    source?: VisitSource
    stageIds: readonly string[]
    onDateChange(date: string): void
    onSaved(saved: VisitFormSaved): void
    onDirtyChange(dirty: boolean): void
}

const AddOnOpen = ({ stageIds }: { stageIds: readonly string[] }) => {
    const { addStage } = useVisitFormActions()
    const [next, setNext] = useState(0)
    const added = useRef(-1)
    useEffect(() => {
        const stageId = stageIds[next]
        if (stageId === undefined || added.current >= next) return
        added.current = next
        addStage(stageId)
        setNext(next + 1)
    }, [addStage, next, stageIds])
    return null
}

const useWide = (root: RefObject<HTMLElement | null>, fallback: boolean) => {
    const [wide, setWide] = useState<boolean>()
    useEffect(() => {
        const element = root.current
        if (!element) return
        const observer = new ResizeObserver(([entry]) => {
            if (!entry) return
            const rem = Number.parseFloat(
                getComputedStyle(document.documentElement).fontSize
            )
            setWide(entry.contentRect.width >= 48 * rem)
        })
        observer.observe(element)
        return () => observer.disconnect()
    }, [root])
    return wide ?? fallback
}

const ThisVisit = ({ sections }: { sections: 'all' | 'current' }) => {
    const [open, setOpen] = useState(false)
    const jumped = useRef(false)
    const leave = () => {
        jumped.current = true
        setOpen(false)
    }
    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (next) jumped.current = false
                setOpen(next)
            }}
        >
            <DialogTrigger
                render={
                    <Button
                        variant="outline"
                        size="sm"
                        className="self-start"
                    />
                }
            >
                This visit
            </DialogTrigger>
            <DialogContent finalFocus={() => !jumped.current}>
                <DialogHeader>
                    <DialogTitle>This visit</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-2">
                    <VisitFormOutline sections={sections} onJump={leave} />
                    <VisitFormAdd look="row" onAdd={leave} />
                </div>
            </DialogContent>
        </Dialog>
    )
}

const Visit = ({
    personName,
    clinicName,
    outline,
    wide,
    look,
    sections,
    stageIds,
}: Pick<
    Props,
    'personName' | 'clinicName' | 'outline' | 'look' | 'sections' | 'stageIds'
> & { wide: boolean }) => {
    return (
        <>
            <AddOnOpen stageIds={stageIds} />
            <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-lg font-semibold">Visit</h2>
                <VisitFormPrint />
            </div>
            <p className="m-0 hidden text-sm print:block">
                {personName} · {clinicName}
            </p>
            <div
                className={cn(
                    'grid gap-6',
                    outline && wide && 'grid-cols-[14rem_minmax(0,1fr)]'
                )}
            >
                {outline && wide ? (
                    <aside
                        className={cn(
                            'sticky top-4 flex flex-col gap-2 self-start',
                            look === 'sheets' &&
                                '[--dhis2-accent:var(--dhis2-background)]'
                        )}
                    >
                        <VisitFormOutline sections={sections} />
                        <VisitFormAdd look="row" />
                    </aside>
                ) : null}
                <div className="flex max-w-2xl min-w-0 flex-col gap-6">
                    <VisitFormDate />
                    <VisitFormForms look={look} />
                    {outline ? null : <VisitFormAdd />}
                    <VisitFormFeedback />
                    <div
                        className={cn(
                            'sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-dhis2-border px-4 py-3 print:hidden',
                            look === 'sheets'
                                ? 'bg-dhis2-accent'
                                : 'bg-dhis2-background'
                        )}
                    >
                        {outline && !wide ? (
                            <ThisVisit sections={sections} />
                        ) : null}
                        <VisitFormActions />
                    </div>
                </div>
            </div>
        </>
    )
}

/**
 * The visit on a canvas of `width`, its forms drawn with `look` and its outline listing `sections`; the new forms of
 * the example added as it opens.
 */
export const VisitFormCanvas = ({
    trackedEntityId,
    orgUnitId,
    date,
    width,
    source,
    onDateChange,
    onSaved,
    onDirtyChange,
    ...visit
}: Props) => {
    const root = useRef<HTMLDivElement>(null)
    const wide = useWide(root, width === 'desktop')
    return (
        <div
            ref={root}
            className={cn(
                '@container w-full min-w-0 rounded-lg p-4 print:bg-transparent',
                visit.look === 'sheets'
                    ? 'bg-dhis2-accent'
                    : 'bg-dhis2-background',
                width === 'phone' && 'mx-auto max-w-[390px]'
            )}
        >
            <VisitForm
                trackedEntityId={trackedEntityId}
                orgUnitId={orgUnitId}
                date={date}
                onDateChange={onDateChange}
                onSaved={onSaved}
                onDirtyChange={onDirtyChange}
                source={source}
                className="max-w-none"
            >
                <Visit {...visit} wide={wide} />
            </VisitForm>
        </div>
    )
}
