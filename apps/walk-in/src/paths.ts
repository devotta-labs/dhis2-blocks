const withQuery = (path: string, query: Record<string, string | undefined>) => {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== '') params.set(key, value)
    }
    const search = params.toString()
    return search === '' ? path : `${path}?${search}`
}

export const paths = {
    find: '/',
    /** Registering a person, the form filled from `search` when it holds any values. */
    register: (search?: URLSearchParams) => {
        const query = search?.toString() ?? ''
        return query === '' ? '/register' : `/register?${query}`
    },
    person: (id: string) => `/person/${id}`,
    /** Recording the visit on `date`; `start` names the visit template its first forms come from, `clinic` a clinic other than the chosen one. */
    visit: (
        person: string,
        date: string,
        query: { start?: string; clinic?: string } = {}
    ) => withQuery(`/person/${person}/visit/${date}`, query),
    /** Reading the visit on `date`, at `clinic` when it is not the chosen one. */
    visitRecord: (person: string, date: string, clinic?: string) =>
        withQuery(`/person/${person}/visits/${date}`, { clinic }),
}

/** The route of a person's visit being recorded, which leaving within does not lose what is typed. */
export const isVisitRoute = (pathname: string, person: string) =>
    pathname.startsWith(`/person/${person}/visit/`)
