import { Capacitor, registerPlugin } from '@capacitor/core'
import type { SpeechEvents, SpeechCapture } from '../domain/speech-input.ts'
import { startWebSpeech, type RecognitionConstructor } from './web-speech.ts'
import { startNativeSpeech, type NativeSpeechApi } from './system-speech.ts'
import { newId } from '../domain/id.ts'
import { speechErrors } from '../domain/speech-input.ts'
import { inspectSystemSpeech, type SpeechAvailability } from '../domain/speech-availability.ts'
import { startLanguageSetup, type NativeLanguageApi } from './speech-language.ts'
import { isDesktopApp } from './desktop.ts'

interface NativeSpeech extends NativeSpeechApi, NativeLanguageApi {
  available(): Promise<unknown>
  openSettings(): Promise<void>
}
export function prepareSpeechLanguage(
  serviceId: string,
  events: Parameters<typeof startLanguageSetup>[3],
) {
  return startLanguageSetup(nativeSpeech, newId(), serviceId, events)
}
const nativeSpeech = registerPlugin<NativeSpeech>('DietDiarySpeech')
export const nativeVoice = Capacitor.getPlatform() === 'android'
function webRecognition(): RecognitionConstructor | undefined {
  if (typeof window === 'undefined' || !window.isSecureContext) return undefined
  const speechWindow = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
}
export async function speechAvailable(): Promise<SpeechAvailability> {
  if (isDesktopApp()) return { available: false, reason: 'desktop' }
  if (nativeVoice) return inspectSystemSpeech(() => nativeSpeech.available())
  if (!nativeVoice && typeof window !== 'undefined' && !window.isSecureContext)
    return { available: false, reason: 'insecure' }
  return webRecognition() ? { available: true } : { available: false, reason: 'unavailable' }
}
export async function openSpeechSettings(): Promise<void> {
  if (!nativeVoice) throw new Error(speechErrors.unsupported)
  await nativeSpeech.openSettings()
}
export function startSpeech(events: SpeechEvents, serviceId?: string): SpeechCapture {
  if (isDesktopApp()) {
    events.fail('unsupported')
    return { stop() {}, cancel() {} }
  }
  if (!nativeVoice) {
    const Recognition = webRecognition()
    if (Recognition) return startWebSpeech(Recognition, events)
    events.fail('unsupported')
    return { stop() {}, cancel() {} }
  }
  return startNativeSpeech(nativeSpeech, newId(), events, serviceId)
}
