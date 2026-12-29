import { getErrorMessage } from '@/lib/utils'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

function getToken(): string {
  return localStorage.getItem('token') ?? ''
}

/**
 * Stream a chat response from the backend Ollama endpoint.
 * Calls `onToken` for each streamed token, `onDone` when finished,
 * and `onError` if anything goes wrong.
 *
 * Returns an AbortController so the caller can cancel mid-stream.
 */
export function streamChat(
  messages: ChatMessage[],
  selectedText: string | null,
  callbacks: {
    onToken: (token: string) => void
    onDone: () => void
    onError: (error: string) => void
  }
): AbortController {
  const controller = new AbortController()

  ;(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ messages, selected_text: selectedText }),
        signal: controller.signal,
      })

      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        callbacks.onError(body?.message ?? `Server error: ${response.status}`)
        return
      }

      const reader = response.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        // Keep the last incomplete line in the buffer
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const jsonStr = line.slice(6).trim()
          if (!jsonStr) continue

          try {
            const data = JSON.parse(jsonStr)
            if (data.error) {
              callbacks.onError(data.error)
              return
            }
            if (data.done) {
              callbacks.onDone()
              return
            }
            if (data.token) {
              callbacks.onToken(data.token)
            }
          } catch {
            // ignore malformed lines
          }
        }
      }

      callbacks.onDone()
    } catch (err) {
      if (controller.signal.aborted) return // user cancelled — not an error
      callbacks.onError(getErrorMessage(err, 'Unknown error'))
    }
  })()

  return controller
}

/** Fetch available Ollama models from the backend. */
export async function fetchModels(): Promise<{ models: string[]; current: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/chat/models`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    })
    if (response.ok) return response.json()
  } catch {
    // fall through
  }
  return { models: [], current: 'llama3.2' }
}
