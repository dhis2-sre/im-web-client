import { useSearchParams } from 'react-router-dom'

/* Takes on the top of the instance page's Data panel, kept side by side while Joe compares them:
 * one row of facts with the actions as rows beneath (the default, round 3.02 of the Data Panel
 * Mockups artifact), one combined row of facts and buttons (?data=combined), or this instance's
 * data and the database seed as two columns (?data=split). Not part of the product. */
export type DataLayout = 'rows' | 'combined' | 'split'

export const DATA_LAYOUTS: { value: DataLayout; label: string }[] = [
    { value: 'rows', label: 'Data: facts and rows' },
    { value: 'combined', label: 'Data: combined' },
    { value: 'split', label: 'Data: two columns' },
]

export const useDataLayout = (): DataLayout => {
    const value = useSearchParams()[0].get('data')
    return value === 'split' || value === 'combined' ? value : 'rows'
}
