import i18n from '@dhis2/d2-i18n'
import { useEffect, useId } from 'react'
import type { ReactNode } from 'react'
import { useNextVisitsContext } from './context'

/** The heading, "Next visits" by default, that names the section; `tabIndex={-1}` lets a jump focus it. */
export const NextVisitsHeading = ({
    id,
    children,
}: {
    id?: string
    children?: ReactNode
}) => {
    const { headingLevel, setHeadingId } = useNextVisitsContext()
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
            {children ?? i18n.t('Next visits')}
        </Tag>
    )
}
