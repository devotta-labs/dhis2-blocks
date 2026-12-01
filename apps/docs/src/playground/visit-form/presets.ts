import { EXAMPLES, type Example, type LabSettings } from './labData'

export const DEFAULT_SETTINGS: LabSettings = {
    example: 'clinic',
    source: 'tracker',
    width: 'desktop',
    outline: true,
    look: 'sheets',
    sections: 'current',
    network: { delay: 50, endpoints: {} },
}

export interface Preset {
    group: string
    name: string
    folded?: boolean
    settings: LabSettings
}

const preset = (group: string, example: Example, folded?: boolean): Preset => ({
    group,
    name: EXAMPLES[example].title,
    folded,
    settings: { ...DEFAULT_SETTINGS, example },
})

export const PRESETS: readonly Preset[] = [
    preset('Sizes', 'small'),
    preset('Sizes', 'clinic'),
    preset('Sizes', 'massive'),
    preset('Other visits', 'reopened'),
    preset('Other visits', 'startsCare'),
    preset('Failures', 'refused', true),
]
