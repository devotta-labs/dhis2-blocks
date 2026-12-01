import { Tabs } from '@base-ui/react/tabs'
import { Code2, PanelsTopLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import type { CanvasSource } from './canvasSource'
import { CanvasCode } from './CanvasCode'

export const LabCanvas = ({
    source,
    children,
}: {
    source: CanvasSource
    children: ReactNode
}) => (
    <Tabs.Root
        defaultValue="canvas"
        render={<section aria-label="Canvas preview" />}
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card print:block print:overflow-visible print:rounded-none print:border-0 print:bg-transparent"
    >
        <Tabs.List
            aria-label="Canvas view"
            className="flex h-10 shrink-0 items-center gap-1 border-b border-border px-2 print:hidden"
        >
            {(
                [
                    ['canvas', 'Canvas', PanelsTopLeft],
                    ['code', 'Code', Code2],
                ] as const
            ).map(([value, label, Icon]) => (
                <Tabs.Tab
                    key={value}
                    value={value}
                    className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring data-active:bg-muted data-active:text-foreground"
                >
                    <Icon aria-hidden="true" className="size-3.5" />
                    {label}
                </Tabs.Tab>
            ))}
        </Tabs.List>
        <Tabs.Panel
            value="canvas"
            keepMounted
            className="lab-graticule relative min-h-0 flex-1 overflow-auto print:overflow-visible print:bg-transparent print:bg-none"
        >
            <div className="docs-preview-surface flex flex-col gap-3 p-3 [font-family:Roboto,Helvetica,Arial,sans-serif] text-dhis2-foreground [color-scheme:light] md:p-6 print:p-0">
                {children}
            </div>
        </Tabs.Panel>
        <Tabs.Panel
            value="code"
            className="min-h-0 flex-1 overflow-hidden print:hidden"
        >
            <CanvasCode source={source} />
        </Tabs.Panel>
    </Tabs.Root>
)
