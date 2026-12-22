import { Button, IconAdd24 } from '@dhis2/ui'
import { useMemo } from 'react'
import type { FC } from 'react'
import { useNavigate } from 'react-router-dom'
import { FilterFields, GroupFilter, ListPage, MomentFromNow, OnlyMineFilter, OwnerCell, SearchFilter, useOnlyMine, useSavedSearchParams } from '../../components/index.ts'
import type { ListColumn } from '../../components/index.ts'
import { DHIS2_STACK } from '../../constants.ts'
import { useAuthAxios, useDatabaseLabels, useStack } from '../../hooks/index.ts'
import type { Deployment } from '../../types/index.ts'
import { PresetActions } from './preset-actions.tsx'
import { presetAddOns, presetMainInstance, presetSummary } from './preset-summary.ts'

type DatabaseLabels = ReturnType<typeof useDatabaseLabels>

const databaseLabel = (preset: Deployment, { labels, pending }: DatabaseLabels) => {
    const id = presetSummary(preset).databaseId
    return pending ? '' : (labels.get(id) ?? id)
}

const PresetAddOns: FC<{ preset: Deployment }> = ({ preset }) => <>{presetAddOns(preset, useStack(DHIS2_STACK).stack).join(', ')}</>

const listColumns = (databaseLabels: DatabaseLabels): ListColumn<Deployment>[] => [
    { key: 'name', label: 'Name', render: (preset) => preset.name, detail: (preset) => preset.description, sortValue: (preset) => preset.name },
    { key: 'version', label: 'DHIS2 version', render: (preset) => presetSummary(preset).version, sortValue: (preset) => presetSummary(preset).version, nowrap: true },
    { key: 'database', label: 'Database', render: (preset) => databaseLabel(preset, databaseLabels), breakAnywhere: true },
    { key: 'storage', label: 'Storage', render: (preset) => presetSummary(preset).storage, nowrap: true },
    { key: 'addOns', label: 'Add-ons', render: (preset) => <PresetAddOns preset={preset} /> },
    { key: 'owner', label: 'Owner', render: (preset) => <OwnerCell owner={preset.user} />, sortValue: (preset) => preset.user?.email ?? '' },
    { key: 'updated', label: 'Updated', render: (preset) => <MomentFromNow date={preset.updatedAt} />, sortValue: (preset) => preset.updatedAt, nowrap: true },
]

const LoadButton: FC<{ preset: Deployment }> = ({ preset }) => {
    const navigate = useNavigate()

    return (
        <Button small secondary disabled={!presetMainInstance(preset)} onClick={() => navigate(`/instances/new?preset=${preset.id}`)}>
            Create instance
        </Button>
    )
}

export const PresetsList: FC = () => {
    const navigate = useNavigate()
    const [{ data: presets, loading, error }, refetch] = useAuthAxios<Deployment[]>('/presets', { useCache: false })
    const { labels, pending } = useDatabaseLabels(Boolean(presets?.length))
    const columns = useMemo(() => listColumns({ labels, pending }), [labels, pending])
    const { onlyMine, setOnlyMine, isShown } = useOnlyMine('showOnlyMyPresets')
    const { params, update, clear } = useSavedSearchParams('presetFilters')
    const searchTerm = params.get('q') ?? ''
    const group = params.get('group')
    const term = searchTerm.trim().toLowerCase()
    const clearFilters = () => {
        clear()
        setOnlyMine(false)
    }

    const groupNames = [...new Set(presets?.map((preset) => preset.groupName))].sort()
    const shown = presets?.filter(
        (preset) =>
            isShown(preset.user) &&
            (!group || preset.groupName === group) &&
            (!term || [preset.name, preset.user?.email, preset.description].some((text) => text?.toLowerCase().includes(term)))
    )
    /* One section per group, as on the other lists, in the order of the group names. */
    const groups =
        presets &&
        groupNames.map((name) => ({ key: name, title: name, rows: shown?.filter((preset) => preset.groupName === name) ?? [] })).filter((section) => section.rows.length > 0)

    return (
        <ListPage
            title="Presets"
            actions={
                <Button primary icon={<IconAdd24 />} onClick={() => navigate('/presets/new')}>
                    New preset
                </Button>
            }
            filters={
                <>
                    <FilterFields>
                        <SearchFilter label="Search presets" value={searchTerm} onChange={(value) => update({ q: value })} />
                        <GroupFilter groups={groupNames} selected={group} onChange={(value) => update({ group: value })} />
                    </FilterFields>
                    <OnlyMineFilter checked={onlyMine} onChange={setOnlyMine} />
                </>
            }
            columns={columns}
            groups={groups}
            rowKey={(preset) => preset.id}
            rowHref={(preset) => `/presets/${preset.id}`}
            renderRowActions={(preset) => (
                <>
                    <LoadButton preset={preset} />
                    <PresetActions preset={preset} onDeleted={() => void refetch()} />
                </>
            )}
            loading={loading}
            error={error ? { title: "Couldn't load presets", description: error.message } : undefined}
            empty={
                (onlyMine || term || group) && presets?.length
                    ? {
                          title: 'No matching presets',
                          action: (
                              <Button small secondary onClick={clearFilters}>
                                  Clear filters
                              </Button>
                          ),
                      }
                    : { title: 'No presets', description: 'Create one with New preset, or save one from an instance.' }
            }
        />
    )
}
