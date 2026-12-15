import type { InputHTMLAttributes, RefObject } from 'react'
import { SearchIcon, XCircleFillIcon } from '@primer/octicons-react'

import { IconButton } from '@/frame/components/ui/IconButton'

import styles from './SearchField.module.scss'

type SearchFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> & {
  inputRef: RefObject<HTMLInputElement | null>
  clearLabel: string
  onClear: () => void
}

// A bare text input with a search icon and a clear button, styled to the Figma's borderless field.
// Keep type="text": Chrome empties a type="search" input on Escape, which must close the dialog instead.
export function SearchField({ inputRef, clearLabel, onClear, ...inputProps }: SearchFieldProps) {
  return (
    // Clicks anywhere in the row, including the clear button, return focus to the input.
    // Keyboard users reach the input directly, so the row needs no key handler.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div className={styles.searchField} onClick={() => inputRef.current?.focus()}>
      <SearchIcon className={styles.icon} aria-hidden="true" />
      <input ref={inputRef} type="text" className={styles.input} {...inputProps} />
      <IconButton
        className={styles.clear}
        icon={XCircleFillIcon}
        aria-label={clearLabel}
        onClick={onClear}
        variant="invisible"
        size="small"
      />
    </div>
  )
}
