import { todayIso } from '@/components/dhis2-value-types'
import type { RequestLogEntry } from '../network'
import type { LabSettings } from './labData'
import { DEFAULT_SETTINGS, PRESETS, type Preset } from './presets'

export interface LabState {
    /** The example on show; cleared once a setting is changed by hand. */
    preset?: string
    settings: LabSettings
    /** The visit's date, as the host owns it: today when a run starts. */
    date: string
    /** Counts restarts: the canvas remounts on each, with a fresh cache and a fresh server. */
    run: number
    requests: RequestLogEntry[]
    /** Each `onSaved` and `onDirtyChange` call, and each save the memory source is sent, newest first. */
    callbacks: string[]
}

export type LabAction =
    | { type: 'pickPreset'; preset: Preset }
    | { type: 'changeSettings'; changes: Partial<LabSettings> }
    | { type: 'changeDate'; date: string }
    | { type: 'restart' }
    | {
          type: 'logRequests'
          update: (entries: RequestLogEntry[]) => RequestLogEntry[]
      }
    | { type: 'clearRequests' }
    | {
          type: 'called'
          callback: 'onSaved' | 'onDirtyChange' | 'memorySave'
          value:
              | boolean
              | { eventIds: string[]; enrollmentIds: string[] }
              | { forms: number; contributed: number; kept: boolean }
      }
    | { type: 'clearCallbacks' }

const IN_PLACE: ReadonlySet<string> = new Set<keyof LabSettings>([
    'mode',
    'network',
    'outline',
    'width',
    'look',
    'sections',
])

const restarted = (state: LabState) =>
    ({
        ...state,
        date: todayIso(),
        run: state.run + 1,
        requests: [],
    }) satisfies LabState

/** The linked preset (`?preset=`), else the first preset. */
export const initialLabState = ({
    preset: linkedPreset,
}: { preset?: string } = {}) => {
    const preset =
        PRESETS.find((each) => each.name === linkedPreset) ?? PRESETS[0]
    const state: LabState = {
        preset: preset?.name,
        settings: preset?.settings ?? DEFAULT_SETTINGS,
        date: todayIso(),
        run: 0,
        requests: [],
        callbacks: [],
    }
    return state
}

/**
 * The lab's state after `action`. A preset sets the visit, the mode and the network, and keeps the view the person
 * chose. The mode, the network and the layout change in place, so the fake server keeps what was saved; any other
 * setting restarts the block.
 */
export const labReducer = (state: LabState, action: LabAction) => {
    switch (action.type) {
        case 'pickPreset': {
            const { source, width, outline, look, sections } = state.settings
            return restarted({
                ...state,
                preset: action.preset.name,
                settings: {
                    ...action.preset.settings,
                    source,
                    width,
                    outline,
                    look,
                    sections,
                },
            })
        }
        case 'changeSettings': {
            const next = {
                ...state,
                preset: undefined,
                settings: { ...state.settings, ...action.changes },
            }
            const inPlace = Object.keys(action.changes).every((key) =>
                IN_PLACE.has(key)
            )
            return inPlace ? next : restarted(next)
        }
        case 'changeDate':
            return { ...state, date: action.date }
        case 'restart':
            return restarted(state)
        case 'logRequests':
            return { ...state, requests: action.update(state.requests) }
        case 'clearRequests':
            return { ...state, requests: [] }
        case 'called':
            return {
                ...state,
                callbacks: [
                    `${action.callback}(${JSON.stringify(action.value)})`,
                    ...state.callbacks,
                ].slice(0, 100),
            }
        case 'clearCallbacks':
            return { ...state, callbacks: [] }
    }
}
