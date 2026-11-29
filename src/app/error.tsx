'use client'

import { useEffect } from 'react'
import { ErrorScreen } from '@/shared/ui/ErrorScreen/ErrorScreen'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return <ErrorScreen reset={reset} detail={error.message} withFooter />
}
