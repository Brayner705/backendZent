import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

export const DEFAULT_BACKGROUND = '#0a1626';
export const DEFAULT_TEXT = '#86c7ed';

const readStored = (key: string, fallback: string): string => {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
};

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  readonly background = signal(readStored('backgroundColor', DEFAULT_BACKGROUND));
  readonly text = signal(readStored('primaryText', DEFAULT_TEXT));

  constructor() {
    this.applyToDocument(this.background(), this.text());
  }

  preview(background: string, text: string) {
    this.applyToDocument(background, text);
  }

  commit(background: string, text: string) {
    try {
      localStorage.setItem('backgroundColor', background);
      localStorage.setItem('primaryText', text);
    } catch {
      // Sin almacenamiento disponible: el tema se aplica igualmente en memoria.
    }

    this.background.set(background);
    this.text.set(text);
    this.applyToDocument(background, text);
  }

  restore() {
    this.applyToDocument(this.background(), this.text());
  }

  reset() {
    try {
      localStorage.removeItem('backgroundColor');
      localStorage.removeItem('primaryText');
    } catch {
      // ignorar
    }

    this.background.set(DEFAULT_BACKGROUND);
    this.text.set(DEFAULT_TEXT);
    this.applyToDocument(DEFAULT_BACKGROUND, DEFAULT_TEXT);
  }

  private applyToDocument(background: string, text: string) {
    const root = this.document.documentElement;

    root.style.setProperty('--backgroundMain', background);
    root.style.setProperty('--backgroundColor', background);
    root.style.setProperty('--primaryText', text);
    this.document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
  }
}
