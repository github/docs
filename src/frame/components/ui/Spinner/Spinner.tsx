import cx from 'clsx'

import styles from '@/frame/components/ui/Spinner/Spinner.module.scss'

export type SpinnerProps = {
  size?: 'small' | 'medium' | 'large'
  className?: string
}

// Always hidden from assistive technology. A spinner can't announce itself reliably,
// because a live region must exist before its text changes, so callers announce
// loading in their own live region.
export const Spinner = ({ size = 'medium', className }: SpinnerProps) => (
  <svg
    className={cx(styles.spinner, className)}
    data-size={size}
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    focusable="false"
  >
    <circle
      cx="8"
      cy="8"
      r="7"
      stroke="currentColor"
      strokeOpacity="0.25"
      strokeWidth="2"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M15 8a7.002 7.002 0 00-7-7"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
)
