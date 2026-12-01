/**
 * A form's name as written, each bracketed part, such as a paper form's code (`(MCH-001A)`), kept on one line: a
 * hyphen inside it would otherwise let the line break there.
 */
export const FormName = ({ name }: { name: string }) =>
    name.split(/(\([^()]*\))/).map((part, at) =>
        at % 2 === 1 ? (
            // oxlint-disable-next-line react/no-array-index-key -- the parts of one name, in order
            <span key={at} className="whitespace-nowrap">
                {part}
            </span>
        ) : (
            part
        )
    )
