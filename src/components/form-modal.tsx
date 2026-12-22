import { Button, ButtonStrip, Modal, ModalActions, ModalContent, ModalTitle, NoticeBox } from '@dhis2/ui'
import { useState } from 'react'
import type { FC, ReactNode } from 'react'
import { errorMessage } from '../utils/error-message.ts'
import modalStyles from './modal-fields.module.css'

/* A dialog with fields, Cancel and one primary button. While onSubmit runs the dialog can't be closed, and
 * the fields get busy to disable themselves with. If it rejects, the reason shows under the fields and the
 * dialog stays open; closing after a success is the caller's, in onSubmit. */
export const FormModal: FC<{
    title: ReactNode
    submitLabel: string
    submitDisabled?: boolean
    errorTitle: string
    onSubmit: () => Promise<unknown>
    onCancel: () => void
    children: (busy: boolean) => ReactNode
}> = ({ title, submitLabel, submitDisabled, errorTitle, onSubmit, onCancel, children }) => {
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string>()

    const submit = async () => {
        setError(undefined)
        setBusy(true)
        try {
            await onSubmit()
        } catch (caught) {
            console.error(caught)
            setError(errorMessage(caught))
        }
        // onSubmit may have closed the dialog, and setting state on an unmounted component is a no-op
        setBusy(false)
    }

    return (
        <Modal onClose={busy ? undefined : onCancel}>
            <ModalTitle>{title}</ModalTitle>
            <ModalContent className={modalStyles.fields}>
                {children(busy)}
                {error && (
                    <NoticeBox error title={errorTitle}>
                        {error}
                    </NoticeBox>
                )}
            </ModalContent>
            <ModalActions>
                <ButtonStrip end>
                    <Button secondary onClick={onCancel} disabled={busy}>
                        Cancel
                    </Button>
                    <Button primary onClick={() => void submit()} disabled={submitDisabled} loading={busy}>
                        {submitLabel}
                    </Button>
                </ButtonStrip>
            </ModalActions>
        </Modal>
    )
}
