import i18n from '@dhis2/d2-i18n'
import { useDueAndMissedContext } from './context'

const AS_IS = { interpolation: { escapeValue: false } }

/** Names the programmes whose events could not be read, so a short list is not taken for a full one. */
export const DueAndMissedNotice = () => {
    const { unavailable } = useDueAndMissedContext()
    if (unavailable.length === 0) {
        return null
    }
    return (
        <div className="flex flex-col gap-1 text-sm text-dhis2-muted-foreground">
            {unavailable.map(({ programId, programName }) => (
                <p key={programId} className="m-0">
                    {programName === undefined
                        ? i18n.t(
                              'A programme could not be read. What is due there is not shown.'
                          )
                        : i18n.t(
                              '{{program}} could not be read. What is due there is not shown.',
                              { program: programName, ...AS_IS }
                          )}
                </p>
            ))}
        </div>
    )
}
