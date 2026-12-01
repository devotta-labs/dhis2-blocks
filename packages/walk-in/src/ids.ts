import { ATTR, CLINICS, PERSON, PROGRAM, STAGE } from './catalogue'
import { uid } from './uid'

// The kind names `uid` is called with, shared by the metadata build, the seed and the app.
export const KIND = {
    orgUnit: 'organisationUnit',
    trackedEntityType: 'trackedEntityType',
    attribute: 'trackedEntityAttribute',
    program: 'program',
    stage: 'programStage',
    dataElement: 'dataElement',
    optionSet: 'optionSet',
    legendSet: 'legendSet',
} as const

export const programId = uid(KIND.program, PROGRAM.code)
export const personTypeId = uid(KIND.trackedEntityType, PERSON)
export const stageId = (code: string): string => uid(KIND.stage, code)
export const dataElementId = (code: string): string =>
    uid(KIND.dataElement, code)
export const attributeId = (code: string): string => uid(KIND.attribute, code)
export const clinicId = (code: string): string => uid(KIND.orgUnit, code)

export const attributeIds = Object.fromEntries(
    Object.entries(ATTR).map(([key, code]) => [key, attributeId(code)])
) as Record<keyof typeof ATTR, string>

export const stageIds = Object.fromEntries(
    Object.entries(STAGE).map(([key, code]) => [key, stageId(code)])
) as Record<keyof typeof STAGE, string>

export const clinicIds = CLINICS.map(({ code }) => clinicId(code))
