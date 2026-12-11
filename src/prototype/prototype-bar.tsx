import type { ChangeEvent, FC } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useAuthAxios } from '../hooks/index.ts'
import { MOCK_RESET_EVENT } from '../mock-api/events.ts'
import { DATA_LAYOUTS, useDataLayout } from './data-layout.ts'
import styles from './prototype-bar.module.css'

type MockUser = { id: number; email: string; current: boolean; groups: string[]; adminGroups: string[] }

/* The client caches the signed-in user under this key in the auth provider, which doesn't export it. */
const CURRENT_USER_LOCAL_STORAGE_KEY = 'DHIS2_IM_CURRENT_USER'

const userLabel = (user: MockUser) => {
    if (user.groups.includes('administrators')) {
        return `${user.email} (administrator)`
    }
    if (user.adminGroups.length > 0) {
        return `${user.email} (admin of ${user.adminGroups.join(', ')})`
    }
    return user.email
}

/* The prototype's scenario needs the same database seen by the person editing it and by everyone else, so this
 * swaps who the mock API thinks you are. It is not part of the product. */
export const PrototypeBar: FC = () => {
    const [{ data: users }] = useAuthAxios<MockUser[]>('/mock/users', { useCache: false, autoCatch: true })
    const [, switchUser] = useAuthAxios({ url: '/mock/user', method: 'POST' }, { manual: true, autoCatch: true })
    const [, setSearchParams] = useSearchParams()
    const dataLayout = useDataLayout()
    /* The tabs lab opens on the instance being looked at, or on my-instance. */
    const labId = useLocation().pathname.match(/^\/instances\/(\d+)/)?.[1] ?? '18'

    if (!users) {
        return null
    }

    const onChange = async (event: ChangeEvent<HTMLSelectElement>) => {
        await switchUser({ data: { id: Number(event.target.value) } })
        localStorage.removeItem(CURRENT_USER_LOCAL_STORAGE_KEY)
        window.location.reload()
    }

    return (
        <div className={styles.bar}>
            <span className={styles.label}>Prototype</span>
            <select aria-label="Signed in as" className={styles.select} value={users.find((user) => user.current)?.id ?? ''} onChange={onChange}>
                {users.map((user) => (
                    <option key={user.id} value={user.id}>
                        {userLabel(user)}
                    </option>
                ))}
            </select>
            <select
                aria-label="Data panel layout"
                className={styles.select}
                value={dataLayout}
                onChange={(event) =>
                    setSearchParams(
                        (params) => {
                            if (event.target.value === 'rows') {
                                params.delete('data')
                            } else {
                                params.set('data', event.target.value)
                            }
                            return params
                        },
                        { replace: true }
                    )
                }
            >
                {DATA_LAYOUTS.map(({ value, label }) => (
                    <option key={value} value={value}>
                        {label}
                    </option>
                ))}
            </select>
            <Link to={`/prototype/instance-tabs/${labId}`}>Tabs lab</Link>
            <Link to="/prototype/gaps">Backend gaps</Link>
            {import.meta.env.VITE_MOCK_API && (
                /* Heard by src/mock-api/install.ts, which keeps the in-page mock's data across reloads. */
                <button type="button" className={styles.reset} onClick={() => window.dispatchEvent(new Event(MOCK_RESET_EVENT))}>
                    Reset data
                </button>
            )}
        </div>
    )
}
