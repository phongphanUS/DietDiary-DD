import { Capacitor, registerPlugin } from '@capacitor/core'
import { isDesktopApp } from './desktop.ts'
export type UpdateInfo = {
  supported: boolean
  currentVersion?: string
  available?: boolean
  version?: string
  ready?: boolean
  status?: string
  message?: string
}
interface NativeUpdater {
  check(): Promise<UpdateInfo>
  download(): Promise<UpdateInfo>
  install(): Promise<UpdateInfo>
  confirm(): Promise<UpdateInfo>
  status(): Promise<UpdateInfo>
  openSettings(): Promise<void>
}
const native = registerPlugin<NativeUpdater>('DietDiaryUpdater')
export const updatesSupported = () => isDesktopApp() || Capacitor.getPlatform() === 'android'
let checking: Promise<UpdateInfo> | undefined
export function checkUpdate(): Promise<UpdateInfo> {
  if (checking) return checking
  checking = performCheck().finally(() => {
    checking = undefined
  })
  return checking
}
function performCheck(): Promise<UpdateInfo> {
  if (isDesktopApp())
    return (
      window.dietdiaryDesktop?.checkUpdate?.() ??
      Promise.resolve({ supported: false, message: 'Bản cài này chưa có updater.' })
    )
  return native.check()
}
export function downloadUpdate(): Promise<UpdateInfo> {
  if (isDesktopApp()) return window.dietdiaryDesktop!.downloadUpdate!()
  return native.download()
}
export function installUpdate(): Promise<UpdateInfo> {
  if (isDesktopApp()) return window.dietdiaryDesktop!.installUpdate!()
  return native.install()
}
export function updateStatus(): Promise<UpdateInfo> {
  if (isDesktopApp()) {
    return window.dietdiaryDesktop?.updateStatus?.() ?? Promise.resolve({ supported: false })
  }
  return native.status()
}
export const confirmUpdate = () => native.confirm()
export const openUpdateSettings = () => native.openSettings()
