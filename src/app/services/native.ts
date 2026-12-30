import { DOCUMENT, inject, Injectable } from '@angular/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { ThemeService } from './theme';

@Injectable({
  providedIn: 'root',
})
export class NativeService {
  private readonly document = inject(DOCUMENT);
  private readonly theme = inject(ThemeService);
  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized || !Capacitor.isNativePlatform()) return;
    this.initialized = true;

    // La barra de estado sigue el tema elegido (claro u oscuro).
    this.theme.applyNativeChrome();

    await SplashScreen.hide().catch(() => {});

    await CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) {
        this.document.defaultView?.history.back();
      } else {
        void CapacitorApp.exitApp();
      }
    });
  }
}
