import i18n from '@dhis2/d2-i18n'
import { Button } from '@/components/dhis2/ui/button'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/dhis2/ui/dropdown-menu'
import { useVisitFormContext } from './context'

/** Prints the visit: every form as what was recorded, or blank to fill by hand. */
export const VisitFormPrint = () => {
    const { printing, print } = useVisitFormContext()
    return (
        <div className="print:hidden">
            <DropdownMenu>
                <DropdownMenuTrigger
                    disabled={printing !== undefined}
                    render={<Button variant="ghost" focusableWhenDisabled />}
                >
                    {printing === undefined
                        ? i18n.t('Print')
                        : i18n.t('Preparing…')}
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                    <DropdownMenuItem onClick={() => print('record')}>
                        {i18n.t('What was recorded')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => print('blank')}>
                        {i18n.t('Blank forms')}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    )
}
