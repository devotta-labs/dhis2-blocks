import { useContext } from 'react'
import { VisitFormContext } from './context'

/** Adds forms to the visit from a part placed inside `VisitForm`, at any time. */
export const useVisitFormActions = () => {
    const context = useContext(VisitFormContext)
    if (!context) {
        throw new Error('useVisitFormActions must be used inside VisitForm')
    }
    const { addScheduled, addStage } = context
    return { addScheduled, addStage }
}
