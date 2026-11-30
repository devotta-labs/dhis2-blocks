export const recorded = <T>() => {
    const values: T[] = []
    const waiting = new Set<{
        done: (values: readonly T[]) => boolean
        resolve: () => void
    }>()
    const callback = (value: T) => {
        values.push(value)
        for (const wait of waiting) {
            if (wait.done(values)) {
                waiting.delete(wait)
                wait.resolve()
            }
        }
    }
    const until = (done: (values: readonly T[]) => boolean) => {
        if (done(values)) {
            return Promise.resolve()
        }
        const { promise, resolve } = Promise.withResolvers<void>()
        waiting.add({ done, resolve })
        return promise
    }
    return { callback, values, until }
}
