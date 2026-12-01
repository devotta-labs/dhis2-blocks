import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

/** Drops the forms' cached events once, as the page opens, so each form opens on the event as DHIS2 holds it now. */
export function useFreshEvents() {
    const queryClient = useQueryClient()
    useState(() =>
        queryClient.removeQueries({ queryKey: ['event-form', 'event'] })
    )
}
