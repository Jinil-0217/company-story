import { Component, computed, DestroyRef, effect, ElementRef, inject, input, linkedSignal, model, output, signal } from '@angular/core';
import { formatDate, formatMoney, fyLabel, Story, Year } from './clean-filings';
import { Chapter, makeChapters, Measure } from './story';
import { Chart } from './chart';

const MAX_CHAPTERS = 8;

// Chapters you scroll through, with a chart that stays on screen
@Component({
  selector: 'app-story',
  imports: [Chart],
  host: { '(window:scroll)': 'onScroll()' },
  template: `
    <section class="story" id="story">
      @if (story().accounts.length) {
        <div class="stage">
          <app-chart [story]="story()" [highlight]="activeYears()" [(measure)]="measure" (pick)="goToYear($event)" />
        </div>
      }

      <div class="chapters">
        @if (hidden() > 0) {
          <button type="button" class="button" (click)="showAll.set(true)">Show {{ hidden() }} earlier chapters</button>
        }
        @for (chapter of visible(); track chapter.period + chapter.title; let i = $index) {
          <article class="chapter" [attr.data-mood]="chapter.mood" [class.active]="active() === i">
            <p class="period">{{ chapter.period }}</p>
            <h2>{{ chapter.title }}</h2>
            <p class="lead">{{ chapter.summary }}</p>

            @for (item of chapter.years; track item.year) {
              @if (item.accounts; as a) {
                <p class="money">
                  <span>{{ label(item.year) }}</span>
                  <span>Revenue <strong>{{ money(a.revenue) }}</strong></span>
                  <span [class.loss-text]="a.profit < 0">{{ a.profit < 0 ? 'Loss' : 'Profit' }} <strong>{{ money(abs(a.profit)) }}</strong></span>
                </p>
              }
            }

            <ul>
              @for (event of events(chapter); track $index) {
                <li>{{ event.text }} <span class="muted">{{ date(event.filed) }}</span></li>
              }
            </ul>

            @for (item of chapter.years; track item.year) {
              @for (issue of item.issues; track issue.key) {
                @if (issue.key !== 'no-returns') {
                  <button type="button" class="flag" (click)="showIssue.emit(issue.key)">⚠ {{ issue.title }}</button>
                }
              }
            }
          </article>
        }
      </div>
    </section>
  `,
})
export class StoryView {
  story = input.required<Story>();
  measure = model<Measure>('Revenue');
  showIssue = output<string>();

  private page = inject<ElementRef<HTMLElement>>(ElementRef);

  money = formatMoney;
  label = fyLabel;
  date = formatDate;
  abs = Math.abs;

  private reading = signal(false); // true once the chapters are on screen

  constructor() {
    // the page background follows the mood of the chapter being read
    effect(() => {
      const mood = this.reading() ? this.visible()[this.active()]?.mood : undefined;
      document.body.dataset['mood'] = mood ?? 'plain';
    });
    inject(DestroyRef).onDestroy(() => delete document.body.dataset['mood']);
  }

  private chapters = computed(() => makeChapters(this.story()));

  // Both reset when another file is opened
  showAll = linkedSignal(() => this.story() === null);
  active = linkedSignal<number>(() => (this.story() ? 0 : -1));

  visible = computed(() => (this.showAll() ? this.chapters() : this.chapters().slice(-MAX_CHAPTERS)));
  hidden = computed(() => this.chapters().length - this.visible().length);
  activeYears = computed(() => this.visible()[this.active()]?.years.map((y: Year) => y.year) ?? []);

  events(chapter: Chapter) {
    // annual returns are routine, so they are left out of the story
    return chapter.years.flatMap((y) => y.events).filter((e) => e.form !== 'Annual return');
  }

  // The active chapter is the last one whose top has passed 60% of the screen
  onScroll() {
    let current = 0;
    const first = this.articles()[0];
    this.reading.set(!!first && first.getBoundingClientRect().top < window.innerHeight * 0.6);
    this.articles().forEach((article, index) => {
      if (article.getBoundingClientRect().top < window.innerHeight * 0.6) current = index;
    });
    this.active.set(current);
  }

  goToYear(year: number) {
    const has = (chapter: Chapter) => chapter.years.some((y) => y.year === year);
    if (!this.visible().some(has)) this.showAll.set(true);
    setTimeout(() => {
      const index = this.visible().findIndex(has);
      this.articles()[index]?.scrollIntoView({ block: 'start' });
    });
  }

  private articles(): HTMLElement[] {
    return Array.from(this.page.nativeElement.querySelectorAll<HTMLElement>('.chapter'));
  }
}
