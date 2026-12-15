import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import {
  CheckIcon,
  CopyIcon,
  CopilotIcon,
  FileIcon,
  LinkExternalIcon,
  TriangleDownIcon,
} from '@primer/octicons-react'
import { Button } from '@primer/react-brand'
import { announce } from '@primer/live-region-element'
import { MARKDOWN_SOURCE_MENU_EVENT_GROUP } from '@/events/components/event-groups'
import { sendEvent } from '@/events/components/events'
import { EventType } from '@/events/types'
import { useTranslation } from '@/languages/components/useTranslation'
import cx from 'clsx'
import styles from './ViewMarkdownButton.module.scss'

async function fetchMarkdown(markdownUrl: string) {
  const res = await fetch(markdownUrl)
  if (!res.ok) {
    throw new Error(`Failed to fetch: ${res.status}`)
  }
  return res.text()
}

async function fetchMarkdownBlob(markdownUrl: string) {
  return new Blob([await fetchMarkdown(markdownUrl)], { type: 'text/plain' })
}

interface CopyMarkdownMenuProps {
  currentPath: string
}

interface MenuItemContentProps {
  id: string
  icon: ReactNode
  label: string
  description: string
  newTabLabel?: string
}

const MenuItemContent = ({ id, icon, label, description, newTabLabel }: MenuItemContentProps) => (
  <>
    <span className={styles.menuItemVisual}>{icon}</span>
    <span className={styles.menuItemText}>
      <span id={`${id}-label`} className={styles.menuItemLabel}>
        {label}
        {newTabLabel && <span className="visually-hidden">{` ${newTabLabel}`}</span>}
      </span>
      <span id={`${id}-description`} className={styles.menuItemDescription}>
        {description}
      </span>
    </span>
    {newTabLabel && (
      <span className={styles.menuItemVisual}>
        <LinkExternalIcon size={16} aria-hidden="true" />
      </span>
    )}
  </>
)

// Only the trigger and menu count as inside, so the primary Copy button also closes the menu.
function isInside(node: Node | null, ...elements: (HTMLElement | null)[]) {
  return !!node && elements.some((element) => element?.contains(node))
}

function menuItems(menu: HTMLElement | null) {
  return Array.from(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
}

// Typeahead focuses the item whose label starts with the typed letter or digit,
// and aria-keyshortcuts announces that key.
function keyShortcut(label: string) {
  const first = label.charAt(0).toLowerCase()
  return /^[a-z\d]$/.test(first) ? first : undefined
}

// Links activate on Enter natively. Menu items also activate on Space.
function clickOnSpace(event: KeyboardEvent<HTMLAnchorElement>) {
  if (event.key !== ' ') return
  event.preventDefault()
  event.currentTarget.click()
}

// CopyMarkdownMenu renders separate label and chevron buttons instead of a Primer ButtonGroup.
// ButtonGroup forces border-radius: 0 and margin-inline-end: -1px, which fight
// the fused pill styling.
// The separate elements also keep copy and menu behavior distinct.
export const CopyMarkdownMenu = ({ currentPath }: CopyMarkdownMenuProps) => {
  const { t } = useTranslation('pages')

  const [copied, setCopied] = useState(false)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const copyAttemptRef = useRef(0)

  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const focusIndexOnOpenRef = useRef(0)
  const menuId = useId()
  const triggerId = useId()

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  const encodedPath = encodeURIComponent(currentPath).replace(/%2F/g, '/').replace(/%40/g, '@')
  const markdownUrl = `/api/article/body?pathname=${encodedPath}`

  const docsUrl = `https://docs.github.com${encodedPath}`
  const copilotPrompt = `I need help with this GitHub Docs page: ${docsUrl}.md`
  const copilotUrl = `https://github.com/copilot?prompt=${encodeURIComponent(copilotPrompt)}`

  const handleViewClick = useCallback(() => {
    sendEvent({
      type: EventType.link,
      link_url: `${window.location.origin}${markdownUrl}`,
      link_samesite: false,
      link_container: 'markdown-source-menu',
      eventGroupKey: MARKDOWN_SOURCE_MENU_EVENT_GROUP,
    })
  }, [markdownUrl])

  const handleCopilotClick = useCallback(() => {
    sendEvent({
      type: EventType.link,
      link_url: copilotUrl,
      link_samesite: false,
      link_container: 'markdown-source-menu',
      eventGroupKey: MARKDOWN_SOURCE_MENU_EVENT_GROUP,
    })
  }, [copilotUrl])

  const handleCopyClick = useCallback(async () => {
    sendEvent({
      type: EventType.clipboard,
      clipboard_operation: 'copy',
      clipboard_target: markdownUrl,
      eventGroupKey: MARKDOWN_SOURCE_MENU_EVENT_GROUP,
    })
    const attempt = ++copyAttemptRef.current
    try {
      if (typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard.write === 'function') {
        // Safari rejects clipboard writes that start after an await in a click handler, so start the write before the fetch resolves.
        const blob = fetchMarkdownBlob(markdownUrl)
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })])
      } else {
        await navigator.clipboard.writeText(await fetchMarkdown(markdownUrl))
      }
      announce(t('copied'))
      setCopied(true)
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      timeoutRef.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      // Safari rejects a pending clipboard write when a newer click starts another, so a superseded attempt skips the fallback.
      if (attempt !== copyAttemptRef.current) return
      // If fetch or clipboard fails, open the markdown source in a new tab.
      window.open(markdownUrl, '_blank')
    }
  }, [markdownUrl, t])

  const closeMenu = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    menuItems(menuRef.current).at(focusIndexOnOpenRef.current)?.focus()
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!isInside(event.target as Node, triggerRef.current, menuRef.current)) setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    focusIndexOnOpenRef.current = event.key === 'ArrowDown' ? 0 : -1
    if (open) menuItems(menuRef.current).at(focusIndexOnOpenRef.current)?.focus()
    else setOpen(true)
  }

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Tab') {
      // Start from the trigger, so Tab and Shift+Tab continue from the control, not the hidden menu.
      triggerRef.current?.focus()
      setOpen(false)
      return
    }
    const items = menuItems(menuRef.current)
    const current = items.indexOf(event.target as HTMLElement)
    if (/^[a-z\d]$/i.test(event.key) && !event.ctrlKey && !event.altKey && !event.metaKey) {
      // Search from the next item, so repeating a letter cycles through items that share it.
      const match = [...items.slice(current + 1), ...items.slice(0, current + 1)].find(
        (item) => item.getAttribute('aria-keyshortcuts') === event.key.toLowerCase(),
      )
      match?.focus()
      return
    }
    const nextIndex: Record<string, number> = {
      ArrowDown: (current + 1) % items.length,
      ArrowUp: current <= 0 ? items.length - 1 : current - 1,
      Home: 0,
      End: items.length - 1,
    }
    if (!(event.key in nextIndex)) return
    event.preventDefault()
    items[nextIndex[event.key]]?.focus()
  }

  return (
    <div
      className={styles.controls}
      onBlur={(event) => {
        // Safari button clicks and window switches blur with a null relatedTarget; keep it open.
        const next = event.relatedTarget as Node | null
        if (open && next && !isInside(next, triggerRef.current, menuRef.current)) setOpen(false)
      }}
    >
      <Button
        // Brand Button has no default type; type="button" prevents submission if reused in a form.
        type="button"
        variant="secondary"
        className={cx('text-decoration-none', styles.button, styles.copyButton)}
        // The design hides the icon until the temporary success state.
        leadingVisual={copied ? <CheckIcon aria-hidden="true" /> : undefined}
        onClick={handleCopyClick}
      >
        {t('copy_as_markdown')}
      </Button>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-label={t('more_markdown_options')}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        className={cx(styles.button, styles.dropdownButton)}
        onClick={() => {
          focusIndexOnOpenRef.current = 0
          setOpen((value) => !value)
        }}
        onKeyDown={onTriggerKeyDown}
      >
        <TriangleDownIcon size={16} />
      </button>
      {/* Hide rather than unmount, so a link still navigates after its click closes the menu. */}
      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        tabIndex={-1}
        aria-labelledby={triggerId}
        className={styles.menu}
        hidden={!open}
        onKeyDown={onMenuKeyDown}
      >
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={styles.menuItem}
          aria-labelledby={`${menuId}-copy-label`}
          aria-describedby={`${menuId}-copy-description`}
          aria-keyshortcuts={keyShortcut(t('copy_as_markdown'))}
          onClick={() => {
            handleCopyClick()
            closeMenu()
          }}
        >
          <MenuItemContent
            id={`${menuId}-copy`}
            icon={<CopyIcon size={16} />}
            label={t('copy_as_markdown')}
            description={t('copy_as_markdown_desc')}
          />
        </button>
        <a
          role="menuitem"
          tabIndex={-1}
          className={styles.menuItem}
          href={markdownUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-labelledby={`${menuId}-view-label`}
          aria-describedby={`${menuId}-view-description`}
          aria-keyshortcuts={keyShortcut(t('view_as_markdown'))}
          onClick={() => {
            handleViewClick()
            closeMenu()
          }}
          onKeyDown={clickOnSpace}
        >
          <MenuItemContent
            id={`${menuId}-view`}
            icon={<FileIcon size={16} />}
            label={t('view_as_markdown')}
            description={t('view_as_markdown_desc')}
            newTabLabel={t('opens_in_new_tab')}
          />
        </a>
        <a
          role="menuitem"
          tabIndex={-1}
          className={styles.menuItem}
          href={copilotUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-labelledby={`${menuId}-copilot-label`}
          aria-describedby={`${menuId}-copilot-description`}
          aria-keyshortcuts={keyShortcut(t('ask_copilot'))}
          onClick={() => {
            handleCopilotClick()
            closeMenu()
          }}
          onKeyDown={clickOnSpace}
        >
          <MenuItemContent
            id={`${menuId}-copilot`}
            icon={<CopilotIcon size={16} />}
            label={t('ask_copilot')}
            description={t('ask_copilot_desc')}
            newTabLabel={t('opens_in_new_tab')}
          />
        </a>
      </div>
    </div>
  )
}

// CopyMarkdownBelowIntro keeps the control below the article lede at every width,
// so it does not depend on drawer visibility or sidebar collapse state.
export const CopyMarkdownBelowIntro = ({ currentPath }: CopyMarkdownMenuProps) => {
  return (
    <div className={styles.belowIntroPlacement}>
      <CopyMarkdownMenu currentPath={currentPath} />
    </div>
  )
}
