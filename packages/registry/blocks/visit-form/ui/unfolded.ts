import { useCallback, useState } from 'react'
import { toggled } from './contributions'

/** The keys of the forms whose fields show, as each form reports them. */
export const useUnfolded = () => {
    const [unfolded, setKeys] = useState<ReadonlySet<string>>(new Set())
    const setUnfolded = useCallback(
        (key: string, on: boolean) => setKeys((keys) => toggled(keys, key, on)),
        []
    )
    return { unfolded, setUnfolded }
}
