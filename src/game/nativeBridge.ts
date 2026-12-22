import { App as CapApp, type BackButtonListenerEvent } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar } from '@capacitor/status-bar';

export type HapticKind = 'orb' | 'combo' | 'lantern' | 'pearl' | 'hit' | 'fatal';

export interface NativeLifecycleHandlers {
  onPause: () => void;
  onResume: () => void;
  onBackButton: (canGoBack: boolean) => boolean; // return true if handled inside the game
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

/** Configure immersive fullscreen chrome on native Android. Safe no-op on web. */
export async function configureNativeDisplay(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.hide();
  } catch {
    // Ignore on unsupported OS versions
  }
}

/** Hide native splash screen once the live Dragon Drift canvas has painted. */
export async function hideNativeSplash(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await SplashScreen.hide({ fadeOutDuration: 280 });
  } catch {
    // Ignore if already hidden
  }
}

/** Native Android haptics with automatic browser vibration fallback. */
export function triggerNativeHaptic(kind: HapticKind, webPattern: number | number[]): void {
  if (isNativePlatform()) {
    switch (kind) {
      case 'orb':
        void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
        return;
      case 'lantern':
        void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
        return;
      case 'combo':
      case 'pearl':
        void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
        return;
      case 'hit':
        void Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
        return;
      case 'fatal':
        void Haptics.notification({ type: NotificationType.Error }).catch(() => {});
        return;
    }
  }

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(webPattern);
    }
  } catch {
    // Ignore on unsupported devices
  }
}

/** Minimize the Android app cleanly when pressing Back on the title screen. */
export function exitNativeApp(): void {
  if (!isNativeAndroid()) return;
  void CapApp.minimizeApp().catch(() => {
    void CapApp.exitApp().catch(() => {});
  });
}

/**
 * Subscribe to native Android app lifecycle (Home/background auto-pause)
 * and hardware Back button events. Returns an unsubscribe function.
 */
export function attachNativeLifecycle(handlers: NativeLifecycleHandlers): () => void {
  if (!isNativePlatform()) {
    return () => {};
  }

  const handles: PluginListenerHandle[] = [];
  let disposed = false;

  const register = async () => {
    try {
      const stateHandle = await CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          void configureNativeDisplay();
          handlers.onResume();
        } else {
          handlers.onPause();
        }
      });
      if (disposed) {
        await stateHandle.remove();
        return;
      }
      handles.push(stateHandle);

      const backHandle = await CapApp.addListener('backButton', (event: BackButtonListenerEvent) => {
        const handled = handlers.onBackButton(event.canGoBack);
        if (!handled) {
          exitNativeApp();
        }
      });
      if (disposed) {
        await backHandle.remove();
        return;
      }
      handles.push(backHandle);
    } catch {
      // Ignore listener errors outside native container
    }
  };

  void register();

  return () => {
    disposed = true;
    for (const handle of handles) {
      void handle.remove().catch(() => {});
    }
  };
}
