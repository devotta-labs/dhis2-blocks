interface NavigationLink {
    title: string
    href: string
}

interface NavigationCategory {
    title: string
    links: readonly NavigationLink[]
}

/** A top-level part of the sidebar: its pages, or categories of them. */
type NavigationSection =
    | { title: string; links: readonly NavigationLink[] }
    | { title: string; categories: readonly NavigationCategory[] }

export const docsNavigation: readonly NavigationSection[] = [
    {
        title: 'Getting started',
        links: [
            { title: 'Introduction', href: '/' },
            { title: 'Installation', href: '/installation' },
        ],
    },
    {
        title: 'Blocks',
        categories: [
            {
                title: 'General',
                links: [
                    { title: 'Alert', href: '/blocks/alert' },
                    { title: 'Badge', href: '/blocks/badge' },
                    { title: 'Button', href: '/blocks/button' },
                    { title: 'Card', href: '/blocks/card' },
                    { title: 'Chart', href: '/blocks/chart' },
                    { title: 'Checkbox', href: '/blocks/checkbox' },
                    { title: 'Combobox', href: '/blocks/combobox' },
                    {
                        title: 'Context Selector',
                        href: '/blocks/context-selector',
                    },
                    { title: 'Dialog', href: '/blocks/dialog' },
                    { title: 'Dropdown Menu', href: '/blocks/dropdown-menu' },
                    { title: 'Field', href: '/blocks/field' },
                    { title: 'Input', href: '/blocks/input' },
                    { title: 'Input Group', href: '/blocks/input-group' },
                    { title: 'Popover', href: '/blocks/popover' },
                    { title: 'Radio Group', href: '/blocks/radio-group' },
                    { title: 'Select', href: '/blocks/select' },
                    { title: 'Sidebar', href: '/blocks/sidebar' },
                    { title: 'Spinner', href: '/blocks/spinner' },
                    { title: 'Switch', href: '/blocks/switch' },
                    { title: 'Table', href: '/blocks/table' },
                    { title: 'Textarea', href: '/blocks/textarea' },
                    { title: 'Toggle Group', href: '/blocks/toggle-group' },
                    { title: 'Tooltip', href: '/blocks/tooltip' },
                ],
            },
            {
                title: 'EMR',
                links: [
                    { title: 'Working List', href: '/blocks/working-list' },
                    { title: 'Calendar', href: '/blocks/calendar' },
                    {
                        title: 'Organisation Unit Switcher',
                        href: '/blocks/org-unit-switcher',
                    },
                    {
                        title: 'Observation Cards',
                        href: '/blocks/observation-cards',
                    },
                    { title: 'Timeline', href: '/blocks/timeline' },
                    {
                        title: 'Tracked Entity Finder',
                        href: '/blocks/tracked-entity-finder',
                    },
                    {
                        title: 'Tracked Entity Header',
                        href: '/blocks/tracked-entity-header',
                    },
                ],
            },
            {
                title: 'Data entry',
                links: [
                    { title: 'Spreadsheet', href: '/blocks/spreadsheet' },
                    { title: 'Value input', href: '/blocks/dhis2-value-input' },
                    {
                        title: 'Tracker Data Entry',
                        href: '/blocks/tracker-data-entry',
                    },
                    { title: 'Event Form', href: '/blocks/event-form' },
                    { title: 'Visit Form', href: '/blocks/visit-form' },
                    {
                        title: 'Visit Schedule',
                        href: '/blocks/visit-schedule',
                    },
                    { title: 'Due and Missed', href: '/blocks/due-and-missed' },
                    { title: 'Next Visits', href: '/blocks/next-visits' },
                ],
            },
        ],
    },
]
