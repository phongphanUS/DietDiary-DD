import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.dietdiary.app',
  appName: 'DietDiary',
  webDir: 'dist',
  backgroundColor: '#000000',
  server: { androidScheme: 'https' },
  plugins: {
    SystemBars: { style: 'DARK', insetsHandling: 'native', initialViewportFitValueHint: 'cover' },
  },
}
export default config
