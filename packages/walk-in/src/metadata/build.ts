import {
    ATTRIBUTES,
    CLINICS,
    COUNTRY,
    DISTRICT,
    PERSON,
    PROGRAM,
    RULES,
    STAGES,
    type OptionSetDef,
} from '../catalogue'
import { KIND } from '../ids'
import { uid } from '../uid'

const ref = (kind: string, code: string) => ({ id: uid(kind, code) })
const OPENING = '2000-01-01'

/** Metadata readable by everyone; tracker data readable and writable by everyone logged in. */
const SHARING = {
    public: 'rwrw----',
    external: false,
    users: {},
    userGroups: {},
}

const fields = () =>
    STAGES.flatMap((s) => s.sections.flatMap((sec) => sec.fields))

const places = () => {
    const unit = (code: string, name: string, parent?: string) => ({
        id: uid(KIND.orgUnit, code),
        code,
        name,
        shortName: name,
        openingDate: OPENING,
        ...(parent && { parent: ref(KIND.orgUnit, parent) }),
    })
    return {
        organisationUnits: [
            unit(COUNTRY.code, COUNTRY.name),
            unit(DISTRICT.code, DISTRICT.name, COUNTRY.code),
            ...CLINICS.map((c) => unit(c.code, c.name, DISTRICT.code)),
        ],
        organisationUnitLevels: ['Country', 'District', 'Clinic'].map(
            (name, i) => ({
                id: uid('organisationUnitLevel', `WLK_LEVEL_${i + 1}`),
                code: `WLK_LEVEL_${i + 1}`,
                name,
                level: i + 1,
            })
        ),
    }
}

const optionSets = () => {
    const sets = new Map<string, OptionSetDef>()
    for (const def of [
        ...ATTRIBUTES.flatMap((a) => (a.optionSet ? [a.optionSet] : [])),
        ...fields().flatMap((f) => (f.optionSet ? [f.optionSet] : [])),
    ])
        sets.set(def.code, def)
    const optionId = (set: string, code: string) =>
        uid('option', `${set}:${code}`)
    return {
        optionSets: [...sets.values()].map((s) => ({
            id: uid(KIND.optionSet, s.code),
            code: s.code,
            name: s.name,
            valueType: 'TEXT',
            options: s.options.map(([code]) => ({
                id: optionId(s.code, code),
            })),
        })),
        options: [...sets.values()].flatMap((s) =>
            s.options.map(([code, name], i) => ({
                id: optionId(s.code, code),
                code,
                name,
                sortOrder: i + 1,
                optionSet: ref(KIND.optionSet, s.code),
            }))
        ),
    }
}

const person = () => {
    const trackedEntityAttributes = ATTRIBUTES.map((a) => ({
        id: uid(KIND.attribute, a.code),
        code: a.code,
        name: a.name,
        shortName: a.name,
        valueType: a.valueType,
        aggregationType: 'NONE',
        ...(a.optionSet && {
            optionSet: ref(KIND.optionSet, a.optionSet.code),
        }),
        ...(a.generated && {
            unique: true,
            generated: true,
            // The clinic's whole code then a sequence: HARROW-00042. An empty format keeps codes of any length;
            // a format of dots demands exactly that many characters.
            pattern: 'ORG_UNIT_CODE() + "-" + SEQUENTIAL(#####)',
            orgunitScope: true,
        }),
    }))
    const trackedEntityTypes = [
        {
            id: uid(KIND.trackedEntityType, PERSON),
            code: PERSON,
            name: 'Person',
            shortName: 'Person',
            minAttributesRequiredToSearch: 1,
            sharing: SHARING,
            trackedEntityTypeAttributes: ATTRIBUTES.map((a) => ({
                id: uid('trackedEntityTypeAttribute', a.code),
                trackedEntityAttribute: ref(KIND.attribute, a.code),
                searchable: a.searchable === true,
                mandatory: a.mandatory === true,
                displayInList: true,
            })),
        },
    ]
    return { trackedEntityAttributes, trackedEntityTypes }
}

const legendSetsAndElements = () => {
    const all = fields()
    if (new Set(all.map((f) => f.code)).size !== all.length)
        throw new Error('A data element code is used twice')
    const legendSets = all.flatMap((f) =>
        f.legend
            ? [
                  {
                      id: uid(KIND.legendSet, f.code),
                      code: f.code,
                      name: `${f.name} (${f.code})`,
                      legends: f.legend.map(
                          ([startValue, endValue, name, color], i) => ({
                              id: uid('legend', `${f.code}:${i + 1}`),
                              name,
                              startValue,
                              endValue,
                              color,
                          })
                      ),
                  },
              ]
            : []
    )
    // Names are unique in DHIS2 and labels like "Notes" or "How often" recur, so the code joins the name; forms show
    // the form name.
    const dataElements = all.map((f) => ({
        id: uid(KIND.dataElement, f.code),
        code: f.code,
        name: `${f.name} (${f.code})`,
        shortName: f.code,
        formName: f.name,
        valueType: f.valueType,
        domainType: 'TRACKER',
        aggregationType: 'NONE',
        ...(f.optionSet && {
            optionSet: ref(KIND.optionSet, f.optionSet.code),
        }),
        ...(f.legend && { legendSets: [ref(KIND.legendSet, f.code)] }),
    }))
    return { legendSets, dataElements }
}

const programme = () => {
    const program = {
        id: uid(KIND.program, PROGRAM.code),
        code: PROGRAM.code,
        name: PROGRAM.name,
        shortName: PROGRAM.name,
        programType: 'WITH_REGISTRATION',
        trackedEntityType: ref(KIND.trackedEntityType, PERSON),
        displayIncidentDate: false,
        enrollmentDateLabel: 'First visit',
        onlyEnrollOnce: true,
        minAttributesRequiredToSearch: 1,
        accessLevel: 'OPEN',
        organisationUnits: CLINICS.map((c) => ref(KIND.orgUnit, c.code)),
        programStages: STAGES.map((s) => ref(KIND.stage, s.code)),
        programTrackedEntityAttributes: ATTRIBUTES.map((a, i) => ({
            id: uid('programTrackedEntityAttribute', a.code),
            trackedEntityAttribute: ref(KIND.attribute, a.code),
            mandatory: a.mandatory === true,
            searchable: a.searchable === true,
            displayInList: true,
            sortOrder: i + 1,
        })),
        sharing: SHARING,
    }
    const programStages = STAGES.map((s, i) => ({
        id: uid(KIND.stage, s.code),
        code: s.code,
        name: s.name,
        description: s.description,
        program: ref(KIND.program, PROGRAM.code),
        sortOrder: i + 1,
        repeatable: true,
        autoGenerateEvent: false,
        openAfterEnrollment: false,
        executionDateLabel: 'Visit date',
        validationStrategy: 'ON_COMPLETE',
        programStageDataElements: s.sections
            .flatMap((sec) => sec.fields)
            .map((f, j) => ({
                id: uid('programStageDataElement', `${s.code}:${f.code}`),
                dataElement: ref(KIND.dataElement, f.code),
                compulsory: f.compulsory === true,
                sortOrder: j + 1,
            })),
        programStageSections: s.sections.map((_, j) =>
            ref('programStageSection', `${s.code}:${j + 1}`)
        ),
        sharing: SHARING,
    }))
    const programStageSections = STAGES.flatMap((s) =>
        s.sections.map((sec, j) => ({
            id: uid('programStageSection', `${s.code}:${j + 1}`),
            name: sec.name,
            sortOrder: j + 1,
            programStage: ref(KIND.stage, s.code),
            dataElements: sec.fields.map((f) => ref(KIND.dataElement, f.code)),
        }))
    )
    return { programs: [program], programStages, programStageSections }
}

const rules = () => {
    const used = new Set<string>()
    for (const r of RULES) {
        const texts = [
            r.condition,
            ...r.actions.map((a) => ('data' in a ? a.data : '')),
        ]
        for (const t of texts)
            for (const m of t.matchAll(/#\{(\w+)\}/g)) used.add(m[1])
    }
    const known = new Set(fields().map((f) => f.code))
    for (const code of used)
        if (!known.has(code))
            throw new Error(`A rule names ${code}, which is no data element`)

    const program = ref(KIND.program, PROGRAM.code)
    const actionId = (rule: string, i: number) =>
        uid('programRuleAction', `${rule}:${i + 1}`)
    return {
        // Named by the data element code, so `#{CODE}` in a condition resolves to it.
        programRuleVariables: [...used].map((code) => ({
            id: uid('programRuleVariable', code),
            name: code,
            program,
            programRuleVariableSourceType: 'DATAELEMENT_CURRENT_EVENT',
            dataElement: ref(KIND.dataElement, code),
            useCodeForOptionSet: true,
        })),
        programRules: RULES.map((r) => ({
            id: uid('programRule', r.code),
            name: r.name,
            program,
            programStage: ref(KIND.stage, r.stage),
            condition: r.condition,
            programRuleActions: r.actions.map((_, i) => ({
                id: actionId(r.code, i),
            })),
        })),
        programRuleActions: RULES.flatMap((r) =>
            r.actions.map((a, i) => ({
                id: actionId(r.code, i),
                programRule: ref('programRule', r.code),
                programRuleActionType: a.type,
                dataElement: ref(KIND.dataElement, a.field),
                ...('text' in a && { content: a.text }),
                ...('data' in a && { data: a.data }),
            }))
        ),
    }
}

/** The whole clinic as one `/api/metadata` payload. */
export const buildMetadata = () => {
    const { legendSets, dataElements } = legendSetsAndElements()
    return {
        ...places(),
        ...optionSets(),
        ...person(),
        legendSets,
        dataElements,
        ...programme(),
        ...rules(),
    }
}

export type MetadataPayload = ReturnType<typeof buildMetadata>
