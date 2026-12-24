import { Component, computed, input, output } from '@angular/core';
import { Story } from './clean-filings';
import { healthCheck, Measure } from './story';

// Four plain answers. Tapping one shows why.
@Component({
  selector: 'app-health',
  template: `
    <section class="health" aria-label="Quick answers">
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
}
