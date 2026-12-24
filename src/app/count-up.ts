import { Component, effect, input, signal } from '@angular/core';
import { formatMoney } from './clean-filings';

const DURATION = 900; // milliseconds

// Shows an amount counting up from zero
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
      const start = performance.now();
      let frame = 0;
      const step = (now: number) => {
        const progress = Math.min(Math.max((now - start) / DURATION, 0), 1);
        this.shown.set(progress === 1 ? target : Math.round(target * progress * 10) / 10);
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }
}
