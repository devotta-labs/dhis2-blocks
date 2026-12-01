import { VISIT_TEMPLATES, stageId } from '@/clinic/catalogue'
import { useVisitFormActions, useVisitFormVisit } from '@/components/visit-form'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

/** Adds the forms of the template the address names as `start`, once, to a visit that has none; then takes `start` out of the address. */
export function StartWith() {
    const [params, setParams] = useSearchParams()
    const start = params.get('start')
    const { forms } = useVisitFormVisit()
    const { addStage } = useVisitFormActions()
    const [plan] = useState(() =>
        forms.length === 0
            ? (VISIT_TEMPLATES.find(({ id }) => id === start)?.stages.map(
                  stageId
              ) ?? [])
            : []
    )
    const tried = useRef(-1)
    const added = forms.length

    useEffect(() => {
        if (start === null) return
        if (added < plan.length) {
            if (tried.current === added) return
            tried.current = added
            addStage(plan[added])
            return
        }
        setParams(
            (current) => {
                const next = new URLSearchParams(current)
                next.delete('start')
                return next
            },
            { replace: true }
        )
    }, [start, added, plan, addStage, setParams])

    return null
}
