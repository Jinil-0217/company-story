import { Component, computed, input, output } from '@angular/core';
import { formatMoney, fyLabel, Story } from './clean-filings';

@Component({
  selector: 'app-summary',
  template: `
    <section class="summary">
      <h1>{{ story().company }}</h1>
      <p class="verdict">{{ verdict() }}</p>

      @if (latest(); as latest) {
        <dl class="numbers">
          <div><dt>Revenue</dt><dd>{{ money(latest.revenue) }}</dd></div>
          <div><dt>{{ latest.profit < 0 ? 'Loss' : 'Profit' }}</dt><dd>{{ money(latest.profit) }}</dd></div>
          <div><dt>Margin</dt><dd>{{ margin() }}</dd></div>
        </dl>
        <p class="muted">Latest accounts: {{ label(latest.year) }}</p>
      }

      @if (story().issues.length) {
        <button type="button" class="flag" (click)="showIssue.emit(story().issues[0].key)">
          ⚠ {{ story().issues.length }} things to check before relying on this
        </button>
      }
    </section>
  `,
})
export class Summary {
  story = input.required<Story>();
  showIssue = output<string>();

  money = formatMoney;
  label = fyLabel;

  latest = computed(() => this.story().accounts.at(-1));

  margin = computed(() => {
    const latest = this.latest();
    if (!latest || latest.revenue <= 0) return '—';
    return ((latest.profit / latest.revenue) * 100).toFixed(1) + '%';
  });

  verdict = computed(() => {
    const accounts = this.story().accounts;
    if (!accounts.length) return 'No accounts have been filed in this file, so we cannot show revenue or profit.';
    const first = accounts[0];
    const last = accounts[accounts.length - 1];
    const result = last.profit >= 0 ? 'made a profit' : 'made a loss';
    if (accounts.length === 1) {
      return `In ${fyLabel(last.year)} it earned ${formatMoney(last.revenue)} and ${result}.`;
    }
    const direction = last.revenue >= first.revenue ? 'grew' : 'fell';
    const losses = accounts.filter((a) => a.profit < 0).length;
    return `Revenue ${direction} from ${formatMoney(first.revenue)} in ${fyLabel(first.year)} to ` +
      `${formatMoney(last.revenue)} in ${fyLabel(last.year)}. It ${result} in the latest year, ` +
      `with ${losses} loss-making year${losses === 1 ? '' : 's'} on record.`;
  });
}
