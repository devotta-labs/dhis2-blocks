export class ApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
        readonly body: unknown
    ) {
        super(message)
        this.name = 'ApiError'
    }
}

const parse = async (res: Response) => {
    const text = await res.text()
    try {
        return JSON.parse(text)
    } catch {
        return text
    }
}

/** Basic-auth calls to the server named by WALK_IN_URL. Callers name the shape of the response they asked for. */
export const createApi = () => {
    const url = process.env.WALK_IN_URL ?? 'http://127.0.0.1:58095'
    const user = process.env.WALK_IN_USER ?? 'admin'
    const pass = process.env.WALK_IN_PASSWORD ?? 'district'
    const headers = {
        Authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
    }
    return {
        url,
        async get<T>(path: string) {
            const res = await fetch(url + path, { headers })
            const body = await parse(res)
            if (!res.ok)
                throw new ApiError(
                    `GET ${path}: ${res.status}`,
                    res.status,
                    body
                )
            // SAFETY: a demo script against a known DHIS2 API; the caller names the response it requested.
            return body as T
        },
        /** Throws unless the response is 2xx and any `status` in the body is OK. */
        async post<T>(path: string, payload: unknown) {
            const res = await fetch(url + path, {
                method: 'POST',
                headers,
                body: JSON.stringify(payload),
            })
            const body = await parse(res)
            const status =
                typeof body === 'object' && body !== null && 'status' in body
                    ? body.status
                    : undefined
            if (!res.ok || (status !== undefined && status !== 'OK'))
                throw new ApiError(
                    `POST ${path}: ${res.status} ${String(status ?? '')}`,
                    res.status,
                    body
                )
            // SAFETY: as for `get`.
            return body as T
        },
    }
}
