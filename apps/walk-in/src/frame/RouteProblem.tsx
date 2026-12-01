import { paths } from '@/paths'
import i18n from '@dhis2/d2-i18n'
import { Link } from 'react-router-dom'

export function RouteProblem({ missing = false }: { missing?: boolean }) {
    return (
        <div className="flex flex-col gap-2 p-6 text-sm text-dhis2-muted-foreground">
            <p className="m-0">
                {missing
                    ? i18n.t('This page does not exist.')
                    : i18n.t('Something went wrong on this page.')}
            </p>
            <Link to={paths.find} className="text-dhis2-primary">
                {i18n.t('Back to Find')}
            </Link>
        </div>
    )
}
