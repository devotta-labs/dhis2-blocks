/** A programme's name as a tag beside a stage's; read after it as `· <programme>`. */
export const ProgrammeTag = ({ name }: { name: string }) => (
    <span className="max-w-full shrink-0 rounded-dhis2-sm bg-dhis2-neutral-fill px-1.5 py-0.5 text-xs font-normal wrap-anywhere text-dhis2-foreground">
        <span className="sr-only">· </span>
        {name}
    </span>
)
