import { IconChevronRight16 } from '@dhis2/ui'
import { Fragment } from 'react'
import type { FC, ReactNode } from 'react'
import type { GroupedParameters } from '../../hooks/use-grouped-stack-parameters.ts'
import { useParameterCondition } from '../../hooks/use-parameter-condition.ts'
import { StackParameterGroup, StackParameter } from '../../types/index.ts'
import { ADVANCED_SECTIONS, OTHER_SETTINGS } from './advanced-sections.ts'
import { ParameterField } from './fields/parameter-field.tsx'
import formStyles from './form.module.css'
import styles from './parameter-card.module.css'
import { Dhis2StackName } from './parameters.ts'
import { SectionCard } from './section-card.tsx'

const name = (parameter: StackParameter) => parameter.parameterName ?? ''

const ConditionalSection: FC<{ stackId: Dhis2StackName; when?: StackParameterGroup['when']; children: ReactNode }> = ({ stackId, when, children }) =>
    useParameterCondition(stackId, when) ? <>{children}</> : null

export type ParameterCardProps = {
    stackId: Dhis2StackName
    title: string
    /* The card's sections. One section's advanced settings are sorted by the ADVANCED_SECTIONS map; several
     * sections' by section. */
    groups: GroupedParameters[]
    /* Sections that show inside the card while a choice made in it holds, such as the file store's. */
    insets?: GroupedParameters[]
    sensitiveParameters: Record<string, boolean>
    immutableReasons?: Record<string, string>
    formMode?: 'create' | 'update'
    /* Parameters rendered elsewhere, such as the switches the add-on tiles stand for. */
    hiddenParameters?: Set<string>
    actions?: ReactNode
}

export const ParameterCard: FC<ParameterCardProps> = ({
    stackId,
    title,
    groups,
    insets = [],
    sensitiveParameters,
    immutableReasons = {},
    formMode = 'create',
    hiddenParameters,
    actions,
}) => {
    /* The stack says which parameters belong in the card's body; everything else goes under its Advanced settings. */
    const isPrimary = (parameter: StackParameter) => parameter.level === 'primary'
    const shown = (parameters: StackParameter[]) => parameters.filter((parameter) => !hiddenParameters?.has(name(parameter)))

    const renderField = (parameter: StackParameter) => (
        <ParameterField
            key={name(parameter)}
            stackId={stackId}
            parameterName={name(parameter)}
            displayName={parameter.displayName ?? name(parameter)}
            valueType={parameter.type}
            allowedValues={parameter.allowedValues}
            sensitive={sensitiveParameters[name(parameter)]}
            required={parameter.required}
            formMode={formMode}
            immutableReason={formMode === 'update' ? immutableReasons[name(parameter)] : undefined}
        />
    )
    /* Inputs in the grid, then the checkboxes as a list of their own. */
    const fields = (parameters: StackParameter[]) => {
        const checks = parameters.filter((parameter) => parameter.type === 'boolean')
        const inputs = parameters.filter((parameter) => parameter.type !== 'boolean')
        return (
            <>
                {inputs.length > 0 && <div className={formStyles.grid}>{inputs.map(renderField)}</div>}
                {checks.length > 0 && <div className={styles.checks}>{checks.map(renderField)}</div>}
            </>
        )
    }
    const subsection = (heading: string | undefined, parameters: StackParameter[]) => (
        <div key={heading ?? ''} className={styles.subsection}>
            {heading && <h3 className={styles.subheading}>{heading}</h3>}
            {fields(parameters)}
        </div>
    )

    const several = groups.length > 1
    const primary = groups.map(({ group, parameters }) => ({ group, parameters: shown(parameters).filter(isPrimary) })).filter(({ parameters }) => parameters.length > 0)
    const secondary = groups.flatMap(({ parameters }) => shown(parameters).filter((parameter) => !isPrimary(parameter)))

    const advanced: Array<[string | undefined, StackParameter[]]> = (() => {
        if (several) {
            return groups
                .map(({ group, parameters }): [string, StackParameter[]] => [group.title, shown(parameters).filter((parameter) => !isPrimary(parameter))])
                .filter(([, parameters]) => parameters.length > 0)
        }
        const map = ADVANCED_SECTIONS[`${stackId}/${groups[0]?.group.name}`]
        if (!map) {
            return secondary.length > 0 ? [[undefined, secondary]] : []
        }
        const placed = new Set(map.flatMap(([, names]) => names))
        const sections = map.map(([heading, names]): [string, StackParameter[]] => [heading, secondary.filter((parameter) => names.includes(name(parameter)))])
        return [...sections, [OTHER_SETTINGS, secondary.filter((parameter) => !placed.has(name(parameter)))] as [string, StackParameter[]]].filter(
            ([, parameters]) => parameters.length > 0
        )
    })()

    const footer = secondary.length > 0 && (
        <details className={styles.advanced}>
            <summary>
                <span className={styles.advancedChevron}>
                    <IconChevronRight16 />
                </span>
                Advanced
            </summary>
            <div className={styles.advancedBody}>{advanced.map(([heading, parameters]) => subsection(heading, parameters))}</div>
        </details>
    )

    const renderInset = ({ group, parameters }: GroupedParameters) => (
        <ConditionalSection key={`inset-${group.name}`} stackId={stackId} when={group.when}>
            <div className={styles.inset}>
                <h3 className={styles.insetTitle}>{group.title}</h3>
                {fields(shown(parameters))}
            </div>
        </ConditionalSection>
    )
    /* An inset follows the section holding the choice it depends on, so the two read together. */
    const ownsChoice = (parameters: StackParameter[], inset: GroupedParameters) => parameters.some((parameter) => name(parameter) === inset.group.when?.parameter)
    const placed = new Set<GroupedParameters>()
    const withInsets = (key: string, content: ReactNode, parameters: StackParameter[]) => {
        const own = insets.filter((inset) => !placed.has(inset) && ownsChoice(parameters, inset))
        own.forEach((inset) => placed.add(inset))
        return (
            <Fragment key={key}>
                {content}
                {own.map(renderInset)}
            </Fragment>
        )
    }

    return (
        <SectionCard title={title} actions={actions} footer={footer}>
            {primary.map(({ group, parameters }) => withInsets(group.name, several ? subsection(group.title, parameters) : fields(parameters), parameters))}
            {insets.filter((inset) => !placed.has(inset)).map(renderInset)}
        </SectionCard>
    )
}
