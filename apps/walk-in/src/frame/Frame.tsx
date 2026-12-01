import { ClinicGate } from '@/clinic/ClinicGate'
import { clinicTexts } from '@/clinic/texts'
import { cn } from '@/components/dhis2/ui/cn'
import { OrgUnitSwitcher } from '@/components/org-unit-switcher'
import { paths } from '@/paths'
import i18n from '@dhis2/d2-i18n'
import { useMemo } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { AppMark } from './AppMark'

const navLink = ({ isActive }: { isActive: boolean }) =>
    cn(
        'rounded-dhis2-md px-3 py-1.5 text-sm font-medium no-underline hover:bg-dhis2-accent focus-visible:outline-3 focus-visible:outline-dhis2-ring',
        isActive
            ? 'bg-dhis2-selected text-dhis2-selected-foreground'
            : 'text-dhis2-foreground'
    )

/** The app bar under the DHIS2 header: the app, its clinic and its two pages; then the page in a centred column. */
export function Frame() {
    const texts = useMemo(clinicTexts, [])
    return (
        <div className="flex min-h-full flex-col bg-dhis2-background-subtle font-dhis2 text-dhis2-foreground">
            <header className="border-b border-dhis2-border-strong bg-dhis2-background print:hidden">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2">
                    <Link
                        to={paths.find}
                        className="flex items-center gap-2 rounded-dhis2-md text-dhis2-foreground no-underline focus-visible:outline-3 focus-visible:outline-dhis2-ring"
                    >
                        <AppMark className="size-7 shrink-0" />
                        <span className="text-base font-semibold whitespace-nowrap">
                            {i18n.t('Walk-in Clinic')}
                        </span>
                    </Link>
                    <div className="order-last w-full sm:order-none sm:w-72">
                        <OrgUnitSwitcher texts={texts} />
                    </div>
                    <nav
                        aria-label={i18n.t('Main')}
                        className="ms-auto flex gap-1"
                    >
                        <NavLink to={paths.find} end className={navLink}>
                            {i18n.t('Find')}
                        </NavLink>
                        <NavLink to={paths.register()} className={navLink}>
                            {i18n.t('Register')}
                        </NavLink>
                    </nav>
                </div>
            </header>
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 print:p-0">
                <ClinicGate>
                    <Outlet />
                </ClinicGate>
            </main>
        </div>
    )
}
