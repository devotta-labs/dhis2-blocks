import type { Locator } from '@/components/location-input'
import { WALK, type LabSettings } from './labData'

// SAFETY: the fields read only `code` and compare it with the three constants beside it.
const DENIED = {
    code: 1,
    message: 'User denied Geolocation',
    PERMISSION_DENIED: 1,
    POSITION_UNAVAILABLE: 2,
    TIMEOUT: 3,
} as GeolocationPositionError

const MS_BETWEEN_STOPS = 8000
const WATCH_REPORT_EVERY_MS = 700
const PHONE_FIX_SETTLING_ACCURACY_M = [48, 31, 18, 11, 7, 5]

const fix = (longitude: number, latitude: number, accuracy: number) =>
    // SAFETY: the fields read only `coords.longitude`, `latitude` and `accuracy`, and `timestamp`.
    ({
        timestamp: Date.now(),
        coords: { longitude, latitude, accuracy },
    }) as GeolocationPosition

const positionOnLoopedRoute = (elapsed: number) => {
    const legs = elapsed / MS_BETWEEN_STOPS
    const from = WALK[Math.floor(legs) % WALK.length] ?? [0, 0]
    const to = WALK[(Math.floor(legs) + 1) % WALK.length] ?? from
    const along = legs % 1
    const position: [number, number] = [
        from[0] + (to[0] - from[0]) * along,
        from[1] + (to[1] - from[1]) * along,
    ]
    return position
}

/**
 * The device the fields ask for a location.
 *
 * `walk`: `getCurrentPosition` answers after a moment with the next stop of a route round a field, so a boundary can
 * be walked at a desk by pressing a button. `watchPosition` reports every 700 ms someone walking the same route, a
 * stop every 8 seconds, with an accuracy that settles from 48 m to 5 m and wobbles a little.
 * `poor`: the same, but the accuracy never gets better than about 60 m.
 * `blocked`: refuses, as a browser with the permission denied does.
 */
export const deviceFor = (device: LabSettings['device']) => {
    if (device === 'real') return navigator.geolocation
    let stop = 0
    const watches = new Map<number, ReturnType<typeof setInterval>>()
    let nextWatch = 1
    let sharedWalkStartedAt: number | undefined
    const accuracyAt = (tick: number) => {
        const settled =
            device === 'poor'
                ? 60
                : (PHONE_FIX_SETTLING_ACCURACY_M[
                      Math.min(tick, PHONE_FIX_SETTLING_ACCURACY_M.length - 1)
                  ] ?? 5)
        const repeatableWobble = Math.sin(tick * 1.7) * settled * 0.12
        return Math.round((settled + repeatableWobble) * 10) / 10
    }
    return {
        getCurrentPosition: (found, refused) => {
            setTimeout(() => {
                if (device === 'blocked') {
                    refused?.(DENIED)
                    return
                }
                const [longitude, latitude] = WALK[stop % WALK.length] ?? [0, 0]
                stop += 1
                found(fix(longitude, latitude, device === 'poor' ? 60 : 6))
            }, 600)
        },
        watchPosition: (found, refused) => {
            const id = nextWatch
            nextWatch += 1
            sharedWalkStartedAt ??= Date.now()
            const started = sharedWalkStartedAt
            let tick = 0
            watches.set(
                id,
                setInterval(() => {
                    if (device === 'blocked') {
                        refused?.(DENIED)
                        return
                    }
                    const [longitude, latitude] = positionOnLoopedRoute(
                        Date.now() - started
                    )
                    found(fix(longitude, latitude, accuracyAt(tick)))
                    tick += 1
                }, WATCH_REPORT_EVERY_MS)
            )
            return id
        },
        clearWatch: (id) => {
            clearInterval(watches.get(id))
            watches.delete(id)
        },
    } satisfies Locator
}
