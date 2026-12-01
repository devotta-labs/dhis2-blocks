import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ApiError, createApi } from '../api'
import { COUNTRY } from '../catalogue'
import { KIND } from '../ids'
import { buildMetadata } from '../metadata/build'
import { uid } from '../uid'

const api = createApi()
const OUT = fileURLToPath(new URL('../../out/', import.meta.url))

interface ObjectReport {
    uid?: string
    errorReports?: { errorCode: string; message: string }[]
}
interface ImportReport {
    status?: string
    response?: {
        stats?: Record<string, number>
        typeReports?: { klass: string; objectReports?: ObjectReport[] }[]
    }
}

const errors = (report: ImportReport) => [
    ...new Set(
        (report.response?.typeReports ?? []).flatMap((t) =>
            (t.objectReports ?? []).flatMap((o) =>
                (o.errorReports ?? []).map(
                    (e) =>
                        `${t.klass.split('.').pop()} ${o.uid} ${e.errorCode} ${e.message}`
                )
            )
        )
    ),
]

const main = async () => {
    const payload = buildMetadata()
    mkdirSync(OUT, { recursive: true })
    writeFileSync(`${OUT}metadata.json`, JSON.stringify(payload, null, 2))
    console.log(`Importing metadata into ${api.url}`)

    const report = await api.post<ImportReport>(
        '/api/metadata?importStrategy=CREATE_AND_UPDATE&atomicMode=ALL',
        payload
    )
    console.log(
        'Metadata imported:',
        JSON.stringify(report.response?.stats ?? {})
    )

    // The admin login captures, views and searches the whole country, so the app works when signed in as admin.
    const me = await api.get<{ id: string }>('/api/me?fields=id')
    const country = uid(KIND.orgUnit, COUNTRY.code)
    for (const scope of [
        'organisationUnits',
        'dataViewOrganisationUnits',
        'teiSearchOrganisationUnits',
    ])
        await api.post(`/api/users/${me.id}/${scope}/${country}`, {})
    console.log('admin: capture, view and search Kestrava')

    // Where a value the seed stores differs from what a rule assigns, the server's own value wins instead of the
    // whole event being rejected.
    await api.post('/api/systemSettings', {
        ruleEngineAssignOverwrite: true,
    })
}

main().catch((e) => {
    if (e instanceof ApiError) {
        // SAFETY: a failed metadata import answers with an import report; unknown fields fall through as undefined.
        const lines = errors(e.body as ImportReport)
        console.error(
            e.message,
            lines.length
                ? `\n${lines.slice(0, 60).join('\n')}`
                : JSON.stringify(e.body).slice(0, 4000)
        )
    } else console.error(e)
    process.exit(1)
})
