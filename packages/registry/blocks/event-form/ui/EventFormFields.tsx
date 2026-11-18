import i18n from '@dhis2/d2-i18n'
import { Alert, AlertTitle } from '@/components/dhis2/ui/alert'
import { FieldGroup, FieldLegend, FieldSet } from '@/components/dhis2/ui/field'
import { ValueInput } from '@/components/dhis2-value-input'
import type { Field } from '@/components/dhis2-value-types'
import { captureOf } from '../lib/location'
import { sectionAnchorId } from '../lib/outline'
import { EVENT_DATE, LOCATION } from '../lib/validate'
import { CategoryField } from './CategoryField'
import { failedAttempt, useEventFormContext } from './context'
import { FormField, fieldModel } from './FormField'
import { HiddenByRules } from './HiddenByRules'
import { LocationField } from './LocationField'

const DATE: Field = { valueType: 'DATE' }

const hiddenTitle = (count: number) =>
    count === 1
        ? i18n.t('{{count}} question hidden by rules', { count })
        : i18n.t('{{count}} questions hidden by rules', { count })

/**
 * The form's status, its event date unless the host dates it, a choice per category of a non-default combination, the
 * event's point or area when the stage records one, then each section with a field shown, in metadata order.
 */
export const EventFormFields = () => {
    const value = useEventFormContext()
    const {
        form,
        formId,
        settings,
        state,
        rules,
        blames,
        readOnly,
        locked,
        commit,
        orgUnits,
        orgUnit,
        locationWarnKm,
        mapTiles,
        hostDate,
        history,
        headingLevel,
    } = value
    const capture = captureOf(form.featureType)
    const Heading = `h${headingLevel}` as const
    const hidden = rules.outcome?.hidden
    const failed = failedAttempt(state) !== undefined
    const lockReason = readOnly === undefined ? 'held' : 'visible'
    return (
        <>
            {readOnly === undefined ? null : (
                <Alert
                    variant={
                        rules.status === 'error' ? 'destructive' : 'default'
                    }
                >
                    <AlertTitle>{readOnly}</AlertTitle>
                </Alert>
            )}
            {hostDate ? null : (
                <ValueInput
                    id={`${formId}-${EVENT_DATE}`}
                    field={DATE}
                    settings={settings}
                    label={form.eventDateLabel}
                    value={state.eventDate}
                    onChange={commit(EVENT_DATE)}
                    required
                    readOnly={locked}
                    readOnlyReason={lockReason}
                    messages={
                        failed && !state.eventDate
                            ? [{ tone: 'error', text: i18n.t('Required') }]
                            : undefined
                    }
                />
            )}
            {form.categories.map((category) => (
                <CategoryField
                    key={category.id}
                    category={category}
                    id={`${formId}-${category.id}`}
                    value={state.categories[category.id]}
                    eventDate={state.eventDate}
                    orgUnits={orgUnits}
                    settings={settings}
                    failed={failed}
                    serverErrors={state.serverErrors.get(category.id)}
                    readOnly={locked}
                    readOnlyReason={lockReason}
                    commit={commit}
                />
            ))}
            {capture === undefined ? null : (
                <LocationField
                    id={`${formId}-${LOCATION}`}
                    capture={capture}
                    value={state.location}
                    orgUnit={orgUnit}
                    serverErrors={state.serverErrors.get(LOCATION)}
                    readOnly={locked}
                    readOnlyReason={lockReason}
                    commit={commit}
                    warnKm={locationWarnKm}
                    tiles={mapTiles}
                />
            )}
            {form.sections.map((section) => {
                const shown = section.fieldIds.filter(
                    (fieldId) => !hidden?.has(fieldId)
                )
                const sectionBlames = blames?.get(section.id)
                if (sectionBlames !== undefined && section.name !== undefined) {
                    return (
                        <HiddenByRules
                            key={section.id}
                            formId={formId}
                            title={i18n.t('"{{section}}" hidden by rules', {
                                interpolation: { escapeValue: false },
                                section: section.name,
                            })}
                            hidden={[
                                {
                                    key: section.id,
                                    label: section.name,
                                    blames: sectionBlames,
                                },
                            ]}
                        />
                    )
                }
                const hiddenHere = section.fieldIds.flatMap((fieldId) => {
                    const field = form.fields.get(fieldId)
                    const fieldBlames = hidden?.has(fieldId)
                        ? blames?.get(fieldId)
                        : undefined
                    return field && fieldBlames
                        ? [
                              {
                                  key: fieldId,
                                  label: field.label,
                                  blames: fieldBlames,
                              },
                          ]
                        : []
                })
                if (shown.length === 0 && hiddenHere.length === 0) {
                    return null
                }
                const fields = (
                    <>
                        {shown.map((fieldId) => {
                            const field = form.fields.get(fieldId)
                            return (
                                field && (
                                    <FormField
                                        key={fieldId}
                                        field={field}
                                        model={fieldModel(field, value)}
                                        id={`${formId}-${fieldId}`}
                                        formId={formId}
                                        history={history?.[fieldId]}
                                        settings={settings}
                                        commit={commit}
                                        orgUnit={orgUnit}
                                        tiles={mapTiles}
                                    />
                                )
                            )
                        })}
                        {hiddenHere.length === 0 ? null : (
                            <HiddenByRules
                                formId={formId}
                                title={hiddenTitle(hiddenHere.length)}
                                hidden={hiddenHere}
                            />
                        )}
                    </>
                )
                if (section.name === undefined) {
                    return <FieldGroup key={section.id}>{fields}</FieldGroup>
                }
                return (
                    <FieldSet key={section.id}>
                        {/* A heading to jump to, which also names the group. */}
                        <FieldLegend
                            id={sectionAnchorId(formId, section.id)}
                            tabIndex={-1}
                            render={<Heading />}
                        >
                            {section.name}
                        </FieldLegend>
                        <FieldGroup>{fields}</FieldGroup>
                    </FieldSet>
                )
            })}
        </>
    )
}
