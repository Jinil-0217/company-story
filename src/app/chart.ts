import { Component, computed, input, model, output } from '@angular/core';
import { formatMoney, fyLabel, shortFy, Story } from './clean-filings';
import { Measure } from './story';

const TOP = 24;
const HEIGHT = 120;

@Component({
  selector: 'app-chart',
  template: `
    <div class="card chart">
      <div class="tabs">
        @for (option of options; track option) {
          <button type="button" [attr.aria-pressed]="measure() === option" (click)="measure.set(option)">
            {{ option }}
          </button>
        }
      </div>
      <p class="muted">{{ measure() === 'Margin' ? 'Profit as % of revenue' : measure() + ', ₹ lakh' }}</p>

      <div class="scroll">
        <svg width="100%" [attr.height]="height" [style.min-width.px]="bars().length * 32">
          <line x1="0" x2="100%" [attr.y1]="zero()" [attr.y2]="zero()" class="axis" />
          @for (bar of bars(); track bar.year) {
            <g class="bar" role="button" tabindex="0"
               [attr.aria-label]="bar.description"
               [class.selected]="highlight().includes(bar.year)"
               [class.chosen]="year() === bar.year"
               (click)="pick.emit(bar.year)" (keydown.enter)="pick.emit(bar.year)">
              <rect class="hit" [attr.x]="bar.x + '%'" y="0" [attr.width]="slot() + '%'" [attr.height]="height" />
              @if (bar.value === null) {
                <text class="missing" [attr.x]="bar.middle + '%'" [attr.y]="zero() - 8">none</text>
              } @else {
                <rect [class.loss]="bar.value < 0" [class.assumed]="bar.assumed" class="value"
                      [attr.x]="bar.x + slot() * 0.2 + '%'" [attr.width]="slot() * 0.6 + '%'"
                      [attr.y]="bar.top" [attr.height]="bar.size" rx="3" />
                <text [attr.x]="bar.middle + '%'" [attr.y]="bar.value < 0 ? bar.top + bar.size + 13 : bar.top - 6">
                  {{ bar.text }}
                </text>
              }
              @if (year() === bar.year) {
                <rect class="pill" [attr.x]="bar.x + slot() * 0.08 + '%'" [attr.width]="slot() * 0.84 + '%'"
                      [attr.y]="height - 20" height="19" rx="6" />
              }
              <text class="year" [attr.x]="bar.middle + '%'" [attr.y]="height - 6">{{ bar.short }}</text>
            </g>
          }
        </svg>
      </div>
      <p class="muted note">Dashed bar: assumed. Labels are financial years.</p>
    </div>
  `,
})
export class Chart {
  story = input.required<Story>();
  highlight = input<number[]>([]);
  year = input<number>(0);
  pick = output<number>();

  options: Measure[] = ['Revenue', 'Profit', 'Margin'];
  measure = model<Measure>('Revenue');
  height = TOP + HEIGHT + 46;

  // One point for each year, including years with no accounts
  private points = computed(() =>
    this.story().years.map(({ year, accounts }) => {
      let value: number | null = null;
      if (accounts) {
        if (this.measure() === 'Revenue') value = accounts.revenue;
        else if (this.measure() === 'Profit') value = accounts.profit;
        else if (accounts.revenue > 0) value = (accounts.profit / accounts.revenue) * 100;
      }
      return { year, value, assumed: accounts?.assumed ?? false };
    }),
  );

  slot = computed(() => 100 / Math.max(this.points().length, 1));

  private range = computed(() => {
    const values = this.points().map((p) => p.value ?? 0);
    const max = Math.max(0, ...values);
    const min = Math.min(0, ...values);
    return { max, span: max - min || 1 };
  });

  // Distance from the top of the picture to the zero line
  zero = computed(() => TOP + (this.range().max / this.range().span) * HEIGHT);

  bars = computed(() =>
    this.points().map((point, index) => {
      const size = point.value === null ? 0 : Math.max((Math.abs(point.value) / this.range().span) * HEIGHT, 2);
      const text = point.value === null ? '' : this.shortNumber(point.value);
      const spoken = point.value === null
        ? 'no accounts'
        : this.measure() === 'Margin' ? text : formatMoney(point.value);
      return {
        ...point,
        x: index * this.slot(),
        middle: (index + 0.5) * this.slot(),
        top: (point.value ?? 0) < 0 ? this.zero() : this.zero() - size,
        size,
        text,
        short: shortFy(point.year),
        description: `${fyLabel(point.year)}: ${spoken}`,
      };
    }),
  );

  private shortNumber(value: number): string {
    if (this.measure() === 'Margin') return value.toFixed(0) + '%';
    if (Math.abs(value) < 1) return formatMoney(value);
    return Math.round(value).toLocaleString('en-IN');
  }
}
