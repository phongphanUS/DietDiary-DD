import { useEffect, useRef, useState } from 'react'
import { Mic, Square, X } from 'lucide-react'
import { createSpeechSession, speechErrors, type SpeechPhase } from '../domain/speech-input.ts'
import {
  nativeVoice,
  speechAvailable,
  openSpeechSettings,
  startSpeech,
  prepareSpeechLanguage,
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
  const [serviceId, setServiceId] = useState('system')
  const serviceRef = useRef('system')
  const [diagnostic, setDiagnostic] = useState('')
  const [needsLanguage, setNeedsLanguage] = useState(false)
  const [preparingLanguage, setPreparingLanguage] = useState(false)
  const languageSetup = useRef<ReturnType<typeof prepareSpeechLanguage> | null>(null)
  const alive = useRef(true)
  const handlers = useRef({ onTranscript, onActiveChange })
  useEffect(() => {
    handlers.current = { onTranscript, onActiveChange }
  })
  const session = useRef<ReturnType<typeof createSpeechSession> | null>(null)
  useEffect(() => {
    let mounted = true
    alive.current = true
    session.current = createSpeechSession((events) => startSpeech(events, serviceRef.current), {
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
          setNeedsLanguage(code === 'language-missing')
          if (code === 'permission' && nativeVoice)
            setAvailability((current) => (current ? { ...current, microphone: 'denied' } : current))
          setHelp(true)
        }
      },
      diagnostic(value) {
        if (mounted) setDiagnostic(value)
      },
      cancelled() {
        if (!mounted) return
        setNotice('Đã kết thúc hoặc hủy nhận giọng nói, chưa thêm chữ vào ô mô tả.')
        setHelp(nativeVoice)
      },
    })
    void speechAvailable().then((value) => {
      if (mounted) {
        setAvailability(value)
        const preferred = value.preferredServiceId ?? 'system'
        serviceRef.current = preferred
        setServiceId(preferred)
      }
    })
    const cancelHidden = () => {
      if (document.hidden && !nativeVoice) session.current?.cancel()
    }
    document.addEventListener('visibilitychange', cancelHidden)
    return () => {
      mounted = false
      alive.current = false
      session.current?.cancel()
      languageSetup.current?.detach()
      languageSetup.current = null
      document.removeEventListener('visibilitychange', cancelHidden)
      handlers.current.onActiveChange(false)
    }
  }, [])
  useEffect(() => {
    if (!active || disabled) {
      session.current?.cancel()
      languageSetup.current?.detach()
    }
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
    if (
      serviceRef.current !== 'system' &&
      !value.services?.some((item) => item.id === serviceRef.current)
    ) {
      serviceRef.current = value.preferredServiceId ?? 'system'
      setServiceId(serviceRef.current)
    }
    setError('')
    setDiagnostic('')
    setNotice(value.available ? 'Đã kiểm tra dịch vụ. Bấm Nhập bằng giọng nói để thử.' : '')
  }
  function downloadVietnamese() {
    if (disabled || !active || listening || preparingLanguage || languageSetup.current) return
    setPreparingLanguage(true)
    setNotice('Đang yêu cầu dịch vụ chuẩn bị tiếng Việt…')
    setError('')
    setDiagnostic('')
    languageSetup.current = prepareSpeechLanguage(serviceRef.current, {
      finish(status) {
        languageSetup.current = null
        if (!alive.current) return
        setPreparingLanguage(false)
        setNeedsLanguage(status !== 'ready')
        setNotice(
          status === 'ready'
            ? 'Tiếng Việt đã sẵn sàng. Bấm Nhập bằng giọng nói để thử.'
            : status === 'scheduled'
              ? 'Dịch vụ đã lên lịch tải tiếng Việt. Chờ tải xong rồi bấm micro để thử.'
              : 'Đã ngừng chờ thiết lập. Dịch vụ có thể tiếp tục tải dữ liệu trong nền.',
        )
      },
      fail(message, detail) {
        languageSetup.current = null
        if (!alive.current) return
        setPreparingLanguage(false)
        setNotice('')
        setError(message)
        setDiagnostic(detail)
      },
    })
  }
  return (
    <div className="voice-input">
      <div className="voice-actions">
        <button
          type="button"
          className="button secondary"
          disabled={disabled || !active || listening || preparingLanguage || availability === null}
          onClick={() => {
            setError('')
            setDiagnostic('')
            setPreview('')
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
      {nativeVoice && availability?.services && availability.services.length > 0 ? (
        <label className="field">
          <span>Dịch vụ nhận giọng nói</span>
          <select
            value={serviceId}
            disabled={disabled || !active || listening || preparingLanguage}
            onChange={(event) => {
              serviceRef.current = event.target.value
              setServiceId(event.target.value)
              setError('')
              setDiagnostic('')
              setPreview('')
              setNeedsLanguage(false)
              setNotice('Bấm Nhập bằng giọng nói để dùng dịch vụ đã chọn.')
            }}
          >
            <option value="system">Mặc định của Android</option>
            {availability.services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.label}
              </option>
            ))}
          </select>
        </label>
      ) : (
        availability?.provider && <p className="field-help">Dịch vụ: {availability.provider}</p>
      )}
      {preview && <p className="voice-preview">{preview}</p>}
      {nativeVoice && needsLanguage && availability?.canDownloadLanguage && (
        <>
          <p className="field-help">
            Dịch vụ sẽ tải dữ liệu tiếng Việt qua mạng khi bạn bấm nút. Dữ liệu do dịch vụ giọng nói
            quản lý.
          </p>
          <div className="voice-actions">
            <button
              type="button"
              className="button secondary"
              disabled={disabled || !active || listening || preparingLanguage}
              onClick={downloadVietnamese}
            >
              {preparingLanguage ? 'Đang chuẩn bị tiếng Việt…' : 'Tải dữ liệu tiếng Việt'}
            </button>
            {preparingLanguage && (
              <button
                type="button"
                className="button secondary"
                onClick={() => languageSetup.current?.detach()}
              >
                Ngừng chờ
              </button>
            )}
          </div>
        </>
      )}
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
      {error && diagnostic && <p className="field-help">Chi tiết lỗi: {diagnostic}</p>}
      {!listening &&
        (help || availability?.available === false || availability?.microphone === 'denied') && (
          <div className="voice-actions">
            {nativeVoice && (
              <button
                type="button"
                className="button secondary"
                disabled={disabled || !active || preparingLanguage}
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
              disabled={disabled || !active || preparingLanguage || availability === null}
              onClick={() => void checkAgain()}
            >
              Kiểm tra lại
            </button>
          </div>
        )}
    </div>
  )
}
