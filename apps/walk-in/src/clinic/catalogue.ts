import {
    ATTR,
    ATTRIBUTES,
    CLINICS,
    STAGE,
    STAGES,
    VISIT_TEMPLATES,
    type AttributeDef,
    type FieldDef,
    type VisitTemplate,
} from '@dhis2-blocks/walk-in/src/catalogue'
import {
    attributeId,
    attributeIds,
    clinicId,
    dataElementId,
    personTypeId,
    programId,
    stageId,
    stageIds,
} from '@dhis2-blocks/walk-in/src/ids'

export {
    ATTR,
    ATTRIBUTES,
    STAGE,
    VISIT_TEMPLATES,
    attributeId,
    attributeIds,
    dataElementId,
    personTypeId,
    programId,
    stageId,
    stageIds,
}
export type { AttributeDef, VisitTemplate }

const clinics = new Map(
    CLINICS.map((clinic) => [clinicId(clinic.code), clinic])
)

export const clinicIds = [...clinics.keys()]

export const isClinic = (orgUnitId: string) => clinics.has(orgUnitId)

/** The clinic's name as the catalogue declares it; empty for an org unit outside it. */
export const clinicName = (orgUnitId: string) =>
    clinics.get(orgUnitId)?.name ?? ''

/** The clinic's code, which a clinic number starts with. */
export const clinicCode = (orgUnitId: string) => clinics.get(orgUnitId)?.code

const stages = new Map(
    STAGES.map((stage, order) => [stageId(stage.code), { ...stage, order }])
)

/** The form's name, by its programme stage id. */
export const stageName = (programStageId: string) =>
    stages.get(programStageId)?.name ?? ''

/** Where a form sits in the add menu, so a visit lists its forms in that order. */
export const stageOrder = (programStageId: string) =>
    stages.get(programStageId)?.order ?? STAGES.length

const fields = new Map<string, FieldDef>(
    STAGES.flatMap((stage) =>
        stage.sections.flatMap((section) =>
            section.fields.map((field) => [dataElementId(field.code), field])
        )
    )
)

/** A stored value of a field with options, by the option's name; any other value as stored. */
export const optionName = (dataElement: string, value: string) =>
    fields
        .get(dataElement)
        ?.optionSet?.options.find(([code]) => code === value)?.[1] ?? value

/** The attribute as `ValueInput` takes it. */
export const attributeField = (attribute: AttributeDef) =>
    attribute.optionSet === undefined
        ? { valueType: attribute.valueType }
        : {
              valueType: attribute.valueType,
              options: attribute.optionSet.options.map(([code, name]) => ({
                  code,
                  name,
              })),
          }
