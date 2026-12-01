import i18n from '@dhis2/d2-i18n'
import type { MouseEvent, ReactNode } from 'react'
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/dhis2/ui/alert-dialog'
import { Button } from '@/components/dhis2/ui/button'
import { useVisitFormContext } from './context'
import { useAnnounceHeld } from './VisitFormStatus'

// The field keeps focus until the click: its commit on leaving moves the layout, which would move the button away.
const keepFocus = (event: MouseEvent) => event.preventDefault()
// Focus on the button commits the field typed in, before the forms are read.
const commitField = (event: MouseEvent<HTMLButtonElement>) =>
    event.currentTarget.focus()

/**
 * `children` first, such as `VisitFormStatus` and `VisitFormNext`, then Cancel when the host passes `onCancel`, Save
 * and Complete for every new or changed form, what they did, and one question before completing with warnings. A
 * held-back Save or Complete announces how the visit stands, with or without `VisitFormStatus`.
 */
export const VisitFormActions = ({ children }: { children?: ReactNode }) => {
    const {
        formId,
        busy,
        said,
        confirming,
        save,
        onCancel,
        confirmComplete,
        cancelComplete,
    } = useVisitFormContext()
    useAnnounceHeld()
    return (
        <>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
                {children}
                {onCancel === undefined ? null : (
                    <Button type="button" variant="ghost" onClick={onCancel}>
                        {i18n.t('Cancel')}
                    </Button>
                )}
                <Button
                    id={`${formId}-save`}
                    type="button"
                    disabled={busy !== undefined}
                    focusableWhenDisabled
                    onMouseDown={keepFocus}
                    onClick={(event) => {
                        commitField(event)
                        save()
                    }}
                >
                    {busy === 'save' ? i18n.t('Saving…') : i18n.t('Save')}
                </Button>
                <Button
                    type="button"
                    variant="secondary"
                    disabled={busy !== undefined}
                    focusableWhenDisabled
                    onMouseDown={keepFocus}
                    onClick={(event) => {
                        commitField(event)
                        save('COMPLETED')
                    }}
                >
                    {busy === 'complete'
                        ? i18n.t('Completing…')
                        : i18n.t('Complete')}
                </Button>
                {said === undefined ? null : (
                    <span className="text-sm text-dhis2-muted-foreground">
                        {said === 'saved'
                            ? i18n.t('Saved')
                            : i18n.t('Nothing to save')}
                    </span>
                )}
            </div>
            <AlertDialog
                open={confirming !== undefined}
                onOpenChange={(open) => {
                    if (!open) {
                        cancelComplete()
                    }
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {i18n.t('Complete anyway?')}
                        </AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogDescription render={<div />}>
                        <ul className="m-0 flex list-disc flex-col gap-1 ps-5">
                            {(confirming ?? []).map((warning, at) => (
                                // The same warning can come from two forms.
                                // oxlint-disable-next-line react/no-array-index-key -- a warning's text is its identity, and two may match
                                <li key={at}>{warning}</li>
                            ))}
                        </ul>
                    </AlertDialogDescription>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {i18n.t('Cancel')}
                        </AlertDialogCancel>
                        <AlertDialogAction onClick={confirmComplete}>
                            {i18n.t('Complete anyway')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}
