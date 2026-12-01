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
import i18n from '@dhis2/d2-i18n'
import type { RefObject } from 'react'
import { useBeforeUnload, useBlocker } from 'react-router-dom'

/** Asks before leaving the page while `unsaved` holds true: in the app, a dialog; on a reload or closing the tab, the browser's own question. A move to a path `stays` accepts is not leaving. */
export function LeaveGuard({
    unsaved,
    description,
    stays,
}: {
    unsaved: RefObject<boolean>
    description: string
    stays?: (pathname: string) => boolean
}) {
    const blocker = useBlocker(
        ({ nextLocation }) =>
            unsaved.current === true && stays?.(nextLocation.pathname) !== true
    )
    useBeforeUnload((event) => {
        if (unsaved.current) event.preventDefault()
    })
    return (
        <AlertDialog
            open={blocker.state === 'blocked'}
            onOpenChange={(open) => {
                if (!open && blocker.state === 'blocked') blocker.reset()
            }}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {i18n.t('Leave without saving?')}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>
                        {i18n.t('Keep editing')}
                    </AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        onClick={() => {
                            if (blocker.state === 'blocked') blocker.proceed()
                        }}
                    >
                        {i18n.t('Leave without saving')}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}
