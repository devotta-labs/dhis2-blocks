import i18n from '@dhis2/d2-i18n'
import { useEffect, useId } from 'react'
import type { ReactNode } from 'react'
import { useDueAndMissedContext } from './context'

/** The heading, "Due and missed" by default, that names the section; `tabIndex={-1}` lets a jump focus it. */
export const DueAndMissedHeading = ({
    id,
    children,
}: {
    id?: string
    children?: ReactNode
}) => {
    const { headingLevel, setHeadingId } = useDueAndMissedContext()
    const generated = useId()
    const headingId = id ?? generated
    useEffect(() => {
        setHeadingId(headingId)
        return () => setHeadingId(undefined)
    }, [setHeadingId, headingId])
    const Tag = `h${headingLevel}` as const
    return (
        <Tag
            id={headingId}
            tabIndex={-1}
            className="m-0 text-lg font-semibold text-dhis2-foreground outline-none"
        >
            {children ?? i18n.t('Due and missed')}
        </Tag>
    )
}
