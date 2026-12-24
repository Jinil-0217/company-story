import { Component, input, signal } from '@angular/core';
import { formatMoney, fyLabel, Story } from './clean-filings';

@Component({
  selector: 'app-data-checks',
  template: `
    <section>
      <h2>What we fixed or could not verify</h2>
      @for (issue of story().issues; track issue.key) {
        <article class="card" [id]="'issue-' + issue.key">
          <h3>{{ issue.title }}</h3>
          <p>{{ issue.found }}</p>
          <p class="muted"><strong>What we did:</strong> {{ issue.action }}</p>
        </article>
      } @empty {
        <p class="card">Our checks found no problems. This does not mean the filings are audited.</p>
      }

      @if (story().accounts.length) {
        <button type="button" class="button" [attr.aria-expanded]="open()" (click)="open.set(!open())">
          {{ open() ? 'Hide' : 'Compare' }} filed and cleaned numbers
        </button>
      }
      @if (open()) {
        <div class="scroll card">
          <table>
            <thead><tr><th>Year</th><th>As filed (revenue / profit)</th><th>Shown here</th></tr></thead>
            <tbody>
              @for (a of story().accounts; track a.year) {
                <tr [class.changed]="a.assumed">
                  <td>{{ label(a.year) }}</td>
                  <td>{{ a.rawRevenue }} / {{ a.rawProfit }} {{ a.unit }}</td>
                  <td>{{ money(a.revenue) }} / {{ money(a.profit) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
})
export class DataChecks {
  story = input.required<Story>();
  open = signal(false);

  money = formatMoney;
  label = fyLabel;
}
