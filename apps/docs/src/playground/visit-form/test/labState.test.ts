import { describe, expect, it } from 'vitest'
import type { RequestLogEntry } from '../../network'
import { initialLabState, labReducer } from '../labState'
import { PRESETS } from '../presets'

const presetNamed = (name: string) => {
    const found = PRESETS.find((preset) => preset.name === name)
    if (!found) throw new Error(`No preset ${name}`)
    return found
}

const REQUEST: RequestLogEntry = {
    id: 1,
    at: '10:00:00',
    started: 0,
    request: { resource: 'programs' },
    outcome: 'ok',
}

const withRequest = labReducer(initialLabState(), {
    type: 'logRequests',
    update: (entries) => [...entries, REQUEST],
})

describe('the visit form lab state', () => {
    it('opens on the first preset, today', () => {
        const state = initialLabState()
        expect(state.preset).toBe('Small visit')
        expect(state.settings).toEqual(PRESETS[0]?.settings)
        expect(state.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        expect(state.run).toBe(0)
        expect(state.callbacks).toEqual([])
    })

    it('opens on the linked preset, or the first for a name it does not know', () => {
        expect(
            initialLabState({ preset: 'Massive visit' }).settings.example
        ).toBe('massive')
        expect(initialLabState({ preset: 'Nothing like this' }).preset).toBe(
            'Small visit'
        )
    })

    it('restarts on a preset, with its settings and no old requests', () => {
        const state = labReducer(withRequest, {
            type: 'pickPreset',
            preset: presetNamed('DHIS2 refuses the save'),
        })
        expect(state.preset).toBe('DHIS2 refuses the save')
        expect(state.settings.example).toBe('refused')
        expect(state.run).toBe(1)
        expect(state.requests).toEqual([])
    })

    it('keeps the view the person chose across a preset, and takes its example', () => {
        const viewed = labReducer(withRequest, {
            type: 'changeSettings',
            changes: {
                source: 'memory',
                width: 'phone',
                outline: false,
                look: 'rules',
                sections: 'all',
            },
        })
        const state = labReducer(viewed, {
            type: 'pickPreset',
            preset: presetNamed('Massive visit'),
        })
        expect(state.preset).toBe('Massive visit')
        expect(state.settings).toEqual({
            ...presetNamed('Massive visit').settings,
            source: 'memory',
            width: 'phone',
            outline: false,
            look: 'rules',
            sections: 'all',
        })
        expect(state.run).toBe(viewed.run + 1)
    })

    it('keeps the run for how the forms are drawn or which sections the outline lists', () => {
        const look = labReducer(withRequest, {
            type: 'changeSettings',
            changes: { look: 'rules' },
        })
        expect(look.settings.look).toBe('rules')
        expect(look.run).toBe(0)
        expect(look.requests).toEqual([REQUEST])

        const sections = labReducer(withRequest, {
            type: 'changeSettings',
            changes: { sections: 'all' },
        })
        expect(sections.settings.sections).toBe('all')
        expect(sections.run).toBe(0)
        expect(sections.requests).toEqual([REQUEST])
    })

    it('restarts for another example, and keeps the run for the outline, the width or the network', () => {
        const example = labReducer(withRequest, {
            type: 'changeSettings',
            changes: { example: 'reopened' },
        })
        expect(example.settings.example).toBe('reopened')
        expect(example.preset).toBeUndefined()
        expect(example.run).toBe(1)
        expect(example.requests).toEqual([])

        const outline = labReducer(withRequest, {
            type: 'changeSettings',
            changes: { outline: false },
        })
        expect(outline.settings.outline).toBe(false)
        expect(outline.run).toBe(0)
        expect(outline.requests).toEqual([REQUEST])

        const width = labReducer(withRequest, {
            type: 'changeSettings',
            changes: { width: 'phone' },
        })
        expect(width.settings.width).toBe('phone')
        expect(width.run).toBe(0)
        expect(width.requests).toEqual([REQUEST])

        const network = labReducer(withRequest, {
            type: 'changeSettings',
            changes: { network: { delay: 2000, endpoints: {} } },
        })
        expect(network.run).toBe(0)
    })

    it('switches between recording and reading the visit in place, so the server keeps what was saved', () => {
        const saved = labReducer(withRequest, {
            type: 'changeDate',
            date: '2026-11-02',
        })
        const read = labReducer(saved, {
            type: 'changeSettings',
            changes: { mode: 'read' },
        })
        expect(read.settings.mode).toBe('read')
        expect(read.preset).toBeUndefined()
        expect(read.run).toBe(0)
        expect(read.date).toBe('2026-11-02')
        expect(read.requests).toEqual([REQUEST])
        const recorded = labReducer(read, {
            type: 'changeSettings',
            changes: { mode: 'record' },
        })
        expect(recorded.settings.mode).toBe('record')
        expect(recorded.run).toBe(0)
    })

    it('opens the read presets in read mode, and the others in record mode, keeping the source', () => {
        const memory = labReducer(withRequest, {
            type: 'changeSettings',
            changes: { source: 'memory' },
        })
        for (const name of ['Stored visit', 'Flagged visit']) {
            const state = labReducer(memory, {
                type: 'pickPreset',
                preset: presetNamed(name),
            })
            expect(state.settings.mode).toBe('read')
            expect(state.settings.source).toBe('memory')
            expect(state.run).toBe(memory.run + 1)
        }
        const flagged = labReducer(memory, {
            type: 'pickPreset',
            preset: presetNamed('Flagged visit'),
        })
        expect(flagged.settings.example).toBe('flagged')
        const back = labReducer(flagged, {
            type: 'pickPreset',
            preset: presetNamed('Clinic visit'),
        })
        expect(back.settings.mode).toBe('record')
        expect(initialLabState({ preset: 'Stored visit' }).settings).toEqual(
            expect.objectContaining({ example: 'stored', mode: 'read' })
        )
    })

    it('restarts for another source', () => {
        const state = labReducer(withRequest, {
            type: 'changeSettings',
            changes: { source: 'memory' },
        })
        expect(state.settings.source).toBe('memory')
        expect(state.run).toBe(1)
        expect(state.requests).toEqual([])
    })

    it('changes the date in place, and a restart brings it back to today', () => {
        const moved = labReducer(withRequest, {
            type: 'changeDate',
            date: '2020-01-01',
        })
        expect(moved.date).toBe('2020-01-01')
        expect(moved.run).toBe(0)
        expect(labReducer(moved, { type: 'restart' }).date).toBe(
            initialLabState().date
        )
    })

    it('logs the callbacks newest first, until cleared', () => {
        const dirty = labReducer(withRequest, {
            type: 'called',
            callback: 'onDirtyChange',
            value: true,
        })
        const saved = labReducer(dirty, {
            type: 'called',
            callback: 'onSaved',
            value: { eventIds: ['labEvt00001'], enrollmentIds: [] },
        })
        expect(saved.callbacks).toEqual([
            'onSaved({"eventIds":["labEvt00001"],"enrollmentIds":[]})',
            'onDirtyChange(true)',
        ])
        const memory = labReducer(saved, {
            type: 'called',
            callback: 'memorySave',
            value: { forms: 2, contributed: 0, kept: false },
        })
        expect(memory.callbacks[0]).toBe(
            'memorySave({"forms":2,"contributed":0,"kept":false})'
        )
        expect(labReducer(saved, { type: 'clearCallbacks' }).callbacks).toEqual(
            []
        )
    })

    it('logs requests until a restart or a clear', () => {
        expect(withRequest.requests).toEqual([REQUEST])
        expect(
            labReducer(withRequest, { type: 'clearRequests' }).requests
        ).toEqual([])
        expect(labReducer(withRequest, { type: 'restart' }).requests).toEqual(
            []
        )
    })
})
