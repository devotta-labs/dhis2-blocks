import type { ValueSettings } from '@/components/dhis2-value-types'
import type { VisitFormSaved } from '@/components/visit-form'
import { useCallback, useEffect, useMemo, useReducer } from 'react'
import { LabLayout } from '../LabLayout'
import { LogPanel } from '../LogPanel'
import { CanvasBoundary, LabServerScope } from '../LabServer'
import type { Log } from '../network'
import { usePresetParam } from '../usePresetParam'
import {
    CLINIC,
    CLINIC_NAME,
    labVisit,
    memoryForms,
    PERSON,
    PERSON_NAME,
    type LabSettings,
} from './labData'
import { answer, labRecords, RESOURCES } from './labServer'
import { initialLabState, labReducer } from './labState'
import { createMemoryVisitSource } from './memoryVisitSource'
import { SettingsControls } from './settings'
import { VisitFormCanvas } from './VisitFormCanvas'
import canvasSource from './VisitFormCanvas.tsx?canvas'

/** The calendar and date format the memory source's forms are written in. */
const SETTINGS: ValueSettings = {
    calendar: 'gregorian',
    dateFormat: 'YYYY-MM-DD',
}

/** The visit form lab: one woman's visit at a clinic, at three sizes and more, saved to a fake DHIS2. */
export const VisitFormLab = () => {
    const [linkedPreset, setLinkedPreset] = usePresetParam()
    const [state, dispatch] = useReducer(
        labReducer,
        { preset: linkedPreset },
        initialLabState
    )
    const { settings, date, run, requests, callbacks } = state
    useEffect(
        () => setLinkedPreset(state.preset),
        [state.preset, setLinkedPreset]
    )

    const change = (changes: Partial<LabSettings>) =>
        dispatch({ type: 'changeSettings', changes })
    // Stable, so the lab server is not rebuilt on every request it logs.
    const log: Log = useCallback(
        (update) => dispatch({ type: 'logRequests', update }),
        []
    )
    const onSaved = useCallback(
        ({ eventIds, enrollmentIds }: VisitFormSaved) =>
            dispatch({
                type: 'called',
                callback: 'onSaved',
                value: { eventIds, enrollmentIds },
            }),
        []
    )
    const onDirtyChange = useCallback(
        (dirty: boolean) =>
            dispatch({
                type: 'called',
                callback: 'onDirtyChange',
                value: dirty,
            }),
        []
    )
    const onDateChange = useCallback(
        (next: string) => dispatch({ type: 'changeDate', date: next }),
        []
    )

    const { example, outline, network, width, look, sections } = settings
    // Fresh data and records each run, so what one run saves is gone in the next.
    const visit = useMemo(() => labVisit(example), [example, run])
    const respond = useMemo(() => answer(visit, labRecords(visit)), [visit])
    const source = useMemo(
        () =>
            settings.source === 'memory'
                ? createMemoryVisitSource({
                      ...memoryForms(visit),
                      trackedEntityId: PERSON,
                      orgUnitId: CLINIC,
                      settings: SETTINGS,
                      refuse: example === 'refused',
                      onSave: (value) =>
                          dispatch({
                              type: 'called',
                              callback: 'memorySave',
                              value,
                          }),
                  })
                : undefined,
        [settings.source, visit, example]
    )
    const canvasProps = {
        trackedEntityId: PERSON,
        orgUnitId: CLINIC,
        personName: PERSON_NAME,
        clinicName: CLINIC_NAME,
        date,
        outline,
        width,
        look,
        sections,
        source,
        // The memory source opens with its forms.
        stageIds: source === undefined ? visit.added : [],
        onDateChange,
        onSaved,
        onDirtyChange,
    }

    return (
        <LabLayout
            source={{ ...canvasSource, props: canvasProps }}
            panel={{
                title: 'Logs',
                children: (
                    <LogPanel
                        callbacks={callbacks}
                        requests={requests}
                        onClearCallbacks={() =>
                            dispatch({ type: 'clearCallbacks' })
                        }
                        onClearRequests={() =>
                            dispatch({ type: 'clearRequests' })
                        }
                    />
                ),
            }}
            sidebar={
                <>
                    <SettingsControls
                        preset={state.preset}
                        settings={settings}
                        onPick={(preset) =>
                            dispatch({ type: 'pickPreset', preset })
                        }
                        onChange={change}
                    />
                    <button
                        type="button"
                        className="self-start"
                        onClick={() => dispatch({ type: 'restart' })}
                    >
                        Restart
                    </button>
                </>
            }
        >
            <CanvasBoundary key={run}>
                <LabServerScope
                    key={run}
                    network={network}
                    resources={RESOURCES}
                    respond={respond}
                    log={log}
                >
                    <VisitFormCanvas {...canvasProps} />
                </LabServerScope>
            </CanvasBoundary>
        </LabLayout>
    )
}
