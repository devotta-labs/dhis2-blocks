import {
    addDaysIso,
    addMonthsIso,
    addToIsoDay,
    parseDateFormat,
    todayIso,
} from './dates'
import { checkStored, parseTyped, typedText } from './valueTypes'

test('DD-MM-YYYY is typed and shown day first', () => {
    const s = { calendar: 'iso8601', dateFormat: 'DD-MM-YYYY' } as const
    expect(parseTyped({ valueType: 'DATE' }, '20-10-2026', s)).toEqual({
        ok: true,
        value: '2026-10-20',
    })
    expect(typedText({ valueType: 'DATE' }, '2026-10-20', s)).toBe('20-10-2026')
})

test('an Ethiopian date round-trips through its own calendar', () => {
    const s = { calendar: 'ethiopian', dateFormat: 'YYYY-MM-DD' } as const
    const shown = typedText({ valueType: 'DATE' }, '2026-10-20', s)
    expect(shown).not.toBe('2026-10-20')
    expect(parseTyped({ valueType: 'DATE' }, shown, s)).toEqual({
        ok: true,
        value: '2026-10-20',
    })
})

test('an Ethiopian date is the same day as its Gregorian one', () => {
    const s = { calendar: 'ethiopian', dateFormat: 'YYYY-MM-DD' } as const
    expect(typedText({ valueType: 'DATE' }, '2026-10-14', s)).toBe('2019-02-04')
    expect(parseTyped({ valueType: 'DATE' }, '2019-02-04', s)).toEqual({
        ok: true,
        value: '2026-10-14',
    })
})

test.each(['ethiopian', 'islamic', 'nepali', 'persian', 'thai'] as const)(
    '%s dates round-trip, and a day the calendar lacks is refused',
    (calendar) => {
        const s = { calendar, dateFormat: 'YYYY-MM-DD' } as const
        const field = { valueType: 'DATE' }
        for (const day of ['2026-10-20', '2024-02-29', '2027-01-01']) {
            expect(parseTyped(field, typedText(field, day, s), s)).toEqual({
                ok: true,
                value: day,
            })
        }
        const [year, month] = typedText(field, '2026-10-20', s).split('-')
        expect(parseTyped(field, `${year}-${month}-99`, s)).toMatchObject({
            ok: false,
            problem: { message: 'Enter a valid date' },
        })
    }
)

test('a Coptic date is shown as stored and refused when typed, as the calendar library cannot convert it', () => {
    const s = { calendar: 'coptic', dateFormat: 'YYYY-MM-DD' } as const
    const field = { valueType: 'DATE' }
    expect(typedText(field, '2026-10-20', s)).toBe('2026-10-20')
    expect(parseTyped(field, '1743-02-10', s)).toMatchObject({
        ok: false,
        problem: { message: 'Enter a valid date' },
    })
})

test('the epagomenal days of the Ethiopian year are real only when the year has them', () => {
    const s = { calendar: 'ethiopian', dateFormat: 'YYYY-MM-DD' } as const
    const field = { valueType: 'DATE' }
    expect(parseTyped(field, '2015-13-06', s)).toMatchObject({ ok: true })
    expect(parseTyped(field, '2016-13-06', s)).toMatchObject({ ok: false })
    expect(parseTyped(field, '2016-13-05', s)).toMatchObject({ ok: true })
    expect(parseTyped(field, '2016-14-01', s)).toMatchObject({ ok: false })
})

test.each([
    ['2026-1-5'],
    ['20-10-2026'],
    ['2026/10/20'],
    ['2026-10-20T00:00'],
    ['today'],
])('%s is not a date in YYYY-MM-DD', (text) =>
    expect(
        parseTyped({ valueType: 'DATE' }, text, {
            calendar: 'iso8601',
            dateFormat: 'YYYY-MM-DD',
        })
    ).toMatchObject({ ok: false })
)

test('a stored value that is not a date is shown as stored', () =>
    expect(
        typedText({ valueType: 'DATE' }, 'garbage', {
            calendar: 'ethiopian',
            dateFormat: 'DD-MM-YYYY',
        })
    ).toBe('garbage'))

test.each([
    ['dd-mm-yyyy', 'DD-MM-YYYY'],
    ['dd-MM-yyyy', 'DD-MM-YYYY'],
    ['yyyy-MM-dd', 'YYYY-MM-DD'],
    ['something else', 'YYYY-MM-DD'],
])('the system info date format %s is read as %s', (given, read) =>
    expect(parseDateFormat(given)).toBe(read)
)

test('days and months add on the calendar, clamping to the month end', () => {
    expect(addDaysIso('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDaysIso('2024-03-01', -1)).toBe('2024-02-29')
    expect(addMonthsIso('2024-01-31', 1)).toBe('2024-02-29')
    expect(addMonthsIso('2024-03-31', -1)).toBe('2024-02-29')
    expect(addMonthsIso('2024-01-15', -14)).toBe('2022-11-15')
})

test('today is an ISO day', () => {
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
})

test.each([['Z'], ['+05:30'], ['-1200'], ['+23:59']])(
    'a stored date time with the offset %s is read',
    (offset) =>
        expect(
            checkStored({ valueType: 'DATETIME' }, `2026-10-20T09:30${offset}`)
        ).toBeUndefined()
)

test.each([['+99:99'], ['+24:00'], ['-0560']])(
    'a stored date time with the offset %s is refused',
    (offset) =>
        expect(
            checkStored({ valueType: 'DATETIME' }, `2026-10-20T09:30${offset}`)
        ).toMatchObject({ code: 'dateTime' })
)

test('addToIsoDay adds years, then months, then days', () => {
    expect(addToIsoDay('2024-01-31', { years: 1, months: 1, days: 1 })).toBe(
        '2025-03-01'
    )
})

test('addToIsoDay with nothing to add is the same day', () => {
    expect(addToIsoDay('2026-11-18', {})).toBe('2026-11-18')
})

test('addToIsoDay counts on the system calendar', () => {
    expect(addToIsoDay('2026-08-01', { months: 2 }, 'ethiopian')).toBe(
        '2026-09-10'
    )
    expect(addToIsoDay('2026-08-01', { months: 2 }, 'gregorian')).toBe(
        '2026-10-01'
    )
})
