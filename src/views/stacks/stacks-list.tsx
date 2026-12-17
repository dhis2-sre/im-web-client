import type { FC } from 'react'
import { ListPage } from '../../components/index.ts'
import type { ListColumn } from '../../components/index.ts'
import { useStacks } from '../../hooks/index.ts'
import type { Stack } from '../../types/index.ts'

const columns: ListColumn<Stack>[] = [{ key: 'name', label: 'Name', render: (stack) => stack.name, sortValue: (stack) => stack.name }]

export const StacksList: FC = () => {
    const { stacks, loading, error } = useStacks()

    return (
        <ListPage
            title="Stacks"
            columns={columns}
            // The context holds an empty list until the stacks arrive, which would show as "No stacks"
            rows={loading || error ? undefined : stacks}
            rowKey={(stack) => stack.name}
            rowHref={(stack) => `/stacks/${stack.name}`}
            loading={loading}
            error={error ? { title: "Couldn't load stacks", description: error.message } : undefined}
            empty={{ title: 'No stacks' }}
        />
    )
}
