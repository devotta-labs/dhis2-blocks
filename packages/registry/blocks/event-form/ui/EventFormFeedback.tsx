import i18n from '@dhis2/d2-i18n'
import {
    Alert,
    AlertDescription,
    ErrorAlert,
} from '@/components/dhis2/ui/alert'
import type { RuleMessage } from '@/components/program-rules'
import { useEventFormContext } from './context'

const said = ({ kind, text }: RuleMessage) => {
    switch (kind) {
        case 'error':
            return i18n.t('Error: {{text}}', {
                nsSeparator: '::',
                interpolation: { escapeValue: false },
                text,
            })
        case 'warning':
            return i18n.t('Warning: {{text}}', {
                nsSeparator: '::',
                interpolation: { escapeValue: false },
                text,
            })
        default:
            return i18n.t('On completing: {{text}}', {
                nsSeparator: '::',
                interpolation: { escapeValue: false },
                text,
            })
    }
}

/**
 * What the rules say of the whole form: its messages, display texts and key-value pairs. Under a `controller`, also why
 * DHIS2 refused this form's event, where no field says it. Nothing when there is none.
 */
export const EventFormFeedback = () => {
    const { rules, state, hostSaves } = useEventFormContext()
    // Standalone, `EventFormActions` says it; a form refused only for another's errors has none to say.
    const refused = hostSaves
        ? [state.saveError?.reason, ...(state.saveError?.errors ?? [])].filter(
              (line) => line !== undefined
          )
        : []
    const lines = [
        ...(rules.outcome?.messages.get('form') ?? []).map(said),
        ...(rules.effects?.displayTexts ?? []).map(({ label, value }) =>
            [label, value].filter(Boolean).join(' ')
        ),
        ...(rules.effects?.keyValuePairs ?? []).map(({ label, value }) =>
            i18n.t('{{label}}: {{value}}', {
                nsSeparator: '::',
                interpolation: { escapeValue: false },
                label,
                value,
            })
        ),
    ]
    return (
        <>
            {lines.length === 0 ? null : (
                <Alert>
                    <AlertDescription>
                        {lines.map((line, index) => (
                            // oxlint-disable-next-line react/no-array-index-key -- rule lines have no ids, and two can say the same
                            <p key={index}>{line}</p>
                        ))}
                    </AlertDescription>
                </Alert>
            )}
            {refused.length === 0 ? null : (
                <ErrorAlert title={i18n.t("Didn't save")}>
                    {refused.map((line) => (
                        <p key={line}>{line}</p>
                    ))}
                </ErrorAlert>
            )}
        </>
    )
}
