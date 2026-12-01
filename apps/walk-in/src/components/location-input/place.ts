import i18n from '@dhis2/d2-i18n'
import {
    bearing,
    distanceKm,
    formatArea,
    formatDistance,
    crossesArea,
    insideArea,
    middle,
    ringHectares,
    type Position,
} from '@/components/location-map'
import type { LocationOrgUnit } from './types'

const AT_POINT_WITHIN_KM = 0.025

const directionPhrase = (way: number, distance: string, name: string) => {
    switch (way) {
        case 1:
            return i18n.t('{{distance}} north-east of {{name}}', {
                interpolation: { escapeValue: false },
                distance,
                name,
            })
        case 2:
            return i18n.t('{{distance}} east of {{name}}', {
                interpolation: { escapeValue: false },
                distance,
                name,
            })
        case 3:
            return i18n.t('{{distance}} south-east of {{name}}', {
                interpolation: { escapeValue: false },
                distance,
                name,
            })
        case 4:
            return i18n.t('{{distance}} south of {{name}}', {
                interpolation: { escapeValue: false },
                distance,
                name,
            })
        case 5:
            return i18n.t('{{distance}} south-west of {{name}}', {
                interpolation: { escapeValue: false },
                distance,
                name,
            })
        case 6:
            return i18n.t('{{distance}} west of {{name}}', {
                interpolation: { escapeValue: false },
                distance,
                name,
            })
        case 7:
            return i18n.t('{{distance}} north-west of {{name}}', {
                interpolation: { escapeValue: false },
                distance,
                name,
            })
        default:
            return i18n.t('{{distance}} north of {{name}}', {
                interpolation: { escapeValue: false },
                distance,
                name,
            })
    }
}

const roughDistance = (km: number) =>
    formatDistance(km < 1 ? Math.max(10, Math.round(km * 100) * 10) / 1000 : km)

const fromPoint = (point: Position, unit: Position, name: string) => {
    const km = distanceKm(unit, point)
    if (km < AT_POINT_WITHIN_KM) {
        return i18n.t('At {{name}}', {
            interpolation: { escapeValue: false },
            name,
        })
    }
    const way = Math.round(bearing(unit, point) / 45) % 8
    return directionPhrase(way, roughDistance(km), name)
}

/**
 * A point in words a health worker knows: how far and which way from the org unit's point, or whether it is inside
 * the org unit's area. Nothing when the org unit has no geometry.
 */
export const pointPlace = (
    point: Position,
    orgUnit: LocationOrgUnit | undefined
) => {
    const unit = orgUnit?.geometry
    if (orgUnit === undefined || !unit) return undefined
    if (unit.type === 'Point') {
        return fromPoint(point, unit.coordinates, orgUnit.name)
    }
    return insideArea(point, unit)
        ? i18n.t('Inside {{name}}', {
              interpolation: { escapeValue: false },
              name: orgUnit.name,
          })
        : i18n.t('Outside {{name}}', {
              interpolation: { escapeValue: false },
              name: orgUnit.name,
          })
}

/**
 * An area in words: its size, and where it is from the org unit's point or that it lies inside the org unit's area.
 * Just its size when it is not inside, which the field warns of under it.
 */
export const areaPlace = (
    ring: readonly Position[],
    orgUnit: LocationOrgUnit | undefined
) => {
    const size = formatArea(ringHectares(ring))
    const unit = orgUnit?.geometry
    if (orgUnit === undefined || !unit) return size
    if (unit.type === 'Point') {
        return i18n.t('{{size}} · {{place}}', {
            interpolation: { escapeValue: false },
            size,
            place: fromPoint(middle(ring), unit.coordinates, orgUnit.name),
        })
    }
    return ring.every((point) => insideArea(point, unit)) &&
        !crossesArea(ring, unit)
        ? i18n.t('{{size}} · inside {{name}}', {
              interpolation: { escapeValue: false },
              size,
              name: orgUnit.name,
          })
        : size
}
