import { useEffect, useRef, useState } from 'react'
import { Mic, Square, X } from 'lucide-react'
import { createSpeechSession, speechErrors, type SpeechPhase } from '../domain/speech-input.ts'
import {
  nativeVoice,
  speechAvailable,
  openSpeechSettings,
  startSpeech,
} from '../platform/speech.ts'
import {
  speechAvailabilityMessage,
  type SpeechAvailability,
} from '../domain/speech-availability.ts'

export default function VoiceInput({
  disabled,
  active,
  onTranscript,
  onActiveChange,
}: {
  disabled: boolean
  active: boolean
  onTranscript: (text: string) => void
  onActiveChange: (active: boolean) => void
}) {
  const [availability, setAvailability] = useState<SpeechAvailability | null>(null)
  const [phase, setPhase] = useState<SpeechPhase>('idle')
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [help, setHelp] = useState(false)
  const alive = useRef(true)
  const handlers = useRef({ onTranscript, onActiveChange })
  useEffect(() => {
    handlers.current = { onTranscript, onActiveChange }
  })
  const session = useRef<ReturnType<typeof createSpeechSession> | null>(null)
  useEffect(() => {
    let mounted = true
    alive.current = true
    session.current = createSpeechSession(startSpeech, {
      phase(value) {
        if (!mounted) return
        setPhase(value)
        if (value === 'listening' && nativeVoice)
          setAvailability((current) => (current ? { ...current, microphone: 'granted' } : current))
        handlers.current.onActiveChange(value !== 'idle')
      },
      preview(value) {
        if (mounted) setPreview(value)
      },
      finish(value) {
        if (!mounted) return
        try {
          handlers.current.onTranscript(value)
          setNotice(
            'Đã thêm lời nói vào ô mô tả. Kiểm tra rồi bấm Phân tích hoặc Cập nhật bản nháp.',
          )
        } catch (reason) {
          setError(
            reason instanceof Error && reason.message === 'too-long'
              ? speechErrors['too-long']
              : speechErrors['no-speech'],
          )
        }
      },
      fail(code) {
        if (mounted) {
          setError(speechErrors[code])
          if (code === 'permission' && nativeVoice)
            setAvailability((current) => (current ? { ...current, microphone: 'denied' } : current))
          setHelp(true)
        }
      },
      cancelled() {
        if (!mounted) return
        setNotice('Đã kết thúc hoặc hủy nhận giọng nói, chưa thêm chữ vào ô mô tả.')
        setHelp(nativeVoice)
      },
    })
    void speechAvailable().then((value) => {
      if (mounted) setAvailability(value)
    })
    const cancelHidden = () => {
      if (document.hidden && !nativeVoice) session.current?.cancel()
    }
    document.addEventListener('visibilitychange', cancelHidden)
    return () => {
      mounted = false
      alive.current = false
      session.current?.cancel()
      document.removeEventListener('visibilitychange', cancelHidden)
      handlers.current.onActiveChange(false)
    }
  }, [])
  useEffect(() => {
    if (!active || disabled) session.current?.cancel()
  }, [active, disabled])
  const listening = phase !== 'idle'
  const availabilityMessage = availability
    ? speechAvailabilityMessage(availability, nativeVoice)
    : ''
  async function checkAgain() {
    setAvailability(null)
    const value = await speechAvailable()
    if (!alive.current) return
    setAvailability(value)
    setError('')
    setNotice(value.available ? 'Đã kiểm tra dịch vụ. Bấm Nhập bằng giọng nói để thử.' : '')
  }
  return (
    <div className="voice-input">
      <div className="voice-actions">
        <button
          type="button"
          className="button secondary"
          disabled={disabled || !active || listening || availability === null}
          onClick={() => {
            setError('')
            setNotice('')
            if (!availability?.available) {
              setError(availabilityMessage)
              setHelp(true)
              return
            }
            setHelp(false)
            void session.current?.start()
          }}
        >
          <Mic size={18} aria-hidden="true" />{' '}
          {listening
            ? phase === 'starting'
              ? 'Đang chuẩn bị micro…'
              : 'Đang nghe…'
            : 'Nhập bằng giọng nói'}
        </button>
        {listening && (
          <>
            <button
              type="button"
              className="button secondary"
              disabled={phase !== 'listening'}
              onClick={() => session.current?.stop()}
            >
              <Square size={16} aria-hidden="true" />{' '}
              {phase === 'stopping' ? 'Đang kết thúc…' : 'Dừng'}
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                session.current?.cancel()
                setNotice('Đã hủy nhận giọng nói.')
              }}
            >
              <X size={18} aria-hidden="true" /> Hủy
            </button>
          </>
        )}
      </div>
      <p className="field-help">
        {availability === null
          ? 'Đang kiểm tra dịch vụ giọng nói…'
          : availabilityMessage
            ? availabilityMessage
            : 'Nhận tiếng Việt. Dịch vụ hệ thống/trình duyệt có thể gửi âm thanh lên máy chủ; DietDiary chỉ nhận chữ.'}
      </p>
      {availability?.provider && <p className="field-help">Dịch vụ: {availability.provider}</p>}
      {preview && <p className="voice-preview">{preview}</p>}
      <p className="field-help voice-status" role="status" aria-atomic="true">
        {listening
          ? phase === 'stopping'
            ? 'Đang chờ câu vừa nói…'
            : phase === 'starting'
              ? nativeVoice
                ? 'Đang chuẩn bị. Cho phép Micro nếu Android hỏi quyền.'
                : 'Đang chuẩn bị. Cho phép micro nếu trình duyệt hỏi quyền.'
              : 'Đang nghe. Nói món, lượng ăn hoặc lời sửa bản nháp.'
          : notice}
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {!listening &&
        (help || availability?.available === false || availability?.microphone === 'denied') && (
          <div className="voice-actions">
            {nativeVoice && (
              <button
                type="button"
                className="button secondary"
                disabled={disabled || !active}
                onClick={() => {
                  void openSpeechSettings().catch(() => {
                    if (alive.current)
                      setError(
                        'Chưa mở được cài đặt. Mở Cài đặt Android → Ứng dụng → DietDiary → Quyền → Micro.',
                      )
                  })
                }}
              >
                Cài đặt Micro / giọng nói
              </button>
            )}
            <button
              type="button"
              className="button secondary"
              disabled={disabled || !active || availability === null}
              onClick={() => void checkAgain()}
            >
              Kiểm tra lại
            </button>
          </div>
        )}
    </div>
  )
}
