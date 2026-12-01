import { openDhis2TestServer } from '../../../test/dhis2-server.test-utils'
import type { NewEnrollment } from './enrollment'
import { visitPayload } from './payload'
import type { VisitImportBody } from './payload'
import { sendVisit } from './send'

const enrolment: NewEnrollment = {
    enrollment: {
        enrollment: 'enrol000001',
        trackedEntity: 'person00001',
        program: 'prog0000001',
        orgUnit: 'clinic00001',
        enrolledAt: '2026-11-16',
        occurredAt: '2026-11-16',
        status: 'ACTIVE',
        attributes: [],
    },
    scheduled: [],
}
const parts = {
    enrollments: [enrolment],
    events: [
        {
            event: 'ev000000001',
            program: 'prog0000001',
            programStage: 'sA',
            orgUnit: 'clinic00001',
            occurredAt: '2026-11-16',
            status: 'ACTIVE' as const,
            dataValues: [],
        },
    ],
}
const OK = { status: 'OK', validationReport: { errorReports: [] } }
const refused = {
    status: 'ERROR',
    validationReport: {
        errorReports: [
            { errorCode: 'E1000', message: 'No', uid: 'ev000000001' },
        ],
    },
}

const serveImports = async (answer: () => Response) => {
    const bodies: unknown[] = []
    const { engine } = await openDhis2TestServer(async (url, request) => {
        if (!url.pathname.endsWith('/tracker') || request.method !== 'POST') {
            return undefined
        }
        const chunks: Buffer[] = []
        for await (const chunk of request) {
            chunks.push(Buffer.from(chunk))
        }
        bodies.push(JSON.parse(Buffer.concat(chunks).toString()))
        return answer()
    })
    const mutate = (data: VisitImportBody) =>
        engine.mutate({ resource: 'tracker', type: 'create', data })
    return { mutate, bodies }
}

describe('sendVisit', () => {
    it('sends one import', async () => {
        const { mutate, bodies } = await serveImports(() => Response.json(OK))
        expect(await sendVisit(mutate, visitPayload(parts))).toEqual({
            ok: true,
        })
        expect(bodies).toEqual([visitPayload(parts)])
    })

    it('gives the report of a refused import', async () => {
        const { mutate } = await serveImports(() =>
            Response.json(refused, { status: 409 })
        )
        expect(await sendVisit(mutate, visitPayload(parts))).toMatchObject({
            ok: false,
            report: refused,
        })
    })

    it('reads a refusal answered as a response', async () => {
        const { mutate } = await serveImports(() =>
            Response.json({ response: refused })
        )
        expect(await sendVisit(mutate, visitPayload(parts))).toMatchObject({
            ok: false,
            report: refused,
        })
    })

    it('gives the reason when there is no report', async () => {
        const { mutate } = await serveImports(() =>
            Response.json(
                { httpStatusCode: 503, message: 'Offline' },
                { status: 503 }
            )
        )
        expect(await sendVisit(mutate, visitPayload(parts))).toEqual({
            ok: false,
            reason: 'An unknown error occurred - Service Unavailable (503)',
        })
    })
})
