'use client'

import { useSyncExternalStore } from 'react'
import { getTheme, subscribeTheme, type Theme } from './theme'

const SERVER_THEME: Theme = 'dark'
const getServerTheme = (): Theme => SERVER_THEME

export function useTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, getTheme, getServerTheme)
}
