export const eventFormQueryKeys = {
    all: ['event-form'] as const,
    /** The stored event a form edits. */
    event: (eventId: string | undefined) =>
        [...eventFormQueryKeys.all, 'event', eventId] as const,
}
