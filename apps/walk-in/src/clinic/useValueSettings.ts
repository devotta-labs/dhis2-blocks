import { parseDhis2Calendar } from '@/components/dhis2-value-display'
import {
    parseDateFormat,
    type ValueSettings,
} from '@/components/dhis2-value-types'
import { useConfig } from '@dhis2/app-runtime'
import { useMemo } from 'react'
import { z } from 'zod'

const infoSchema = z.looseObject({
    calendar: z.string().optional(),
    dateFormat: z.string().optional(),
})

/** The server's calendar and date format, as the value blocks take them, from the system info the app is given at start. */
export function useValueSettings() {
    const { systemInfo } = useConfig()
    return useMemo(() => {
        const info = infoSchema.safeParse(systemInfo).data
        const settings: ValueSettings = {
            calendar: parseDhis2Calendar(info?.calendar),
            dateFormat: parseDateFormat(info?.dateFormat ?? ''),
        }
        return settings
    }, [systemInfo])
}
