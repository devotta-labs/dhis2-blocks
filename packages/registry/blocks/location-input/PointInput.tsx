import i18n from '@dhis2/d2-i18n'
import { IconCross16 } from '@dhis2/ui-icons'
import {
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type KeyboardEvent,
} from 'react'
import { announce } from '@/components/dhis2/ui/announcer'
import { Button } from '@/components/dhis2/ui/button'
import { cn } from '@/components/dhis2/ui/cn'
import {
    Field,
    FieldDescription,
    FieldError,
} from '@/components/dhis2/ui/field'
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '@/components/dhis2/ui/input-group'
import { Spinner } from '@/components/dhis2/ui/spinner'
import { LocationMap, pointOf, type Position } from '@/components/location-map'
import { LocateIcon, MapIcon } from './icons'
import { MapPanel, useNarrow } from './MapPanel'
import { pointNotes, type Note } from './notes'
import { pointPlace } from './place'
import {
    FIELD_BUTTON,
    keepFocus,
    LabelRow,
    lockOf,
    Messages,
    Notes,
    PanelFooter,
    ReadOnlyReason,
} from './parts'
import { PlaceSearch } from './PlaceSearch'
import { positionText, readPoint } from './text'
import type { LocationInputProps } from './types'
import { accuracyWords, locateLabel, useFix, type Fix } from './useFix'

const WRONG = () => i18n.t('Not a coordinate. Type latitude, then longitude.')

const same = (a?: Position, b?: Position) =>
    a !== undefined && b !== undefined && a[0] === b[0] && a[1] === b[1]

/** A point: typed or pasted, the device's, the org unit's, or placed on the map in a popover. */
export const PointInput = ({
    label,
    value,
    onChange,
    id,
    description,
    required,
    readOnly,
    readOnlyReason,
    labelAside,
    messages = [],
    orgUnit,
    warnKm,
    tiles,
    locator,
    search,
}: Omit<LocationInputProps, 'capture'>) => {
    const ownId = useId()
    const inputId = id ?? ownId
    const point = value?.type === 'Point' ? value.coordinates : undefined
    const shown = point === undefined ? '' : positionText(point)
    const [draft, setDraft] = useState(shown)
    const [wrong, setWrong] = useState(false)
    const [open, setOpen] = useState(false)
    const [focused, setFocused] = useState(false)
    const swapped = useRef(false)
    const [frame, setFrame] = useState<Position[]>()
    const showPanel = (next: boolean) => {
        setOpen(next)
        if (!next) setFrame(undefined)
    }
    const [lastFix, setLastFix] = useState<Fix>()
    const [problem, setProblem] = useState<string>()
    const input = useRef<HTMLInputElement>(null)
    const body = useRef<HTMLDivElement>(null)
    const narrow = useNarrow()
    const fix = useFix(locator)
    const editable = readOnly === undefined
    const lock = lockOf(readOnly, readOnlyReason)
    const invalid = wrong || messages.some(({ tone }) => tone === 'error')
    const report = useRef(onChange)
    report.current = onChange

    useEffect(() => {
        setDraft(shown)
        setWrong(false)
    }, [shown])

    const reportedWrong = useRef(false)
    const change = (next: Position | null) => {
        setProblem(undefined)
        setWrong(false)
        setDraft(next === null ? '' : positionText(next))
        reportedWrong.current = false
        report.current(next === null ? null : pointOf(next))
    }

    const commit = () => {
        if (!editable) return
        const untouchedStoredPoint = draft === shown && !reportedWrong.current
        if (untouchedStoredPoint) {
            setWrong(false)
            return
        }
        const read = readPoint(draft)
        if (read.kind === 'wrong') {
            setWrong(true)
            reportedWrong.current = true
            report.current(point === undefined ? null : pointOf(point), {
                message: WRONG(),
                text: draft,
            })
            return
        }
        setWrong(false)
        if (read.kind === 'empty') {
            if (point !== undefined || reportedWrong.current) change(null)
            return
        }
        setDraft(positionText(read.position))
        if (!same(read.position, point) || reportedWrong.current) {
            change(read.position)
        }
    }

    const locate = () => {
        if (fix.finding) {
            if (fix.accuracyM === undefined) {
                announce(i18n.t('Stopped finding your location'))
            }
            fix.finish()
            return
        }
        setProblem(undefined)
        announce(i18n.t('Finding your location'))
        fix.find(
            (found) => {
                setLastFix(found)
                change(found.position)
                announce(accuracyWords(found.accuracyM))
            },
            (text) => {
                setProblem(text)
                announce(text, 'assertive')
            }
        )
    }

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            event.preventDefault()
            commit()
        }
        if (event.key === 'ArrowDown' && event.altKey) {
            event.preventDefault()
            commit()
            setOpen(true)
        }
    }

    const fromFix = lastFix !== undefined && same(lastFix.position, point)
    const place = point === undefined ? undefined : pointPlace(point, orgUnit)
    const said = pointNotes(point, orgUnit, warnKm)
    const warned = said.some(({ tone }) => tone === 'warning')
    let described: string | undefined
    if (place !== undefined && !warned) {
        described = fromFix
            ? i18n.t('Your location · {{place}}', {
                  interpolation: { escapeValue: false },
                  place,
              })
            : place
    }
    const showPlace =
        described !== undefined && !focused && !wrong && draft === shown
    useLayoutEffect(() => {
        if (!focused || !swapped.current) return
        swapped.current = false
        input.current?.select()
    }, [focused])

    const notes: Note[] = []
    if (problem !== undefined) notes.push({ tone: 'warning', text: problem })
    else if (fix.finding) {
        notes.push({
            tone: 'info',
            text:
                fix.accuracyM === undefined
                    ? i18n.t('Finding your location…')
                    : i18n.t('Finding your location… {{accuracy}}', {
                          accuracy: accuracyWords(fix.accuracyM),
                      }),
        })
    } else {
        if (lastFix !== undefined && same(lastFix.position, point)) {
            notes.push({ tone: 'info', text: accuracyWords(lastFix.accuracyM) })
        }
        notes.push(
            ...said.filter(
                ({ tone }) => described === undefined || tone === 'warning'
            )
        )
    }

    const unitPoint =
        orgUnit?.geometry?.type === 'Point'
            ? orgUnit.geometry.coordinates
            : undefined
    const references = orgUnit?.geometry
        ? [{ name: orgUnit.name, geometry: orgUnit.geometry }]
        : []

    return (
        <Field invalid={invalid}>
            <LabelRow label={label} required={required} aside={labelAside} />
            <InputGroup>
                <InputGroupInput
                    ref={input}
                    id={inputId}
                    value={showPlace ? described : draft}
                    title={showPlace ? shown : undefined}
                    readOnly={!editable}
                    tabIndex={lock.skipped ? -1 : undefined}
                    required={required}
                    aria-invalid={invalid || undefined}
                    aria-keyshortcuts="Alt+ArrowDown"
                    autoComplete="off"
                    spellCheck={false}
                    dir={showPlace ? undefined : 'ltr'}
                    inputMode="text"
                    className="tabular-nums"
                    placeholder={
                        lock.drawn ? i18n.t('Latitude, longitude') : undefined
                    }
                    onChange={(event) => {
                        setDraft(event.target.value)
                        setWrong(false)
                    }}
                    onFocus={() => {
                        swapped.current = showPlace
                        setFocused(true)
                    }}
                    onBlur={() => {
                        commit()
                        setFocused(false)
                    }}
                    onKeyDown={onKeyDown}
                />
                <InputGroupAddon
                    align="inline-end"
                    className="gap-0"
                    {...{ inert: lock.held ? '' : undefined }}
                >
                    {lock.drawn && draft !== '' ? (
                        <InputGroupButton
                            size="icon-sm"
                            className={FIELD_BUTTON}
                            aria-label={i18n.t('Clear')}
                            onMouseDown={keepFocus}
                            onClick={() => {
                                setDraft('')
                                setWrong(false)
                                if (point !== undefined) {
                                    change(null)
                                    announce(i18n.t('Location cleared'))
                                }
                                input.current?.focus()
                            }}
                        >
                            <IconCross16 />
                        </InputGroupButton>
                    ) : null}
                    {lock.drawn ? (
                        <InputGroupButton
                            size="icon-sm"
                            className={FIELD_BUTTON}
                            aria-label={locateLabel(
                                fix,
                                i18n.t('Use my location')
                            )}
                            aria-busy={fix.finding || undefined}
                            onMouseDown={keepFocus}
                            onClick={locate}
                        >
                            {fix.finding ? (
                                <Spinner className="size-4" />
                            ) : (
                                <LocateIcon />
                            )}
                        </InputGroupButton>
                    ) : null}
                    <MapPanel
                        open={open}
                        onOpenChange={showPanel}
                        title={label}
                        label={
                            lock.drawn
                                ? i18n.t('Open map')
                                : i18n.t('Show on map')
                        }
                        icon={<MapIcon />}
                        field={input}
                        body={body}
                    >
                        <div
                            ref={body}
                            tabIndex={-1}
                            className="flex min-w-0 flex-col outline-none"
                        >
                            {editable && search ? (
                                <PlaceSearch
                                    className="mb-2"
                                    search={search}
                                    onPick={(place) => {
                                        change(place.position)
                                        setFrame(
                                            place.bounds
                                                ? [...place.bounds]
                                                : [place.position]
                                        )
                                        announce(
                                            i18n.t('Point placed at {{name}}', {
                                                interpolation: {
                                                    escapeValue: false,
                                                },
                                                name: place.name,
                                            })
                                        )
                                    }}
                                />
                            ) : null}
                            <LocationMap
                                capture="point"
                                value={value}
                                frame={frame}
                                onChange={
                                    editable
                                        ? (next) =>
                                              change(
                                                  next?.type === 'Point'
                                                      ? next.coordinates
                                                      : null
                                              )
                                        : undefined
                                }
                                references={references}
                                here={
                                    lastFix
                                        ? {
                                              position: lastFix.position,
                                              accuracyM: lastFix.accuracyM,
                                          }
                                        : undefined
                                }
                                tiles={tiles}
                                label={label}
                                className={narrow ? 'h-[60dvh]' : undefined}
                            />
                            <PanelFooter
                                summary={
                                    point === undefined
                                        ? i18n.t(
                                              'Click the map to place the point'
                                          )
                                        : (place ?? '')
                                }
                            >
                                {editable &&
                                unitPoint !== undefined &&
                                orgUnit !== undefined ? (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        className="min-w-0"
                                        onClick={() => {
                                            change([unitPoint[0], unitPoint[1]])
                                            announce(
                                                i18n.t('At {{name}}', {
                                                    interpolation: {
                                                        escapeValue: false,
                                                    },
                                                    name: orgUnit.name,
                                                })
                                            )
                                        }}
                                    >
                                        <span className="truncate">
                                            {i18n.t('At {{name}}', {
                                                interpolation: {
                                                    escapeValue: false,
                                                },
                                                name: orgUnit.name,
                                            })}
                                        </span>
                                    </Button>
                                ) : null}
                                <Button
                                    type="button"
                                    size="sm"
                                    className={cn(narrow && 'flex-1')}
                                    onClick={() => showPanel(false)}
                                >
                                    {i18n.t('Done')}
                                </Button>
                            </PanelFooter>
                        </div>
                    </MapPanel>
                </InputGroupAddon>
            </InputGroup>
            {description === undefined ? null : (
                <FieldDescription>{description}</FieldDescription>
            )}
            {showPlace && point !== undefined ? (
                <FieldDescription className="sr-only">
                    {i18n.t('Latitude {{lat}}, longitude {{lng}}', {
                        lat: String(point[1]),
                        lng: String(point[0]),
                    })}
                </FieldDescription>
            ) : null}
            <ReadOnlyReason readOnly={readOnly} hidden={lock.hidden} />
            <Messages messages={messages} />
            <Notes notes={notes} />
            {wrong ? <FieldError>{WRONG()}</FieldError> : null}
        </Field>
    )
}
