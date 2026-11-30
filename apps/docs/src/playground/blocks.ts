/** The blocks with a playground, in the docs navigation's order; `/playground` opens the first. */
export const PLAYGROUND_BLOCKS = [
    { slug: 'working-list', title: 'Working List' },
    { slug: 'observation-cards', title: 'Observation Cards' },
    { slug: 'timeline', title: 'Timeline' },
    { slug: 'tracked-entity-finder', title: 'Tracked Entity Finder' },
    { slug: 'tracked-entity-header', title: 'Tracked Entity Header' },
    { slug: 'dhis2-value-input', title: 'Value Input' },
    { slug: 'tracker-data-entry', title: 'Tracker Data Entry' },
    { slug: 'org-unit-switcher', title: 'Organisation Unit Switcher' },
    { slug: 'event-form', title: 'Event Form' },
    { slug: 'location-input', title: 'Location Input' },
    { slug: 'tally-sheet', title: 'Tally Sheet' },
] as const

export type PlaygroundSlug = (typeof PLAYGROUND_BLOCKS)[number]['slug']
