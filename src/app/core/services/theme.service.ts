import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

const STORAGE_KEY = 'explorer-assistant-theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);

  readonly isNightMode = signal<boolean>(this.readInitialTheme());

  constructor() {
    effect(() => {
      const night = this.isNightMode();
      this.doc.body.classList.toggle('theme-night', night);
      try {
        localStorage.setItem(STORAGE_KEY, night ? 'night' : 'day');
      } catch {
        // Ignore storage errors in restricted environments
      }
    });
  }

  toggle(): void {
    this.isNightMode.update((v) => !v);
  }

  setNightMode(night: boolean): void {
    this.isNightMode.set(night);
  }

  private readInitialTheme(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'night';
    } catch {
      return false;
    }
  }
}
