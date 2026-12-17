import { Button, ButtonStrip, Modal, ModalActions, ModalContent, ModalTitle, NoticeBox } from '@dhis2/ui'
import { FORM_ERROR } from 'final-form'
import type { FC } from 'react'
import { Form } from 'react-final-form'
import modalStyles from '../../../components/modal-fields.module.css'
import { useAuthAxios } from '../../../hooks/index.ts'
import { Deployment } from '../../../types/index.ts'
import { refusalMessage } from '../../../utils/deploy-state.ts'
import { ExtendTtlSelect } from '../../instance-form/fields/extend-ttl-select.tsx'
import styles from './extend-lifetime-modal.module.css'

/* The Lifetime field of the edit form on its own, offering only later ends: its presets count from
 * now, so a short one would cut an instance with days left short. A PATCH carrying only a ttl touches
 * nothing on the cluster, so this finishes without a redeploy. */
export const ExtendLifetimeModal: FC<{ deployment: Deployment; onClose: () => void; onExtended: () => void }> = ({ deployment, onClose, onExtended }) => {
    const [, patch] = useAuthAxios({ url: `/deployments/${deployment.id}`, method: 'PATCH' }, { manual: true })

    const submit = async ({ ttl }: { ttl: number }) => {
        try {
            await patch({ data: { ttl } })
            onExtended()
            onClose()
            return undefined
        } catch (error) {
            return { [FORM_ERROR]: refusalMessage(error, "The server didn't accept the change. Try again.") }
        }
    }

    return (
        <Form onSubmit={submit} initialValues={{ ttl: deployment.ttl }}>
            {({ handleSubmit, pristine, invalid, submitting, submitError }) => (
                <Modal onClose={onClose}>
                    <ModalTitle>Extend lifetime of {deployment.name}</ModalTitle>
                    <ModalContent className={modalStyles.fields}>
                        <div className={styles.lifetime}>
                            <ExtendTtlSelect deployment={deployment} extendOnly />
                        </div>
                        {submitError && (
                            <NoticeBox error title="Couldn't extend the lifetime">
                                {submitError}
                            </NoticeBox>
                        )}
                    </ModalContent>
                    <ModalActions>
                        <ButtonStrip end>
                            <Button secondary onClick={onClose} disabled={submitting}>
                                Cancel
                            </Button>
                            <Button primary onClick={() => void handleSubmit()} disabled={pristine || invalid} loading={submitting}>
                                Extend
                            </Button>
                        </ButtonStrip>
                    </ModalActions>
                </Modal>
            )}
        </Form>
    )
}
