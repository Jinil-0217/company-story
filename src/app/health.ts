import { Component, computed, input, output } from '@angular/core';
import { Story } from './clean-filings';
import { healthCheck, Measure } from './story';
import { CountUp } from './count-up';

// The first screen: company name and four plain answers
@Component({
  selector: 'app-health',
  imports: [CountUp],
  template: `
    <section class="hero">
      <h1>{{ story().company }}</h1>
      <p class="muted">The company's story, from its filings. Tap an answer to see why.</p>
      @if (latest(); as latest) {
        <div class="headline">
          <p><strong><app-count-up [value]="latest.revenue" /></strong> revenue</p>
          <p>
            <strong><app-count-up [value]="abs(latest.profit)" /></strong>
            {{ latest.profit < 0 ? 'loss' : 'profit' }}
          </p>
        </div>
      }
      <div class="answers">
        @for (item of answers(); track item.question) {
          <button type="button" class="answer" [attr.data-tone]="item.tone" (click)="ask.emit(item.opens)">
            <span class="question">{{ item.question }}</span>
            <strong>{{ item.answer }}</strong>
            <span class="detail">{{ item.detail }}</span>
          </button>
        }
      </div>
    </section>
  `,
})
export class Health {
  story = input.required<Story>();
  ask = output<Measure | 'checks'>();
  answers = computed(() => healthCheck(this.story()));
  latest = computed(() => this.story().accounts.at(-1));
  abs = Math.abs;
}
