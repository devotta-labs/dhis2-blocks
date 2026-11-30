import { commands } from 'vitest/browser'
import { nominatimSearch } from '../search'

const NOMINATIM = 'https://nominatim.openstreetmap.org/search**'

const answer = [
    {
        display_name: 'Bo, Southern Province, Sierra Leone, Sierra Leone',
        name: 'Bo',
        lat: '7.9647',
        lon: '-11.7383',
        boundingbox: ['7.80', '8.12', '-11.90', '-11.58'],
    },
    {
        display_name: 'Ngelehun, Bo District, Sierra Leone',
        lat: '8.0',
        lon: '-11.5',
    },
]

describe('nominatimSearch', () => {
    afterEach(() => commands.stopAnswering(NOMINATIM))

    it('reads places with their extent, longitude first', async () => {
        await commands.answerRequests(NOMINATIM, 200, JSON.stringify(answer))
        const places = await nominatimSearch('Bo', new AbortController().signal)
        expect(places[0]).toEqual({
            name: 'Bo',
            detail: 'Southern Province, Sierra Leone',
            position: [-11.7383, 7.9647],
            bounds: [
                [-11.9, 7.8],
                [-11.58, 8.12],
            ],
        })
        expect(places[1]).toMatchObject({
            name: 'Ngelehun',
            detail: 'Bo District, Sierra Leone',
        })
        const [requested] = await commands.requestedUrls(NOMINATIM)
        expect(requested).toContain('q=Bo')
    })

    it('fails when the service refuses', async () => {
        await commands.answerRequests(NOMINATIM, 429, '')
        await expect(
            nominatimSearch('Bo', new AbortController().signal)
        ).rejects.toThrow()
    })
})
