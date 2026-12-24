import { Component, signal } from '@angular/core';

// Switches between light and dark, and remembers the choice on this device
@Component({
  selector: 'app-theme-toggle',
  template: `
    <button type="button" class="button" (click)="toggle()">{{ dark() ? 'Light mode' : 'Dark mode' }}</button>
  `,
})
export class ThemeToggle {
  dark = signal(this.startsDark());

  constructor() {
    this.apply();
  }

  toggle() {
    this.dark.set(!this.dark());
    // a soft cross-fade where the browser supports it
    const page = document as Document & { startViewTransition?: (change: () => void) => unknown };
    if (page.startViewTransition) page.startViewTransition(() => this.apply());
    else this.apply();
  }

  private apply() {
    document.documentElement.dataset['theme'] = this.dark() ? 'dark' : 'light';
    try {
      localStorage.setItem('theme', this.dark() ? 'dark' : 'light');
    } catch {
      // storage can be blocked; the toggle still works
    }
  }

  private startsDark(): boolean {
    try {
      const saved = localStorage.getItem('theme');
      if (saved) return saved === 'dark';
    } catch {
      // fall through to the device setting
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
}
