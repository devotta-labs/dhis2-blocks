import i18n from '@dhis2/d2-i18n'
import { formatDhis2Value } from '@/components/dhis2-value-display'
import { languageTags } from '@/components/dhis2-value-types'
import type { ValueSettings } from '@/components/dhis2-value-types'
import { fieldDisplay } from '@/components/program-rules'
import type {
    Blame,
    BlameContext,
    RuleOutcome,
    RuleReason,
} from '@/components/program-rules'

const SHOWN_REASONS = 3

/** How the form shows a value in its explanations: in the system's calendar, an org unit by its name. */
export const displayWith = (
    settings: ValueSettings,
    names: ReadonlyMap<string, string>
) =>
    ((value, { valueType, options }) =>
        formatDhis2Value(
            value,
            {
                valueType,
                optionSet: options && {
                    options: options.map(({ code, name }) => ({
                        code,
                        displayName: name,
                    })),
                },
            },
            { calendar: settings.calendar, orgUnitNames: names }
        )) satisfies BlameContext['display']

/** What names an answer a rule read: its label, and where it came from when that is outside the form. */
export const reasonLabel = ({ label, from }: RuleReason) => {
    if (from === undefined) {
        return label
    }
    if (from.kind === 'enrollment') {
        return i18n.t('{{label}} (from the enrolment)', {
            label,
            interpolation: { escapeValue: false },
        })
    }
    if (from.previous) {
        return i18n.t('{{label}} (previous event)', {
            label,
            interpolation: { escapeValue: false },
        })
    }
    return from.stage === undefined
        ? i18n.t('{{label}} (another event)', {
              label,
              interpolation: { escapeValue: false },
          })
        : i18n.t('{{label}} ({{stage}})', {
              label,
              interpolation: { escapeValue: false },
              stage: from.stage,
          })
}

const listOf = (items: string[]) =>
    new Intl.ListFormat(languageTags(), { type: 'conjunction' }).format(items)

const reasonsOf = (because: Blame['because']) => {
    const reasons = because.slice(0, SHOWN_REASONS).map((reason) => {
        const { value } = reason
        const label = reasonLabel(reason)
        return value === undefined
            ? i18n.t('{{label}} is not answered', {
                  label,
                  interpolation: { escapeValue: false },
              })
            : i18n.t('{{label}} is {{value}}', {
                  label,
                  value,
                  interpolation: { escapeValue: false },
              })
    })
    const more = because.length - SHOWN_REASONS
    return listOf(
        more > 0
            ? [...reasons, i18n.t('{{count}} more', { count: more })]
            : reasons
    )
}

const ruleSentence = (blame: Blame, label: string) => {
    const rule = blame.ruleName
    switch (blame.effect) {
        case 'assigned':
            return blame.value === undefined
                ? i18n.t('Cleared by rule "{{rule}}"', {
                      rule,
                      label,
                      interpolation: { escapeValue: false },
                  })
                : i18n.t('Set by rule "{{rule}}"', {
                      rule,
                      label,
                      interpolation: { escapeValue: false },
                  })
        case 'required':
            return i18n.t('Required by rule "{{rule}}"', {
                rule,
                label,
                interpolation: { escapeValue: false },
            })
        case 'options':
            return i18n.t('Some options removed by rule "{{rule}}"', {
                rule,
                label,
                interpolation: { escapeValue: false },
            })
        case 'message':
            return i18n.t('Said by rule "{{rule}}"', {
                rule,
                label,
                interpolation: { escapeValue: false },
            })
        case 'hidden':
        case 'sectionHidden':
            return i18n.t('{{label}}: hidden by rule "{{rule}}"', {
                rule,
                label,
                interpolation: { escapeValue: false },
                nsSeparator: '::',
            })
    }
}

/** One blame of the field or section labelled `label` in a sentence: a set field's description, a hidden question's line. */
export const blameLine = (blame: Blame, label: string) => {
    const sentence =
        blame.because.length === 0
            ? ruleSentence(blame, label)
            : i18n.t('{{sentence}} because {{reasons}}', {
                  sentence: ruleSentence(blame, label),
                  reasons: reasonsOf(blame.because),
                  interpolation: { escapeValue: false },
              })
    const hidden = blame.effect === 'hidden' || blame.effect === 'sectionHidden'
    if (!hidden || blame.value === undefined) {
        return sentence
    }
    return blame.stored
        ? i18n.t(
              '{{sentence}}. Your answer "{{value}}" will be removed when you save.',
              {
                  sentence,
                  value: blame.value,
                  interpolation: { escapeValue: false },
              }
          )
        : i18n.t(
              '{{sentence}}. Your answer "{{value}}" is not saved while it is hidden.',
              {
                  sentence,
                  value: blame.value,
                  interpolation: { escapeValue: false },
              }
          )
}

const leadOf = (blame: Blame) => {
    switch (blame.effect) {
        case 'assigned':
            return blame.value === undefined
                ? i18n.t('Cleared')
                : i18n.t('Set to {{value}}', {
                      value: blame.value,
                      interpolation: { escapeValue: false },
                  })
        case 'required':
            return i18n.t('Required')
        case 'options':
            return i18n.t('Some options removed')
        case 'message':
            return blame.value ?? ''
        case 'hidden':
        case 'sectionHidden':
            return i18n.t('Hidden')
    }
}

/** What one blame did and why, in the reader's words, as an explanation opens with: `Set to 300 because Weight (kg) is 150.` */
export const blameLead = (blame: Blame) =>
    blame.because.length === 0
        ? leadOf(blame)
        : i18n.t('{{lead}} because {{reasons}}.', {
              lead: leadOf(blame),
              reasons: reasonsOf(blame.because),
              interpolation: { escapeValue: false },
          })

/**
 * The words a field's marker says of its blames, by the main one: set, required or fewer options. None for messages
 * alone, which say themselves under the field.
 */
export const markerOf = (blames: readonly Blame[]) => {
    const has = (effect: Blame['effect']) =>
        blames.some((blame) => blame.effect === effect)
    if (has('assigned')) {
        return i18n.t('Set automatically')
    }
    if (has('required')) {
        return i18n.t('Required here')
    }
    return has('options') ? i18n.t('Fewer options') : undefined
}

/** What the rules changed between two outcomes, for an announcement; `''` when nothing changed. */
export const ruleChanges = (
    before: RuleOutcome,
    after: RuleOutcome,
    context: BlameContext
) =>
    [...context.form.fields.values()]
        .flatMap(({ id, label }) => {
            if (after.hidden.has(id) !== before.hidden.has(id)) {
                return after.hidden.has(id)
                    ? i18n.t('{{label}} hidden.', {
                          label,
                          interpolation: { escapeValue: false },
                      })
                    : i18n.t('{{label}} shown.', {
                          label,
                          interpolation: { escapeValue: false },
                      })
            }
            if (after.hidden.has(id)) {
                return []
            }
            const said: string[] = []
            if (after.required.has(id) !== before.required.has(id)) {
                said.push(
                    after.required.has(id)
                        ? i18n.t('{{label}} required.', {
                              label,
                              interpolation: { escapeValue: false },
                          })
                        : i18n.t('{{label}} not required.', {
                              label,
                              interpolation: { escapeValue: false },
                          })
                )
            }
            const assigned = after.assigned.get(id)
            if (
                assigned !== undefined &&
                assigned.value !== before.effective[id]
            ) {
                said.push(
                    assigned.value === undefined
                        ? i18n.t('{{label}} cleared.', {
                              label,
                              interpolation: { escapeValue: false },
                          })
                        : i18n.t('{{label}} set to {{value}}.', {
                              label,
                              interpolation: { escapeValue: false },
                              value: fieldDisplay(id, assigned.value, context),
                          })
                )
            }
            return said
        })
        .join(' ')
