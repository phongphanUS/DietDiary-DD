export type SpeechService = { id: string; label: string }
export type SpeechAvailability = {
  available: boolean
  reason?: 'unavailable' | 'bridge' | 'insecure' | 'desktop'
  provider?: string
  microphone?: 'granted' | 'denied' | 'prompt'
  services?: SpeechService[]
  preferredServiceId?: string
  canDownloadLanguage?: boolean
}

export async function inspectSystemSpeech(
  check: () => Promise<unknown>,
): Promise<SpeechAvailability> {
  try {
    const value = await check()
    if (
      !value ||
      typeof value !== 'object' ||
      !('available' in value) ||
      typeof value.available !== 'boolean'
    )
      return { available: false, reason: 'bridge' }
    const result = value as Record<string, unknown>
    const services = Array.isArray(result.services)
      ? result.services
          .filter(
            (item): item is SpeechService =>
              !!item &&
              typeof item === 'object' &&
              typeof item.id === 'string' &&
              item.id.length > 0 &&
              item.id.length <= 512 &&
              typeof item.label === 'string' &&
              item.label.length > 0 &&
              item.label.length <= 200,
          )
          .slice(0, 32)
          .map(({ id, label }) => ({ id, label }))
      : undefined
    return {
      available: result.available as boolean,
      reason: result.available ? undefined : 'unavailable',
      provider: typeof result.provider === 'string' ? result.provider.slice(0, 160) : undefined,
      services,
      canDownloadLanguage: result.canDownloadLanguage === true,
      preferredServiceId:
        typeof result.preferredServiceId === 'string' &&
        (result.preferredServiceId === 'system' ||
          services?.some((item) => item.id === result.preferredServiceId))
          ? result.preferredServiceId
          : 'system',
      microphone:
        result.microphone === 'granted' ||
        result.microphone === 'denied' ||
        result.microphone === 'prompt'
          ? result.microphone
          : undefined,
    }
  } catch {
    return { available: false, reason: 'bridge' }
  }
}

export function speechAvailabilityMessage(value: SpeechAvailability, android: boolean): string {
  if (value.reason === 'desktop')
    return 'Nhận giọng nói chưa hỗ trợ trong bản Windows này. Bạn có thể nhập bằng bàn phím.'
  if (value.reason === 'bridge')
    return 'Chưa kết nối được micro với phần Android của APK. Đóng/mở lại app hoặc cài APK mới rồi kiểm tra lại.'
  if (value.reason === 'insecure')
    return 'Giọng nói trên web cần HTTPS hoặc localhost. Địa chỉ HTTP qua Wi-Fi chưa hỗ trợ; hãy dùng APK hoặc nhập chữ.'
  if (!value.available)
    return android
      ? 'Android chưa tìm thấy dịch vụ nhận giọng nói cho ứng dụng. Kiểm tra ứng dụng Google/dịch vụ nhập giọng nói có được cài và bật không.'
      : 'Trình duyệt chưa hỗ trợ nhận giọng nói. Bạn vẫn có thể nhập chữ.'
  if (value.microphone === 'denied')
    return 'DietDiary chưa được cấp quyền Micro. Bấm micro để xin quyền hoặc mở cài đặt để cho phép.'
  if (value.microphone === 'prompt')
    return 'Lần đầu sử dụng, DietDiary sẽ hỏi quyền Micro khi bạn bấm nút.'
  return ''
}
