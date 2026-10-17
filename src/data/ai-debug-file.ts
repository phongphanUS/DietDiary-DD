import type { AiDebugEntry } from '../domain/ai-debug.ts'
declare const __DEV_AI_LOG_TOKEN__: string

const token =
  import.meta.env.DEV && typeof __DEV_AI_LOG_TOKEN__ === 'string' ? __DEV_AI_LOG_TOKEN__ : ''
export const localAiDebugEnabled = Boolean(token)

export async function saveAiDebugFile(entry: AiDebugEntry): Promise<void> {
  if (!token) return
  const response = await fetch('/__dev/ai-debug', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-DietDiary-Debug': token },
    body: JSON.stringify(entry),
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw new Error('Không ghi được file log AI.')
}
