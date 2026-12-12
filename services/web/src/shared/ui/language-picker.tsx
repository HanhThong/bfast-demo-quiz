import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { LANGUAGES, changeLanguage, currentLanguage } from '@/app/i18n/index.ts'
import type { SupportedLanguage } from '@/app/i18n/index.ts'
import { CheckIcon, ChevronDownIcon, GlobeIcon } from '@/shared/ui/icons.tsx'
import './language-picker.css'

/**
 * An ARIA menu, not a dialog: Escape gives focus back to the button, while Tab or a click outside only
 * closes it.
 */
export function LanguageButton() {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const active = currentLanguage(i18n.resolvedLanguage)
  const native = LANGUAGES.find((language) => language.tag === active)?.native ?? active

  useEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
    const onPointer = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [open])

  const closeMenu = () => {
    setOpen(false)
    button.current?.focus()
  }

  const pickLanguage = (tag: SupportedLanguage) => {
    void changeLanguage(tag)
    closeMenu()
  }

  const onMenuKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])
    const at = items.indexOf(document.activeElement as HTMLElement)
    const focusItem = (to: number) => {
      event.preventDefault()
      items[(to + items.length) % items.length]?.focus()
    }
    switch (event.key) {
      case 'ArrowDown':
        return focusItem(at + 1)
      case 'ArrowUp':
        return focusItem(at - 1)
      case 'Home':
        return focusItem(0)
      case 'End':
        return focusItem(items.length - 1)
      case 'Escape':
        event.preventDefault()
        return closeMenu()
      case 'Tab':
        return setOpen(false)
    }
  }

  const onButtonKey = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
    }
  }

  return (
    <div ref={wrap} className="language-menu-wrap">
      <button
        ref={button}
        className="language-button"
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={t('language.change', { name: native })}
        onClick={() => setOpen((was) => !was)}
        onKeyDown={onButtonKey}
      >
        <GlobeIcon />
        <span>{active.toUpperCase()}</span>
        <ChevronDownIcon />
      </button>
      {open && (
        <div ref={menu} id={menuId} className="language-menu" role="menu" aria-label={t('language.label')} onKeyDown={onMenuKey}>
          {LANGUAGES.map((language) => (
            <button
              key={language.tag}
              className="language-item"
              type="button"
              role="menuitemradio"
              aria-checked={language.tag === active}
              lang={language.tag}
              tabIndex={-1}
              onClick={() => pickLanguage(language.tag)}
            >
              <span className="language-code" aria-hidden="true">
                {language.tag.toUpperCase()}
              </span>
              <span className="language-native">{language.native}</span>
              <span className="language-check" aria-hidden="true">
                {language.tag === active && <CheckIcon />}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
