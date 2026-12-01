import { cn } from '@/components/dhis2/ui/cn'
import type { ReactNode } from 'react'

/** The centred column a page's content sits in, as wide as the app bar's. */
export function Column({
    children,
    className,
}: {
    children?: ReactNode
    className?: string
}) {
    return (
        <div
            className={cn(
                'mx-auto w-full max-w-6xl px-4 py-6 print:p-0',
                className
            )}
        >
            {children}
        </div>
    )
}
