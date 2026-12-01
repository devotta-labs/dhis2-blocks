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

/** Settings that only change the network or the layout, so what was typed stays. */
const IN_PLACE: ReadonlySet<string> = new Set<keyof LabSettings>([
    'network',
    'outline',
    'width',
    'look',
    'sections',
])

const restarted = (state: LabState): LabState => ({
    ...state,
    date: todayIso(),
    run: state.run + 1,
    requests: [],
})

/** The linked preset (`?preset=`), else the first preset. */
export const initialLabState = ({
    preset: linkedPreset,
}: { preset?: string } = {}): LabState => {
    const preset =
        PRESETS.find((each) => each.name === linkedPreset) ?? PRESETS[0]
    return {
        preset: preset?.name,
        settings: preset?.settings ?? DEFAULT_SETTINGS,
        date: todayIso(),
        run: 0,
        requests: [],
        callbacks: [],
    }
}

export const labReducer = (state: LabState, action: LabAction): LabState => {
    switch (action.type) {
        // A preset sets the visit and the network; the view stays as the person chose it.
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
            const next: LabState = {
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
