export type SpeechAvailability = {
  available: boolean
  reason?: 'unavailable' | 'bridge' | 'insecure'
  provider?: string
  microphone?: 'granted' | 'denied' | 'prompt'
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
    return {
      available: result.available as boolean,
      reason: result.available ? undefined : 'unavailable',
      provider: typeof result.provider === 'string' ? result.provider.slice(0, 160) : undefined,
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
