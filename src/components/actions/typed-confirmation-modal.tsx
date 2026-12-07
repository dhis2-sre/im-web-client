import { Button, ButtonStrip, InputField, Modal, ModalActions, ModalContent, ModalTitle } from '@dhis2/ui'
import { useState } from 'react'
import type { FC, ReactNode } from 'react'
import styles from './typed-confirmation-modal.module.css'

type TypedConfirmationModalProps = {
    title: string
    name: string
    confirmLabel: string
    children?: ReactNode
    onConfirm: () => void
    onCancel: () => void
}

/* The second tier of confirmation, for deletes that reach beyond the thing itself. The confirm
 * button stays disabled until the name is typed out, which a reflexive click cannot do. */
export const TypedConfirmationModal: FC<TypedConfirmationModalProps> = ({ title, name, confirmLabel, children, onConfirm, onCancel }) => {
    const [typed, setTyped] = useState('')
    const matches = typed.trim() === name

    return (
        <Modal small onClose={onCancel}>
            <ModalTitle>{title}</ModalTitle>
            <ModalContent>
                <div className={styles.body}>
                    {children && <p className={styles.message}>{children}</p>}
                    {/* The name is what ties the label to the input, so screen readers announce it. */}
                    <InputField
                        name="typed-confirmation"
                        label={`Type ${name} to confirm`}
                        value={typed}
                        onChange={({ value }) => setTyped(value ?? '')}
                        autoComplete="off"
                        dataTest="typed-confirmation-input"
                        initialFocus
                    />
                </div>
            </ModalContent>
            <ModalActions>
                <ButtonStrip end>
                    <Button secondary onClick={onCancel}>
                        Cancel
                    </Button>
                    <Button destructive disabled={!matches} onClick={onConfirm}>
                        {confirmLabel}
                    </Button>
                </ButtonStrip>
            </ModalActions>
        </Modal>
    )
}
