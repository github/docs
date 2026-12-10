import type { HTMLAttributes, ReactNode } from 'react'
import cx from 'clsx'

import styles from './Banner.module.scss'

export type BannerPropsT = Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'children'> & {
  variant?: 'default' | 'warning' | 'danger'
  className?: string
  children: ReactNode
}

// No live region role by default: most banners render with the page and never update in place.
// A banner that appears in place, like the search error, passes role="alert".
export function Banner({ variant = 'default', className, children, ...rest }: BannerPropsT) {
  return (
    <div {...rest} className={cx(styles.banner, styles[variant], className)}>
      {children}
    </div>
  )
}
