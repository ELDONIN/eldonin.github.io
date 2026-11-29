'use client'

import { ErrorScreen } from '@/shared/ui/ErrorScreen/ErrorScreen'

export default function Error({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <ErrorScreen reset={reset} withFooter />
}
