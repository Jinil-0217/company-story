import { Component, effect, input, signal, untracked } from '@angular/core';
import { formatMoney } from './clean-filings';

const DURATION = 900; // milliseconds

// Shows an amount rolling from its old value to the new one
@Component({
  selector: 'app-count-up',
  template: `{{ money(shown()) }}`,
})
export class CountUp {
  value = input.required<number>();
  shown = signal(0);
  money = formatMoney;

  constructor() {
    effect((onCleanup) => {
      const target = this.value();
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.shown.set(target);
        return;
      }
      const from = untracked(() => this.shown());
      const start = performance.now();
      let frame = 0;
      const step = (now: number) => {
        const progress = Math.min(Math.max((now - start) / DURATION, 0), 1);
        this.shown.set(progress === 1 ? target : Math.round((from + (target - from) * progress) * 10) / 10);
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }
}
