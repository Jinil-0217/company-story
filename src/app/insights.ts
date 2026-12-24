import { Component, computed, input, model } from '@angular/core';
import { fyLabel, shortFy, Story } from './clean-filings';
import { filingRecord, keptPer100 } from './story';

// Two pictures: what was kept from each ₹100, and which filings are missing
@Component({
  selector: 'app-insights',
  template: `
    <div class="insights">
      @if (story().accounts.length) {
        @if (current(); as now) {
        <section class="card">
          <h2>Out of every ₹100 earned</h2>
          <div class="chips">
            @for (a of story().accounts; track a.year) {
              <button type="button" [attr.aria-pressed]="year() === a.year" (click)="year.set(a.year)">{{ short(a.year) }}</button>
            }
          </div>
          <div class="hundred" aria-hidden="true">
            @for (square of squares; track square) {
              <span [class.kept]="now.kept !== null && square < round(now.kept)" [class.over]="now.kept !== null && square < round(-now.kept)"></span>
            }
          </div>
          <p class="answerline">{{ now.text }}</p>
          <p class="muted">{{ now.note }}</p>
        </section>
        }
      }

      <section class="card">
        <h2>Filing record</h2>
        <div class="scroll">
          <div class="record" [style.grid-template-columns]="'64px repeat(' + record().length + ', minmax(18px, 1fr))'">
            <span></span>
            @for (r of record(); track r.year) { <span class="head">{{ short(r.year) }}</span> }
            <span>Accounts</span>
            @for (r of record(); track r.year) {
              <span class="cell" [class.filed]="r.accounts" role="img"
                    [attr.aria-label]="label(r.year) + ' accounts ' + (r.accounts ? 'in file' : 'not in file')">{{ r.accounts ? '✓' : '✕' }}</span>
            }
            <span>Returns</span>
            @for (r of record(); track r.year) {
              <span class="cell" [class.filed]="r.annualReturn" role="img"
                    [attr.aria-label]="label(r.year) + ' annual return ' + (r.annualReturn ? 'in file' : 'not in file')">{{ r.annualReturn ? '✓' : '✕' }}</span>
            }
          </div>
        </div>
        <p class="muted">✓ in this file. ✕ not in this file, which does not prove it was never filed.</p>
      </section>
    </div>
  `,
})
export class Insights {
  story = input.required<Story>();
  squares = Array.from({ length: 100 }, (_, i) => i);
  label = fyLabel;
  short = shortFy;
  round = Math.round;

  year = model.required<number>();
  record = computed(() => filingRecord(this.story()));

  current = computed(() => {
    const a = this.story().accounts.find((item) => item.year === this.year());
    const label = fyLabel(this.year());
    if (!a) return { kept: null, text: 'No accounts for this year.', note: label + '. Pick another year.' };
    const kept = keptPer100(a.revenue, a.profit);
    const text = kept === null
      ? 'No revenue, so this cannot be shown.'
      : kept >= 0 ? `₹${kept} was kept as profit.` : `It spent ₹${-kept} more than it earned.`;
    const note = label + (a.assumed ? '. Based on an assumed figure.' : '.');
    return { kept, text, note };
  });
}
