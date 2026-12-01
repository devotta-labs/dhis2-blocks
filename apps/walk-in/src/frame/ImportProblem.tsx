import { ErrorAlert } from '@/components/dhis2/ui/alert'

/** The reasons a refused import gives, or `retry`, a request to try again, when it gives none. */
export function ImportProblem({
    title,
    retry,
    reasons,
}: {
    title: string
    retry: string
    reasons: string[]
}) {
    return (
        <ErrorAlert title={title}>
            {reasons.length === 0 ? (
                <p className="m-0">{retry}</p>
            ) : (
                reasons.map((reason) => (
                    <p key={reason} className="m-0">
                        {reason}
                    </p>
                ))
            )}
        </ErrorAlert>
    )
}
