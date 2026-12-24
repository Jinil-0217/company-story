import { Component, computed, input, linkedSignal } from '@angular/core';
import { Story } from './clean-filings';
import { questionsToAsk, summaryText } from './story';

// What the reader can do next
@Component({
  selector: 'app-actions',
  template: `
    <section class="card next">
      <h2>What to ask next</h2>
      @for (question of questions(); track question) {
        <label class="task"><input type="checkbox" /> <span>{{ question }}</span></label>
      } @empty {
        <p>Our checks raised no follow-up questions.</p>
      }

      <button type="button" class="button primary" (click)="copy()">Copy summary</button>
      <p role="status">
        @if (status() === 'copied') { Copied. Paste it into an email or WhatsApp. }
        @if (status() === 'failed') { Copying is blocked here. Select the text below. }
      </p>
      @if (status() === 'failed') {
        <textarea readonly rows="8" [value]="text()"></textarea>
      }
    </section>
  `,
})
export class Actions {
  story = input.required<Story>();
  questions = computed(() => questionsToAsk(this.story()));
  text = computed(() => summaryText(this.story()));

  // goes back to 'idle' when another file is opened
  status = linkedSignal<'idle' | 'copied' | 'failed'>(() => (this.story() ? 'idle' : 'failed'));

  async copy() {
    try {
      await navigator.clipboard.writeText(this.text());
      this.status.set('copied');
    } catch {
      this.status.set('failed');
    }
  }
}
