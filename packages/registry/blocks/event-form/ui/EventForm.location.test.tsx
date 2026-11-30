import { commands, page, userEvent } from 'vitest/browser'
import {
    CHILD_VISIT,
    CHILD_VISIT_PATH,
    childVisitProgram,
    SAVED_VISIT,
} from '../test/childVisit'
import { editable, recorded, renderForm } from '../test/serve'
import type { EventFormSaved } from './EventForm'

const CHC = {
    path: CHILD_VISIT_PATH,
    displayName: 'Ngelehun CHC',
    geometry: { type: 'Point', coordinates: [-11.4197, 8.1039] },
}
const THIRTY_THREE_KM_NORTH_OF_CHC = '8.4, -11.4197'
const ON_THE_FIELD_AND_IN_THE_SUMMARY = 2
const point = {
    program: childVisitProgram({ featureType: 'POINT' }),
    orgUnit: CHC,
}
const stage = (featureType: string) => ({
    program: childVisitProgram({ featureType }),
})

const PASTED_LATITUDE_FIRST = '8.1, -11.1\n8.2, -11.2\n8.2, -11.1'
const CLOSED_RING_LONGITUDE_FIRST = [
    [-11.1, 8.1],
    [-11.2, 8.2],
    [-11.1, 8.2],
    [-11.1, 8.1],
]

const coordinate = () => page.getByRole('textbox', { name: 'Coordinate' })
const area = () => page.getByRole('textbox', { name: 'Area' })
const button = (name: string) => page.getByRole('button', { name })
const save = () => button('Save')
const inBox = (box: ReturnType<typeof area>, name: string) =>
    box
        .element()
        .closest('[data-slot=input-group]')
        ?.querySelector(`button[aria-label="${name}"]`) ?? null

interface SentEvent {
    geometry?: unknown
}

const sentEvent = (request: { data?: unknown }) =>
    // SAFETY: the form sends one event in a tracker import; the assertions check its parts.
    (request.data as { events: [SentEvent] }).events[0]

const sentGeometry = async (to: (resource: string) => { data?: unknown }[]) => {
    await expect.poll(() => to('tracker')).toHaveLength(1)
    return sentEvent(to('tracker')[0]).geometry
}

const fillWeight = () =>
    userEvent.fill(page.getByRole('textbox', { name: 'Weight (kg)' }), '12')

const paste = (element: Element, text: string) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', text)
    element.dispatchEvent(
        new ClipboardEvent('paste', {
            clipboardData,
            bubbles: true,
            cancelable: true,
        })
    )
}

afterEach(() => commands.resetLocation())

test('a stage without a feature type has no location, and asks for no org unit', async () => {
    const { to } = await renderForm({ orgUnit: CHC })
    await editable()
    expect(coordinate().query()).toBeNull()
    expect(area().query()).toBeNull()
    expect(to('organisationUnits')).toHaveLength(0)
})

test('a point stage shows the coordinate, with the org unit’s name and geometry asked for once', async () => {
    const { to } = await renderForm(point)
    await editable()
    await expect.element(coordinate()).toBeVisible()
    await expect.element(button('Use my location')).toBeVisible()
    expect(to('organisationUnits')).toEqual([
        expect.objectContaining({
            id: CHILD_VISIT.orgUnitId,
            params: { fields: 'path,displayName,geometry' },
        }),
    ])
})

test('a point typed is saved as a GeoJSON point, longitude first', async () => {
    const {
        callback: onSaved,
        values: savedWith,
        until: saved,
    } = recorded<EventFormSaved>()
    const { to } = await renderForm(point, { onSaved })
    await editable()
    await userEvent.fill(coordinate(), '8.4871, -13.2356')
    await fillWeight()
    await save().click()
    expect(await sentGeometry(to)).toEqual({
        type: 'Point',
        coordinates: [-13.2356, 8.4871],
    })
    await saved((values) => values.length > 0)
    expect(savedWith).toHaveLength(1)
})

test('a coordinate that cannot be read holds Save back, and sends nothing', async () => {
    const { to } = await renderForm(point)
    await editable()
    await userEvent.fill(coordinate(), 'by the big mango tree')
    await fillWeight()
    await save().click()
    await expect
        .poll(
            () =>
                page
                    .getByText(
                        'Not a coordinate. Type latitude, then longitude.'
                    )
                    .all().length
        )
        .toBe(ON_THE_FIELD_AND_IN_THE_SUMMARY)
    expect(to('tracker')).toHaveLength(0)

    await userEvent.fill(coordinate(), '8.4871, -13.2356')
    await save().click()
    expect(await sentGeometry(to)).toEqual({
        type: 'Point',
        coordinates: [-13.2356, 8.4871],
    })
})

test('with locationWarnKm, a point further from the org unit warns, and saves all the same', async () => {
    const { to } = await renderForm(point, { locationWarnKm: 25 })
    await editable()
    await userEvent.fill(coordinate(), THIRTY_THREE_KM_NORTH_OF_CHC)
    await fillWeight()
    await expect
        .element(
            page.getByText(
                '33 km from Ngelehun CHC. Check latitude and longitude are not swapped.'
            )
        )
        .toBeVisible()
    await save().click()
    expect(await sentGeometry(to)).toEqual({
        type: 'Point',
        coordinates: [-11.4197, 8.4],
    })
})

test('the device’s location fills the point', async () => {
    await commands.findLocation({
        latitude: 8.1327,
        longitude: -11.4197,
        accuracy: 6,
    })
    const { to } = await renderForm(point)
    await editable()
    await button('Use my location').click()
    await fillWeight()
    await save().click()
    expect(await sentGeometry(to)).toEqual({
        type: 'Point',
        coordinates: [-11.4197, 8.1327],
    })
})

test('an edit shows the stored point, and clearing it sends null', async () => {
    const { to } = await renderForm(stage('POINT'), {
        eventId: CHILD_VISIT.eventId,
    })
    await editable()
    await expect.element(coordinate()).toHaveValue('8.47, -11.42')
    const clear = inBox(coordinate(), 'Clear')
    expect(clear).not.toBeNull()
    await userEvent.click(clear ?? document.body)
    await save().click()
    expect(await sentGeometry(to)).toBeNull()
})

test('a locked event shows its point read-only, without the buttons', async () => {
    await renderForm(
        {
            ...point,
            program: childVisitProgram({
                featureType: 'POINT',
                blockEntryForm: true,
            }),
            event: { ...SAVED_VISIT, status: 'COMPLETED' },
        },
        { eventId: CHILD_VISIT.eventId }
    )
    await expect
        .element(coordinate(), { timeout: 10_000 })
        .toHaveAttribute('readonly')
    expect(button('Use my location').query()).toBeNull()
    expect(inBox(coordinate(), 'Clear')).toBeNull()
    await expect.element(button('Show on map')).toBeVisible()
})

test('DHIS2’s error about the geometry is shown on the field, which it marks invalid', async () => {
    await renderForm({
        ...point,
        refuse: {
            status: 'ERROR',
            validationReport: {
                errorReports: [
                    {
                        errorCode: 'E1012',
                        message:
                            'Geometry does not conform to FeatureType: `POINT`.',
                        trackerType: 'EVENT',
                        args: ['POINT'],
                    },
                ],
            },
        },
    })
    await editable()
    await fillWeight()
    await save().click()
    await expect
        .element(
            page.getByText(
                'Error: Geometry does not conform to FeatureType: `POINT`.'
            )
        )
        .toBeVisible()
    await expect.element(coordinate()).toHaveAttribute('aria-invalid', 'true')
    await button('Coordinate: Geometry does not conform to FeatureType').click()
    await expect.element(coordinate()).toHaveFocus()
})

test('while saving, the location keeps its buttons, out of reach', async () => {
    const { to } = await renderForm(
        { ...point, held: ['tracker'] },
        { eventId: CHILD_VISIT.eventId }
    )
    await editable()
    await fillWeight()
    await save().click()
    await expect.poll(() => to('tracker')).toHaveLength(1)
    await expect.element(coordinate()).toHaveAttribute('readonly')
    for (const name of ['Clear', 'Use my location', 'Open map']) {
        expect(
            document.querySelector(`[inert] button[aria-label="${name}"]`)
        ).not.toBeNull()
    }
})

test('a polygon stage asks for the org unit, and saves a pasted area as a polygon', async () => {
    const { to } = await renderForm(stage('POLYGON'))
    await editable()
    await expect.element(button('Add my location as a point')).toBeVisible()
    paste(area().element(), PASTED_LATITUDE_FIRST)
    await expect.element(area()).toHaveDisplayValue(/\sha$/)
    await fillWeight()
    await save().click()
    expect(await sentGeometry(to)).toEqual({
        type: 'Polygon',
        coordinates: [CLOSED_RING_LONGITUDE_FIRST],
    })
    expect(to('organisationUnits')).toEqual([
        expect.objectContaining({
            params: { fields: 'path,displayName,geometry' },
        }),
    ])
})

test('a MULTI_POLYGON stage saves an area as a multi-polygon of one part', async () => {
    const { to } = await renderForm(stage('MULTI_POLYGON'))
    await editable()
    paste(area().element(), PASTED_LATITUDE_FIRST)
    await fillWeight()
    await save().click()
    expect(await sentGeometry(to)).toEqual({
        type: 'MultiPolygon',
        coordinates: [[CLOSED_RING_LONGITUDE_FIRST]],
    })
})

test('a MULTI_POLYGON stage opens a stored multi-polygon of one part as an area it can change', async () => {
    const stored = {
        type: 'MultiPolygon',
        coordinates: [[CLOSED_RING_LONGITUDE_FIRST]],
    }
    const onDirtyChange = vi.fn()
    const { to } = await renderForm(
        {
            ...stage('MULTI_POLYGON'),
            event: { ...SAVED_VISIT, geometry: stored },
        },
        { eventId: CHILD_VISIT.eventId, onDirtyChange }
    )
    await editable()
    await expect.element(area()).toHaveDisplayValue(/\sha$/)
    expect(inBox(area(), 'Clear')).not.toBeNull()
    await save().click()
    expect(await sentGeometry(to)).toEqual(stored)
    expect(onDirtyChange).not.toHaveBeenCalled()
})

test('an area of several parts is shown as recorded, and sent back as it is', async () => {
    const stored = {
        type: 'MultiPolygon',
        coordinates: [
            [CLOSED_RING_LONGITUDE_FIRST],
            [
                [
                    [-12.1, 8.1],
                    [-12.2, 8.2],
                    [-12.1, 8.2],
                    [-12.1, 8.1],
                ],
            ],
        ],
    }
    const { to } = await renderForm(
        {
            ...stage('MULTI_POLYGON'),
            event: { ...SAVED_VISIT, geometry: stored },
        },
        { eventId: CHILD_VISIT.eventId }
    )
    await editable()
    await expect.element(area()).toHaveValue('Area recorded')
    expect(inBox(area(), 'Clear')).toBeNull()
    await save().click()
    expect(await sentGeometry(to)).toEqual(stored)
})
