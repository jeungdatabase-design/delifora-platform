import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.delifora.app',
  appName: 'Delifora',
  webDir: 'www',
  server: {
    url: 'https://delifora-platform.vercel.app',
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
