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
    PERSON,
    PERSON_NAME,
    type LabSettings,
} from './labData'
import { answer, keepEvents, labRecords, RESOURCES } from './labServer'
import { initialLabState, labReducer } from './labState'
import { memoryForms } from './memoryForms'
import { createMemoryVisitSource } from './memoryVisitSource'
import { SettingsControls } from './settings'
import { VisitFormCanvas } from './VisitFormCanvas'
import formCanvasSource from './VisitFormCanvas.tsx?canvas'
import { VisitViewerCanvas } from './VisitViewerCanvas'
import viewerCanvasSource from './VisitViewerCanvas.tsx?canvas'

const SETTINGS: ValueSettings = {
    calendar: 'gregorian',
    dateFormat: 'YYYY-MM-DD',
}

/**
 * The visit form lab: one woman's visit at a clinic, at three sizes and more, saved to a fake DHIS2, and read back
 * with the visit viewer.
 */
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
    const onEdit = useCallback(
        () => dispatch({ type: 'changeSettings', changes: { mode: 'record' } }),
        []
    )

    const { example, mode, outline, network, width, look, sections } = settings
    const visit = useMemo(() => labVisit(example), [example, run])
    const records = useMemo(() => labRecords(visit), [visit])
    const respond = useMemo(() => answer(visit, records), [visit, records])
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
                      keep: (events) =>
                          keepEvents(records, visit.today, events),
                  })
                : undefined,
        [settings.source, visit, records, example]
    )
    const formProps = {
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
        stageIds: source === undefined ? visit.added : [],
        onDateChange,
        onSaved,
        onDirtyChange,
    }
    const viewerProps = {
        trackedEntityId: PERSON,
        orgUnitId: CLINIC,
        date,
        width,
        source,
        onEdit,
    }

    return (
        <LabLayout
            source={
                mode === 'read'
                    ? { ...viewerCanvasSource, props: viewerProps }
                    : { ...formCanvasSource, props: formProps }
            }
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
                    {mode === 'read' ? (
                        <VisitViewerCanvas {...viewerProps} />
                    ) : (
                        <VisitFormCanvas {...formProps} />
                    )}
                </LabServerScope>
            </CanvasBoundary>
        </LabLayout>
    )
}
