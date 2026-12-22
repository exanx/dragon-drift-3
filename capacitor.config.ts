import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dragondrift.game',
  appName: 'Dragon Drift',
  webDir: 'dist',
  backgroundColor: '#161433',
  android: {
    allowMixedContent: false,
    backgroundColor: '#161433',
    buildOptions: {
      releaseType: 'AAB',
    },
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: false,
      backgroundColor: '#161433',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#161433',
      overlaysWebView: true,
    },
  },
};

export default config;
