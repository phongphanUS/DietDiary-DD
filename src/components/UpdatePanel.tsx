import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import {
  checkUpdate,
  downloadUpdate,
  installUpdate,
  updateStatus,
  updatesSupported,
  confirmUpdate,
  openUpdateSettings,
  type UpdateInfo,
} from '../platform/updates.ts'

export default function UpdatePanel({
  autoCheck = true,
  showHeading = true,
}: {
  autoCheck?: boolean
  showHeading?: boolean
}) {
  const [info, setInfo] = useState<UpdateInfo>()
  const [currentVersion, setCurrentVersion] = useState('')
  const [busy, setBusy] = useState(() => (autoCheck && updatesSupported() ? 'Đang kiểm tra…' : ''))
  const [error, setError] = useState('')
  const supported = updatesSupported()
  useEffect(() => {
    if (!supported) return
    let active = true
    void updateStatus()
      .then((value) => {
        if (active) setCurrentVersion(value.currentVersion ?? '')
      })
      .catch(() => {})
    if (autoCheck)
      void checkUpdate()
        .then((value) => {
          if (active) setInfo(value)
        })
        .catch(() => {
          if (active) setError('Chưa đọc được bản phát hành. Kiểm tra mạng rồi thử lại.')
        })
        .finally(() => {
          if (active) setBusy('')
        })
    return () => {
      active = false
    }
  }, [supported, autoCheck])
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android' || info?.status !== 'installing') return
    const timer = setInterval(() => {
      void updateStatus()
        .then(setInfo)
        .catch(() => setError('Chưa đọc được trạng thái cài đặt.'))
    }, 1500)
    return () => clearInterval(timer)
  }, [info?.status])
  async function act(label: string, action: () => Promise<UpdateInfo>) {
    if (busy) return
    setBusy(label)
    setError('')
    try {
      setInfo(await action())
    } catch {
      setError('Thao tác cập nhật chưa hoàn tất. Kiểm tra mạng rồi thử lại.')
    } finally {
      setBusy('')
    }
  }
  if (!supported) return null
  return (
    <section className="update-panel" aria-label="Cập nhật ứng dụng">
      {showHeading && <h3>Cập nhật ứng dụng</h3>}
      {(info?.currentVersion || currentVersion) && (
        <p>Phiên bản đang dùng {info?.currentVersion || currentVersion}</p>
      )}
      {info?.available && <p>Có phiên bản {info.version}.</p>}
      {info && !info.available && info.supported && (
        <p>Đang dùng phiên bản mới nhất đã phát hành.</p>
      )}
      {info?.message && <p role="status">{info.message}</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {busy && <p role="status">{busy}</p>}
      <div className="form-actions">
        <button
          type="button"
          className="button secondary"
          disabled={!!busy || info?.status === 'installing'}
          onClick={() => void act('Đang kiểm tra…', checkUpdate)}
        >
          Kiểm tra cập nhật
        </button>
        {info?.available && !info.ready && (
          <button
            type="button"
            className="button primary"
            disabled={!!busy}
            onClick={() => void act('Đang tải và kiểm tra bản cập nhật…', downloadUpdate)}
          >
            Tải bản cập nhật
          </button>
        )}
        {info?.ready && info.status !== 'installing' && info.status !== 'confirmation' && (
          <button
            type="button"
            className="button primary"
            disabled={!!busy}
            onClick={() => void act('Đang chuẩn bị cài…', installUpdate)}
          >
            Cài bản cập nhật
          </button>
        )}
        {info?.status === 'confirmation' && (
          <button
            type="button"
            className="button primary"
            disabled={!!busy}
            onClick={() => void act('Đang mở xác nhận…', confirmUpdate)}
          >
            Xác nhận cài đặt
          </button>
        )}
        {info?.status === 'permission' && (
          <button
            type="button"
            className="button secondary"
            disabled={!!busy}
            onClick={() =>
              void openUpdateSettings().catch(() => setError('Chưa mở được cài đặt Android.'))
            }
          >
            Cho phép cài cập nhật
          </button>
        )}
      </div>
      {info?.ready && (
        <p className="field-help">
          Lưu nội dung đang sửa trước khi cài. Ứng dụng có thể đóng trong lúc cập nhật.
        </p>
      )}
    </section>
  )
}
