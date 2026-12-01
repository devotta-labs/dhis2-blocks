import type { ReactNode } from 'react'

/** A page's heading with its actions beside it, then its content. */
export function Page({
    title,
    titleId,
    actions,
    children,
}: {
    title: string
    titleId?: string
    actions?: ReactNode
    children?: ReactNode
}) {
    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 id={titleId} className="m-0 text-2xl font-semibold">
                    {title}
                </h1>
                {actions}
            </div>
            {children}
        </div>
    )
}
