import { useRouter } from 'next/router'
import { useRef } from 'react'
import type { FocusEvent, KeyboardEvent } from 'react'
import { ActionMenu } from '@primer/react-brand'
import { InfoIcon, TriangleDownIcon } from '@primer/octicons-react'

import Cookies from '@/frame/components/lib/cookies'
import { onActionMenuItemKeyDownCapture } from '@/frame/components/lib/action-menu'
import { useMainContext } from '@/frame/components/context/MainContext'
import { ActionMenuTrigger } from '@/frame/components/page-header/ActionMenuTrigger'
import { DEFAULT_VERSION, useVersion } from '@/versions/components/useVersion'
import { useTranslation } from '@/languages/components/useTranslation'
import { API_VERSION_COOKIE_NAME } from '@/frame/lib/constants'
import { apiVersionPath } from '@/rest/lib/config'

import styles from './ApiVersionPicker.module.scss'

const API_VERSION_SUFFIX = ' (latest)'
const ABOUT_VERSIONS_VALUE = 'about-versions'
// Brand clones ActionMenu.Button with its own ref, so React refs cannot reach the trigger.
const TRIGGER_TESTID = 'api-version-picker-button'
const ROW_SELECTOR = '[role="menu"] > li'

// Space selects the focused row, and modifier shortcuts belong to the browser.
function isTypeaheadKey(event: KeyboardEvent) {
  return (
    event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey
  )
}

// Typeahead focuses the row whose label starts with the typed character, and
// aria-keyshortcuts announces that key when it is a letter or digit.
function keyShortcut(label: string) {
  const first = label.charAt(0).toLowerCase()
  return /^[a-z\d]$/.test(first) ? first : undefined
}

type ApiVersionLink = {
  text: string
  // Brand's ActionMenu identifies rows by string value: the API version date, or a sentinel.
  value: string
  selected: boolean
  href: string
  info: boolean
}

function rememberApiVersion(apiVersion: string) {
  try {
    // Remember the selected REST API version across REST docs pages.
    Cookies.set(API_VERSION_COOKIE_NAME, apiVersion)
  } catch (err) {
    // Some extensions make document.cookie throw, so ignore cookie-write failures.
    console.warn('Unable to set preferred api version cookie', err)
  }
}

type ApiVersionMenuItemProps = {
  link: ApiVersionLink
  // ActionMenu.Overlay injects handler and type into each direct child.
  handler?: (value: string) => void
  type?: 'none' | 'single' | 'link'
}

// The info row opts out of Brand selection semantics because axe rejects aria-checked
// on menuitem, and Brand derives both role and aria-checked from type. The Overlay
// overwrites type on its direct children, so this wrapper applies the override.
const ApiVersionMenuItem = ({ link, handler, type }: ApiVersionMenuItemProps) => (
  <ActionMenu.Item
    handler={handler}
    type={link.info ? 'none' : type}
    value={link.value}
    selected={link.selected}
    aria-keyshortcuts={keyShortcut(link.text)}
    onKeyDownCapture={onActionMenuItemKeyDownCapture}
    className={link.info ? styles.infoItem : undefined}
    // Only spread role for the info row; role undefined overrides Brand's computed role.
    {...(link.info ? { role: 'menuitem' } : {})}
  >
    {link.text}
    {link.info && <InfoIcon verticalAlign="middle" size={15} className="ml-1" />}
  </ActionMenu.Item>
)

export const ApiVersionPicker = () => {
  const router = useRouter()
  const { currentVersion } = useVersion()
  const { allVersions } = useMainContext()
  const { t } = useTranslation('rest')
  const focusLastRowOnOpen = useRef(false)
  const basePath = router.asPath.split('#')[0].split('?')[0]
  // Use a valid URL version or latest; RestRedirect applies the cookie preference to the URL.
  const isValidApiVersion =
    (router.query.apiVersion &&
      typeof router.query.apiVersion === 'string' &&
      allVersions[currentVersion].apiVersions.includes(router.query.apiVersion)) ||
    false

  const currentDate = (
    isValidApiVersion ? router.query.apiVersion : allVersions[currentVersion].latestApiVersion
  ) as string

  const currentDateDisplayText =
    currentDate === allVersions[currentVersion].latestApiVersion
      ? currentDate + API_VERSION_SUFFIX
      : currentDate

  const apiVersionLinks: ApiVersionLink[] = allVersions[currentVersion].apiVersions.map((date) => ({
    text: date === allVersions[currentVersion].latestApiVersion ? date + API_VERSION_SUFFIX : date,
    value: date,
    selected: router.query.apiVersion === date,
    href: `/${router.locale}${basePath}?apiVersion=${date}`,
    info: false,
  }))

  apiVersionLinks.push({
    text: t('rest.versioning.about_versions'),
    value: ABOUT_VERSIONS_VALUE,
    selected: false,
    href: `/${router.locale}${
      currentVersion === DEFAULT_VERSION ? '' : `/${currentVersion}`
    }${apiVersionPath}`,
    info: true,
  })

  const handleSelect = (value: string) => {
    const link = apiVersionLinks.find((item) => item.value === value)
    if (!link) return
    // Set the cookie before navigation so the next page can read the preference.
    if (!link.info) rememberApiVersion(link.value)
    // locale: false stops Next adding a second locale prefix, matching Link.
    router.push(link.href, undefined, { locale: false })
  }

  // Brand's ActionMenu only binds ArrowUp and ArrowDown inside the open menu, and its
  // focus-outside close ignores the trigger, so Shift+Tab leaves the menu open. Add the
  // missing menu button keys: arrows open from the trigger, Home and End jump to the
  // ends, Tab closes the menu before the browser moves focus on from the trigger, and
  // a printable character moves to the next row whose label starts with it.
  const handleKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    const trigger = event.currentTarget.querySelector<HTMLButtonElement>(
      `[data-testid="${TRIGGER_TESTID}"]`,
    )
    if (!trigger) return
    const isOpen = trigger.getAttribute('aria-expanded') === 'true'

    if (event.target === trigger) {
      if (isOpen || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
      event.preventDefault()
      // Brand focuses the first row on open; handleFocusCapture moves ArrowUp to the last.
      focusLastRowOnOpen.current = event.key === 'ArrowUp'
      trigger.click()
      return
    }

    if (!isOpen || !(event.target as Element).closest('[role="menu"]')) return
    const rows = event.currentTarget.querySelectorAll<HTMLLIElement>(ROW_SELECTOR)
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      rows[event.key === 'Home' ? 0 : rows.length - 1]?.focus()
    } else if (event.key === 'Tab') {
      // Brand has no controlled open prop, so click its focused trigger to close it.
      trigger.focus()
      trigger.click()
    } else if (isTypeaheadKey(event)) {
      const char = event.key.toLowerCase()
      const start = Array.from(rows).indexOf(event.target as HTMLLIElement)
      for (let offset = 1; offset <= rows.length; offset++) {
        const row = rows[(start + offset) % rows.length]
        if (row.textContent?.trim().toLowerCase().startsWith(char)) {
          event.preventDefault()
          row.focus()
          return
        }
      }
    }
  }

  const handleFocusCapture = (event: FocusEvent<HTMLDivElement>) => {
    if (!focusLastRowOnOpen.current || !(event.target as Element).matches(ROW_SELECTOR)) return
    focusLastRowOnOpen.current = false
    const rows = event.currentTarget.querySelectorAll<HTMLLIElement>(ROW_SELECTOR)
    rows[rows.length - 1]?.focus()
  }

  // Calendar-date versioned docs expose at least one API version.
  return allVersions[currentVersion].apiVersions.length > 0 ? (
    <div
      data-testid="api-version-picker"
      className={styles.picker}
      onKeyDownCapture={handleKeyDownCapture}
      onFocusCapture={handleFocusCapture}
    >
      <ActionMenu
        size="small"
        selectionVariant="single"
        menuAlignment="start"
        onSelect={handleSelect}
      >
        <ActionMenuTrigger
          data-testid={TRIGGER_TESTID}
          className={styles.trigger}
          aria-label="Select API Version"
          trailingVisual={<TriangleDownIcon size={16} />}
        >
          <span className={styles.label}>API Version: </span>
          <span className={styles.value} data-testid="version">
            {currentDateDisplayText}
          </span>
        </ActionMenuTrigger>
        <ActionMenu.Overlay aria-label="API Version">
          {apiVersionLinks.map((link) => (
            <ApiVersionMenuItem key={link.value} link={link} />
          ))}
        </ActionMenu.Overlay>
      </ActionMenu>
    </div>
  ) : null
}
