import { DOCUMENT, inject, Injectable } from '@angular/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

@Injectable({
  providedIn: 'root',
})
export class NativeService {
  private readonly document = inject(DOCUMENT);
  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized || !Capacitor.isNativePlatform()) return;
    this.initialized = true;

    try {
      await StatusBar.setStyle({ style: Style.Light });
      await StatusBar.setBackgroundColor({ color: '#0a1626' });
    } catch {
      // En iOS el color de fondo no aplica; no es un error funcional.
    }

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
