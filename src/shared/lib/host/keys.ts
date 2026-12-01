'use client'

/**
 * Арбитраж глобальных клавиш (docs/PROJECTS.md §5, ADR 0011).
 * На страницу — один `keydown`-слушатель и один активный владелец: блок, с которым
 * взаимодействовали последним, иначе первый видимый. Конфликтующие проекты не
 * перехватывают чужие клавиши, потому что обработчик получает событие только один.
 */

export type KeyHandler = (event: KeyboardEvent) => void

export interface ClaimSnapshot {
  readonly id: number
  readonly visible: boolean
  readonly activatedAt: number
}

interface Claim {
  readonly id: number
  readonly element: HTMLElement
  readonly handler: KeyHandler
  activatedAt: number
}

const claims: Claim[] = []
let nextId = 0
let lastActivation = 0
let listening = false

const TEXT_ENTRY_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA'])
const INTERACTIVE_TAGS = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'SUMMARY', 'TEXTAREA'])
const INTERACTIVE_ROLES = new Set([
  'button',
  'checkbox',
  'combobox',
  'link',
  'radio',
  'slider',
  'spinbutton',
  'switch',
  'tab',
  'textbox',
])

/** Активен ровно один владелец: свежее взаимодействие важнее порядка регистрации. */
export function pickActiveClaim(snapshots: readonly ClaimSnapshot[]): number | null {
  let best: ClaimSnapshot | null = null
  for (const snapshot of snapshots) {
    if (!snapshot.visible) continue
    if (best === null || snapshot.activatedAt > best.activatedAt) best = snapshot
  }
  return best?.id ?? null
}

function isTextEntry(element: Element | null): boolean {
  if (!element) return false
  if (element instanceof HTMLElement && element.isContentEditable) return true
  return TEXT_ENTRY_TAGS.has(element.tagName)
}

function isInteractive(element: Element | null): boolean {
  if (!element) return false
  if (element instanceof HTMLElement && element.isContentEditable) return true
  if (INTERACTIVE_TAGS.has(element.tagName)) return true
  const role = element.getAttribute('role')
  return role !== null && INTERACTIVE_ROLES.has(role)
}

function isVisible(element: HTMLElement): boolean {
  if (!element.isConnected) return false
  const rect = element.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return false
  return (
    rect.bottom > 0 &&
    rect.top < window.innerHeight &&
    rect.right > 0 &&
    rect.left < window.innerWidth
  )
}

function activeClaim(): Claim | null {
  const id = pickActiveClaim(
    claims.map((claim) => ({
      id: claim.id,
      visible: isVisible(claim.element),
      activatedAt: claim.activatedAt,
    })),
  )
  if (id === null) return null
  return claims.find((claim) => claim.id === id) ?? null
}

function isActivationKey(event: KeyboardEvent): boolean {
  return event.key === 'Enter' || event.key === ' '
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.defaultPrevented) return
  const target = event.target instanceof Element ? event.target : null
  // Поля ввода и contenteditable забирают клавиши себе (REQUIREMENTS §5).
  if (isTextEntry(target)) return
  const claim = activeClaim()
  if (!claim) return
  // Кнопка или ссылка в фокусе вне блока: Enter/Space нажимают её, а не проект.
  const focused = document.activeElement
  if (
    isActivationKey(event) &&
    focused !== null &&
    !claim.element.contains(focused) &&
    isInteractive(focused)
  ) {
    return
  }
  claim.handler(event)
}

function activate(target: EventTarget | null): void {
  if (!(target instanceof Node)) return
  for (const claim of claims) {
    if (!claim.element.contains(target)) continue
    claim.activatedAt = ++lastActivation
    return
  }
}

function onPointerDown(event: PointerEvent): void {
  activate(event.target)
}

function onFocusIn(event: FocusEvent): void {
  activate(event.target)
}

function listen(on: boolean): void {
  if (on === listening) return
  listening = on
  if (on) {
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('focusin', onFocusIn)
    return
  }
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('pointerdown', onPointerDown, true)
  window.removeEventListener('focusin', onFocusIn)
}

/** Регистрирует владельца глобальных клавиш; вёрнутая функция снимает регистрацию. */
export function claimGlobalKeys(element: HTMLElement, handler: KeyHandler): () => void {
  const claim: Claim = { id: nextId++, element, handler, activatedAt: 0 }
  claims.push(claim)
  listen(true)
  return () => {
    const index = claims.indexOf(claim)
    if (index >= 0) claims.splice(index, 1)
    listen(claims.length > 0)
  }
}
