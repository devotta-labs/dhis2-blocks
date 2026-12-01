/** An ISO date, YYYY-MM-DD. */
export type IsoDate = string

const DAY = 86_400_000

/** Today in UTC, the day the seed runs. */
export const today = () => new Date().toISOString().slice(0, 10)

/** Plain day offsets on ISO dates: the only date arithmetic the seed needs. */
export const addDays = (date: IsoDate, days: number) =>
    new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY)
        .toISOString()
        .slice(0, 10)

/** Whole days from `from` to `to`. */
export const daysBetween = (from: IsoDate, to: IsoDate) =>
    Math.round(
        (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY
    )
