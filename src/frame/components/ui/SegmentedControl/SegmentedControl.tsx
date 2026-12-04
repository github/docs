import type { ButtonHTMLAttributes, ReactNode } from 'react'
import cx from 'clsx'

import styles from '@/frame/components/ui/SegmentedControl/SegmentedControl.module.scss'

export type SegmentedControlProps = {
  'aria-label': string
  className?: string
  children: ReactNode
}

export type SegmentedControlButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-current' | 'children' | 'type'
> & {
  selected?: boolean
  children: string
}

// The caller controls selection through each button's `selected` prop.
// The markup matches @primer/react's SegmentedControl (a labelled list of buttons
// with aria-current), so screen readers announce it the same way.
const SegmentedControlRoot = ({
  'aria-label': ariaLabel,
  className,
  children,
}: SegmentedControlProps) => (
  <ul aria-label={ariaLabel} className={cx(styles.segmentedControl, className)}>
    {children}
  </ul>
)

const SegmentedControlButton = ({
  selected = false,
  className,
  children,
  ...props
}: SegmentedControlButtonProps) => (
  <li className={styles.item} data-selected={selected ? '' : undefined}>
    <button
      type="button"
      className={cx(styles.button, className)}
      aria-current={selected}
      {...props}
    >
      <span className={styles.content}>
        <span className={styles.text} data-text={children}>
          {children}
        </span>
      </span>
    </button>
  </li>
)

export const SegmentedControl = Object.assign(SegmentedControlRoot, {
  Button: SegmentedControlButton,
})
