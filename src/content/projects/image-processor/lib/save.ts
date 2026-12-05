export interface SaveHandle {
  write(blob: Blob): Promise<void>
}

export type SaveStart = SaveHandle | 'cancelled'

interface PickerOptions {
  readonly suggestedName: string
  readonly types: readonly {
    readonly description: string
    readonly accept: Readonly<Record<string, readonly string[]>>
  }[]
}

interface WritableFileStreamLike {
  write(data: Blob): Promise<void>
  close(): Promise<void>
}

interface FileHandleLike {
  createWritable(): Promise<WritableFileStreamLike>
}

type SaveFilePicker = (options: PickerOptions) => Promise<FileHandleLike>

/** Fallback: скрытая ссылка с download; без target и без rel, чтобы не открывать вкладку. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = filename
  link.href = url
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)
}

/**
 * Открывает нативный диалог сохранения сразу в обработчике клика, пока жива
 * user activation. Иначе асинхронный blob-download может открыться в новой вкладке.
 */
export async function beginSave(
  filename: string,
  description: string,
  mime: string,
  extension: string,
): Promise<SaveStart> {
  if (typeof window === 'undefined') {
    return {
      write: (blob) => {
        downloadBlob(blob, filename)
        return Promise.resolve()
      },
    }
  }

  const picker = (window as Window & { showSaveFilePicker?: SaveFilePicker }).showSaveFilePicker
  if (typeof picker === 'function') {
    try {
      const handle = await picker.call(window, {
        suggestedName: filename,
        types: [{ description, accept: { [mime]: [`.${extension}`] } }],
      })
      return {
        write: async (blob) => {
          const writable = await handle.createWritable()
          await writable.write(blob)
          await writable.close()
        },
      }
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return 'cancelled'
      // Без поддержки picker или при ошибке остаётся обычное скачивание.
    }
  }

  return {
    write: (blob) => {
      downloadBlob(blob, filename)
      return Promise.resolve()
    },
  }
}
