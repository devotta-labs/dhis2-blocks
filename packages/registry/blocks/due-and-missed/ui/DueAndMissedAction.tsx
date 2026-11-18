import type { ReactNode } from 'react'
import { Button } from '@/components/dhis2/ui/button'
import { buttonVariants } from '@/components/dhis2/ui/button'
import { useDueItem } from './context'

/** A button or, with `href`, a link; its name is its text and then the item's label, so ten "Start"s tell apart. */
export const DueAndMissedAction = ({
    children,
    onClick,
    href,
}: {
    children: ReactNode
    onClick?: () => void
    href?: string
}) => {
    const { label } = useDueItem()
    const content = (
        <>
            {children} <span className="sr-only">{label}</span>
        </>
    )
    return href === undefined ? (
        <Button type="button" size="sm" variant="outline" onClick={onClick}>
            {content}
        </Button>
    ) : (
        <a
            href={href}
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
        >
            {content}
        </a>
    )
}
