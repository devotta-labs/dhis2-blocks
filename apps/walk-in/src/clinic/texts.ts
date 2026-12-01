import type { OrgUnitSwitcherTexts } from '@/components/org-unit-switcher'
import i18n from '@dhis2/d2-i18n'

export const clinicTexts = () =>
    ({
        label: i18n.t('Clinic'),
        searchPlaceholder: i18n.t('Search clinics'),
        choose: i18n.t('Choose a clinic'),
        noneAssigned: i18n.t('No clinic assigned'),
        loadFailed: i18n.t('Clinics could not be loaded'),
        allUnits: i18n.t('All clinics'),
        noResults: i18n.t('No clinics found'),
        loadingMore: i18n.t('Loading more clinics'),
        moreFailed: i18n.t('More clinics could not be loaded. Try again'),
        changed: (name) =>
            i18n.t('Clinic changed to {{name}}', {
                name,
                interpolation: { escapeValue: false },
            }),
    }) satisfies OrgUnitSwitcherTexts
