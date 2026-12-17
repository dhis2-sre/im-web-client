import { Input } from '@dhis2/ui'
import type { InputProps } from '@dhis2/ui'
import type { FC, ReactNode } from 'react'

/* An Input with an accessible name and no visible label. Input rather than InputField, which drops the
 * name. Its types lag the component, leaving ariaLabel out and taking prefixIcon for a DOM element, so
 * both go in through an untyped spread, here and nowhere else. */
export const LabelledInput: FC<Omit<InputProps, 'prefixIcon'> & { ariaLabel: string; prefixIcon?: ReactNode }> = ({ ariaLabel, prefixIcon, ...props }) => {
    const untyped: Record<string, unknown> = { ariaLabel, prefixIcon }
    return <Input {...props} {...untyped} />
}
