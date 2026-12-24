import { Component, computed, input, output, signal } from '@angular/core';
import { formatDate, formatMoney, fyLabel, Year } from './clean-filings';

const RECENT = 10;

@Component({
  selector: 'app-timeline',
  template: `
    <section>
      <h2>Year by year</h2>
      @if (hidden() > 0) {
        <button type="button" class="button" (click)="showAll.set(true)">Show {{ hidden() }} earlier years</button>
      }
      <ol class="timeline">
        @for (item of visible(); track item.year) {
          <li class="card" [id]="'year-' + item.year" [class.selected]="selected() === item.year">
            <h3>{{ label(item.year) }}</h3>

            @if (item.accounts; as a) {
              <p class="money">
                Revenue <strong>{{ money(a.revenue) }}</strong> ·
                {{ a.profit < 0 ? 'Loss' : 'Profit' }}
                <strong [class.loss-text]="a.profit < 0">{{ money(a.profit) }}</strong>
              </p>
              @if (a.assumed) {
                <p class="muted">As filed: revenue {{ a.rawRevenue }}, profit {{ a.rawProfit }} ({{ a.unit }}).</p>
              }
            } @else {
              <p class="muted">No accounts for this year in the file.</p>
            }

            @for (event of item.events; track $index) {
              <p class="event">{{ event.text }} <span class="muted">Filed {{ date(event.filed) }}</span></p>
            }

            @for (issue of item.issues; track issue.key) {
              <button type="button" class="flag" (click)="showIssue.emit(issue.key)">⚠ {{ issue.title }}</button>
            }
          </li>
        }
      </ol>
    </section>
  `,
})
export class Timeline {
  years = input.required<Year[]>();
  selected = input<number | null>(null);
  showIssue = output<string>();
  showAll = signal(false);

  money = formatMoney;
  label = fyLabel;
  date = formatDate;

  // Long histories start with the latest years only
  visible = computed(() => {
    const years = this.years();
    const selected = this.selected();
    const older = selected !== null && years.slice(0, -RECENT).some((y) => y.year === selected);
    return this.showAll() || older ? years : years.slice(-RECENT);
  });

  hidden = computed(() => this.years().length - this.visible().length);
}
