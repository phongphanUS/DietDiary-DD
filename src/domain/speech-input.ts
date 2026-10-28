export type SpeechError =
  | 'unsupported'
  | 'permission'
  | 'network'
  | 'no-speech'
  | 'no-match'
  | 'busy'
  | 'too-long'
  | 'failed'
  | 'bridge'
  | 'audio'
  | 'timeout'
  | 'language'
  | 'language-missing'
  | 'service-start'
  | 'service-client'
  | 'service-server'

export const speechErrors: Record<SpeechError, string> = {
  unsupported: 'Thiết bị hoặc trình duyệt chưa hỗ trợ nhận giọng nói. Bạn vẫn có thể nhập chữ.',
  permission:
    'Chưa có quyền micro. Cho phép trong cài đặt trình duyệt hoặc dịch vụ giọng nói rồi thử lại.',
  network: 'Không kết nối được dịch vụ nhận giọng nói. Nội dung đang nhập vẫn được giữ.',
  'no-speech': 'Chưa nhận được lời nói. Bấm micro để thử lại.',
  'no-match': 'Dịch vụ chưa nhận diện được câu vừa nói. Bạn có thể thử lại hoặc nhập chữ.',
  busy: 'Dịch vụ giọng nói đang bận. Thử lại sau.',
  'too-long': 'Câu nhận được vượt giới hạn 2.000 ký tự. Hãy chia thành câu ngắn hơn.',
  failed: 'Chưa nhận được giọng nói. Bạn có thể thử lại hoặc nhập chữ.',
  bridge: 'Chưa kết nối được phần nhận giọng nói của APK. Đóng/mở lại app hoặc cài bản APK mới.',
  audio:
    'Không truy cập được micro. Kiểm tra nút tắt micro của Android hoặc ứng dụng khác đang dùng micro.',
  timeout: 'Dịch vụ giọng nói không phản hồi kịp. Đã kết thúc lượt nghe; bạn có thể thử lại.',
  language:
    'Dịch vụ giọng nói trên máy chưa hỗ trợ tiếng Việt. Kiểm tra ngôn ngữ/dịch vụ trong cài đặt Android.',
  'language-missing':
    'Dữ liệu tiếng Việt của dịch vụ giọng nói chưa sẵn sàng. Tải dữ liệu tiếng Việt rồi thử lại.',
  'service-start':
    'Dịch vụ giọng nói dừng trước khi micro sẵn sàng. Chọn dịch vụ khác bên dưới nếu có rồi thử lại.',
  'service-client': 'Android đã ngắt lượt nhận giọng nói. Thử lại hoặc chọn dịch vụ khác bên dưới.',
  'service-server':
    'Máy chủ của dịch vụ giọng nói báo lỗi. Thử lại sau hoặc chọn dịch vụ khác bên dưới.',
}

export function appendSpeech(current: string, transcript: unknown): string {
  if (typeof transcript !== 'string' || !transcript.trim()) throw new Error('no-speech')
  const spoken = transcript.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
  if (!spoken) throw new Error('no-speech')
  const combined = current + (current && !/\s$/.test(current) ? ' ' : '') + spoken
  if (combined.length > 2000) throw new Error('too-long')
  return combined
}

export type SpeechEvents = {
  ready: () => void
  preview: (text: string) => void
  finish: (text: string) => void
  fail: (error: SpeechError) => void
  cancelled: () => void
  ending?: () => void
  diagnostic?: (value: string) => void
}
export type SpeechCapture = { stop: () => void; cancel: () => void }
export type StartSpeech = (events: SpeechEvents) => Promise<SpeechCapture> | SpeechCapture
export type SpeechPhase = 'idle' | 'starting' | 'listening' | 'stopping'

// A terminal event consumes the session: late results/errors cannot touch another input.
export function createSpeechSession(
  start: StartSpeech,
  callbacks: {
    phase: (phase: SpeechPhase) => void
    preview: (text: string) => void
    finish: (text: string) => void
    fail: (error: SpeechError) => void
    cancelled?: () => void
    diagnostic?: (value: string) => void
  },
) {
  let active: object | null = null
  let capture: SpeechCapture | null = null
  let stopping = false
  function end(token: object, apply?: () => void) {
    if (active !== token) return
    active = null
    capture = null
    stopping = false
    callbacks.preview('')
    callbacks.phase('idle')
    apply?.()
  }
  return {
    async start() {
      if (active) return
      const token = {}
      active = token
      stopping = false
      callbacks.phase('starting')
      try {
        const next = await start({
          ready: () => {
            if (active === token && !stopping) callbacks.phase('listening')
          },
          preview: (value) => {
            if (active === token) callbacks.preview(value.slice(0, 2000))
          },
          finish: (value) => end(token, () => callbacks.finish(value)),
          fail: (error) => end(token, () => callbacks.fail(error)),
          cancelled: () => end(token, () => callbacks.cancelled?.()),
          ending: () => {
            if (active !== token) return
            stopping = true
            callbacks.phase('stopping')
          },
          diagnostic: (value) => {
            if (active === token) callbacks.diagnostic?.(value)
          },
        })
        if (active !== token) next.cancel()
        else {
          capture = next
          if (stopping) next.stop()
        }
      } catch {
        end(token, () => callbacks.fail('failed'))
      }
    },
    stop() {
      if (!active || stopping) return
      stopping = true
      callbacks.phase('stopping')
      capture?.stop()
    },
    cancel() {
      if (!active) return
      const previous = capture
      end(active)
      previous?.cancel()
    },
  }
}
