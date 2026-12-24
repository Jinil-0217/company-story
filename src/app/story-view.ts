import { Component, computed, ElementRef, inject, input, linkedSignal, model, output } from '@angular/core';
import { formatDate, Story, Year } from './clean-filings';
import { Chapter, makeChapters, Measure } from './story';
import { Chart } from './chart';

const MAX_CHAPTERS = 8;

// Chapters you scroll through, with a chart that stays on screen
@Component({
  selector: 'app-story',
  imports: [Chart],
  host: {
    '(window:scroll)': 'onScroll()',
    // the reader taking over the scrolling releases the tapped year
    '(window:wheel)': 'release()',
    '(window:touchmove)': 'release()',
    '(window:mousedown)': 'release()',
  },
  template: `
    <section class="story" id="story">
      @if (story().accounts.length) {
        <div class="stage">
          <app-chart [story]="story()" [highlight]="highlight()" [year]="year()" [(measure)]="measure" (pick)="goToYear($event)" />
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

  date = formatDate;

  year = model.required<number>();
  // true after a tap on the chart, until the reader scrolls
  locked = linkedSignal<boolean>(() => this.story() === null);

  private chapters = computed(() => makeChapters(this.story()));

  // Both reset when another file is opened
  showAll = linkedSignal(() => this.story() === null);
  active = linkedSignal<number>(() => (this.story() ? 0 : -1));

  visible = computed(() => (this.showAll() ? this.chapters() : this.chapters().slice(-MAX_CHAPTERS)));
  hidden = computed(() => this.chapters().length - this.visible().length);
  activeYears = computed(() => this.visible()[this.active()]?.years.map((y: Year) => y.year) ?? []);

  // a tapped year is highlighted alone; while scrolling, the whole chapter is
  highlight = computed(() => {
    return this.locked() ? [this.year()] : this.activeYears();
  });

  release() {
    this.locked.set(false);
  }

  events(chapter: Chapter) {
    // annual returns are routine, so they are left out of the story
    return chapter.years.flatMap((y) => y.events).filter((e) => e.form !== 'Annual return');
  }

  // The active chapter is the last one whose top has reached the reading line,
  // which sits just below where a tapped chapter comes to rest
  onScroll() {
    if (this.locked()) return; // keep the tapped year while the page moves to it
    let current = 0;
    this.articles().forEach((article, index) => {
      const line = parseFloat(getComputedStyle(article).scrollMarginTop) + 40;
      if (article.getBoundingClientRect().top <= line) current = index;
    });
    this.active.set(current);
  }

  goToYear(year: number) {
    const has = (chapter: Chapter) => chapter.years.some((y) => y.year === year);
    if (!this.visible().some(has)) this.showAll.set(true);
    this.year.set(year);
    this.locked.set(true);
    setTimeout(() => {
      const index = this.visible().findIndex(has);
      this.active.set(index);
      this.articles()[index]?.scrollIntoView({ block: 'start' });
    });
  }

  private articles(): HTMLElement[] {
    return Array.from(this.page.nativeElement.querySelectorAll<HTMLElement>('.chapter'));
  }
}
