import { Button, ButtonStrip, InputField, Modal, ModalActions, ModalContent, ModalTitle, NoticeBox } from '@dhis2/ui'
import type { AnyObject } from 'final-form'
import type { FC } from 'react'
import { useEffect, useState } from 'react'
import { useDebounce } from 'use-debounce'
import { useAuthAxios } from '../../../hooks/index.ts'
import type { BulkDeployError } from '../../../hooks/use-stack-deployment-creation.ts'
import type { BulkDeploymentNameAvailability, ClusterResources } from '../../../types/index.ts'
import { errorMessage } from '../../../utils/error-message.ts'
import { prefixReason } from '../../../utils/name-reason.ts'
import styles from '../styles.module.css'
import { formatGi, isBusy, listNames, perInstanceResources } from './bulk-summary.ts'

/* The most one bulk deploy creates comes with every availability check, so it is unknown only until the first one answers. */
const parseCount = (count: string, maxCount?: number) => {
    const parsed = Number(count)
    return Number.isInteger(parsed) && parsed >= 1 && (maxCount === undefined || parsed <= maxCount) ? parsed : undefined
}

/* The names are checked as they are typed so a taken one shows before anything is sent, but the bulk deploy checks them again when it creates the deployments and creates none if one was taken in between. */
export const BulkDeployModal: FC<{
    group: string
    values: AnyObject
    initialPrefix: string
    onCancel: () => void
    onDeploy: (prefix: string, count: number) => Promise<BulkDeployError | undefined>
    editingIgnored?: boolean
}> = ({ group, values, initialPrefix, onCancel, onDeploy, editingIgnored }) => {
    const [prefix, setPrefix] = useState(initialPrefix)
    const [countInput, setCountInput] = useState('2')
    const [deploying, setDeploying] = useState(false)
    const [deployError, setDeployError] = useState<BulkDeployError>()
    /* Kept from the last check that answered, so a count over it is flagged without asking again and the prefix can be counted while the next check is on its way. */
    const [maxCount, setMaxCount] = useState<number>()
    const [maxPrefixLength, setMaxPrefixLength] = useState<number>()
    const count = parseCount(countInput, maxCount)
    const [{ data: resources }] = useAuthAxios<ClusterResources>(`/groups/${encodeURIComponent(group)}/resources`, { useCache: false })
    const each = perInstanceResources(values)
    const [checkedPrefix] = useDebounce(prefix, 300)
    const [checkedCount] = useDebounce(count, 300)
    const ready = !!checkedPrefix && !!checkedCount
    const [{ data: availability, loading, error }] = useAuthAxios<BulkDeploymentNameAvailability>(
        { url: '/deployments/bulk/availability', params: { group, prefix: checkedPrefix, count: checkedCount } },
        { manual: !ready, useCache: false }
    )
    useEffect(() => {
        /* A count sent before the first answer can be over it, and the refusal says what it is. */
        const max = availability?.maxCount ?? Number(error ? errorMessage(error).match(/count must be at most (\d+)/)?.[1] : undefined)
        if (max) {
            setMaxCount(max)
        }
    }, [availability?.maxCount, error])
    useEffect(() => {
        if (availability?.maxPrefixLength) {
            setMaxPrefixLength(availability.maxPrefixLength)
        }
    }, [availability?.maxPrefixLength])
    const current =
        ready && checkedPrefix === prefix && checkedCount === count && !loading && !error && availability?.names?.length === count && availability.names[0] === `${prefix}-1`
            ? availability
            : undefined
    const taken = current?.taken ?? []
    const prefixTooLong = !!current?.maxPrefixLength && prefix.length > current.maxPrefixLength
    const canDeploy = !!current && !current.reason && taken.length === 0 && !deploying

    const deploy = async () => {
        if (!count) {
            return
        }
        setDeploying(true)
        setDeployError(await onDeploy(prefix, count))
        setDeploying(false)
    }

    return (
        <Modal onClose={deploying ? undefined : onCancel}>
            <ModalTitle>Create several instances</ModalTitle>
            <ModalContent>
                <div className={styles.bulkFields}>
                    <InputField
                        label="Name prefix"
                        value={prefix}
                        onChange={({ value }) => setPrefix(value ?? '')}
                        helpText={maxPrefixLength && prefix ? `${prefix.length} / ${maxPrefixLength}` : undefined}
                        required
                        className={styles.bulkPrefix}
                    />
                    <InputField
                        label="How many"
                        type="number"
                        min="1"
                        max={maxCount === undefined ? undefined : String(maxCount)}
                        value={countInput}
                        onChange={({ value }) => setCountInput(value ?? '')}
                        error={!count}
                        validationText={count ? undefined : maxCount ? `Enter a number from 1 to ${maxCount}` : 'Enter a whole number from 1'}
                        required
                        inputWidth="100px"
                    />
                </div>
                {/* What will be created, in one line: the run of names and what they add up to. */}
                {prefix && count && (
                    <p className={styles.bulkPreview}>
                        <strong>{count === 1 ? `${prefix}-1` : `${prefix}-1 to ${prefix}-${count}`}</strong> in {group}
                        {(each.disk > 0 || each.memory > 0) && (
                            <span className={styles.bulkTotals}>
                                {' '}
                                · {formatGi(each.disk * count)} disk, {formatGi(each.memory * count)} memory in total
                            </span>
                        )}
                    </p>
                )}
                <div className={styles.bulkNotices}>
                    {count && isBusy(resources) && (
                        <NoticeBox dense warning title={`${group} is already busy`}>
                            It&apos;s using {resources?.CPU} of its CPU and {resources?.Memory} of its memory. {count} more {count === 1 ? 'instance' : 'instances'} may not fit.
                        </NoticeBox>
                    )}
                    {current && current.reason && (
                        <NoticeBox dense error>
                            {prefixTooLong ? `Use a prefix of ${current.maxPrefixLength} characters or fewer` : prefixReason(current.reason)}
                        </NoticeBox>
                    )}
                    {taken.length > 0 && (
                        <NoticeBox dense warning title={`${listNames(taken)} already ${taken.length === 1 ? 'exists' : 'exist'} in ${group}`}>
                            Choose another prefix.
                        </NoticeBox>
                    )}
                </div>
                {error && !loading && !!count && (
                    <NoticeBox dense error>
                        Couldn&apos;t check the names: {error.message}
                    </NoticeBox>
                )}
                {deployError && (
                    <NoticeBox dense error title={deployError.refused ? 'Nothing was created' : 'Some instances may have been created'}>
                        {deployError.refused ? deployError.message : `${deployError.message} Check the instance list before you try again.`}
                    </NoticeBox>
                )}
                {editingIgnored && (
                    <p className={styles.note}>None of these instances will be editing the database. Only one instance can, so start it from that instance&apos;s page.</p>
                )}
            </ModalContent>
            <ModalActions>
                <ButtonStrip end>
                    <Button secondary disabled={deploying} onClick={onCancel}>
                        Cancel
                    </Button>
                    <Button primary disabled={!canDeploy} loading={deploying || (ready && loading)} onClick={() => void deploy()}>
                        {count ? `Create ${count} ${count === 1 ? 'instance' : 'instances'}` : 'Create'}
                    </Button>
                </ButtonStrip>
            </ModalActions>
        </Modal>
    )
}
