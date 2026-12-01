import { page, userEvent } from 'vitest/browser'
import {
    addForm,
    bodyOf,
    editable,
    formOf,
    loaded,
    MALARIA_REVIEW,
    PHONE,
    renderVisit,
} from './serve'

const MALARIA_FORM = 'Malaria test · Malaria care'

const enrolMalaria = async () => {
    await loaded()
    await addForm(/^Malaria test/)
    const malaria = formOf(MALARIA_FORM)
    await editable(MALARIA_FORM)
    await userEvent.click(malaria.getByRole('textbox', { name: 'Weight (kg)' }))
    await userEvent.keyboard('50{Tab}')
    await userEvent.fill(
        malaria.getByRole('textbox', { name: 'Incident date' }),
        '2026-11-10'
    )
    await userEvent.fill(malaria.getByRole('textbox', { name: 'Phone' }), '555')
    await userEvent.keyboard('{Tab}')
    await userEvent.click(malaria.getByRole('radio', { name: 'Female' }))
    await userEvent.click(page.getByRole('button', { name: 'Save' }))
    return malaria
}

test('puts a refused attribute of a new enrolment on its field, by name', async () => {
    const { imports } = await renderVisit({
        refuse: [
            (data) => ({
                status: 'ERROR',
                validationReport: {
                    errorReports: [
                        {
                            errorCode: 'E1064',
                            message: `Non-unique attribute value \`555\` for attribute \`${PHONE}\``,
                            trackerType: 'ENROLLMENT',
                            uid: bodyOf(data).enrollments?.[0]?.enrollment,
                            args: ['555', PHONE],
                        },
                    ],
                },
            }),
        ],
    })
    const malaria = await enrolMalaria()

    await expect.poll(() => imports()).toHaveLength(1)
    await expect
        .element(malaria.getByRole('textbox', { name: 'Phone' }))
        .toHaveAccessibleDescription(
            'Error: Non-unique attribute value `555` for attribute `Phone`'
        )
    await expect
        .element(page.getByRole('alert').filter({ hasText: "Didn't save" }))
        .not.toHaveTextContent(PHONE)
})

test('says why DHIS2 refused a scheduled event no form shows', async () => {
    const { imports } = await renderVisit({
        refuse: [
            (data) => ({
                status: 'ERROR',
                validationReport: {
                    errorReports: [
                        {
                            errorCode: 'E1000',
                            message: 'The review cannot be scheduled',
                            trackerType: 'EVENT',
                            uid: bodyOf(data).events.find(
                                ({ programStage }) =>
                                    programStage === MALARIA_REVIEW
                            )?.event,
                        },
                    ],
                },
            }),
        ],
    })
    await enrolMalaria()

    await expect.poll(() => imports()).toHaveLength(1)
    await expect
        .element(
            page
                .getByRole('alert')
                .filter({ hasText: 'The review cannot be scheduled' })
        )
        .toHaveTextContent("Didn't save")
})
