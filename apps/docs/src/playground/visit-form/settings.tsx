import { Check, PresetControls, Section, SegmentedRow } from '../controls'
import { NetworkControls } from '../NetworkControls'
import type { LabSettings } from './labData'
import { RECORDS } from './labServer'
import { PRESETS, type Preset } from './presets'

/** The examples, where the visit comes from, the canvas's width, how the forms are drawn, the outline and its sections, and the network. */
export const SettingsControls = ({
    preset,
    settings,
    onPick,
    onChange,
}: {
    preset?: string
    settings: LabSettings
    onPick: (preset: Preset) => void
    onChange: (changes: Partial<LabSettings>) => void
}) => (
    <>
        <PresetControls presets={PRESETS} selected={preset} onPick={onPick} />
        <Section title="Options">
            <SegmentedRow
                label="Source"
                value={settings.source}
                options={[
                    ['tracker', 'Tracker'],
                    ['memory', 'In memory'],
                ]}
                onChange={(source) => onChange({ source })}
            />
            <SegmentedRow
                label="Width"
                value={settings.width}
                options={[
                    ['desktop', 'Desktop'],
                    ['phone', 'Phone'],
                ]}
                onChange={(width) => onChange({ width })}
            />
            <SegmentedRow
                label="Forms"
                value={settings.look}
                options={[
                    ['rules', 'Rules'],
                    ['sheets', 'Sheets'],
                ]}
                onChange={(look) => onChange({ look })}
            />
            <Check
                checked={settings.outline}
                onChange={(outline) => onChange({ outline })}
            >
                Outline
            </Check>
            <SegmentedRow
                label="Sections"
                value={settings.sections}
                options={[
                    ['all', 'All'],
                    ['current', 'Current form'],
                ]}
                onChange={(sections) => onChange({ sections })}
            />
        </Section>
        <NetworkControls
            network={settings.network}
            records={RECORDS}
            onChange={(network) => onChange({ network })}
        />
    </>
)
