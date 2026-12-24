import { Component, computed, input, model, output } from '@angular/core';
import { formatDate, Story } from './clean-filings';
import { makeChapters, Measure } from './story';
import { Chart } from './chart';

// One chapter at a time, next to the chart. The selected year decides which chapter shows.
@Component({
  selector: 'app-story',
  imports: [Chart],
  template: `
    <section class="book" id="story">
      <h2>The story, chapter by chapter</h2>

      <div class="chapterbar">
        @for (item of chapters(); track $index) {
          <button type="button" [attr.aria-pressed]="index() === $index" (click)="open($index)">
            {{ item.title }}
          </button>
        }
      </div>

      <div class="spread" [class.nochart]="!story().accounts.length">
        @if (chapter(); as now) {
          <article class="page" [attr.data-mood]="now.mood" aria-live="polite">
            <p class="period">{{ now.period }}</p>
            <h3>{{ now.title }}</h3>
            <p class="lead">{{ now.summary }}</p>

            <ul>
              @for (event of events(); track $index) {
                <li>{{ event.text }} <span class="muted">{{ date(event.filed) }}</span></li>
              }
            </ul>

            @for (issue of issues(); track issue.key) {
              <button type="button" class="flag" (click)="showIssue.emit(issue.key)">⚠ {{ issue.title }}</button>
            }

            <div class="turn">
              <button type="button" [disabled]="index() === 0" (click)="open(index() - 1)">Previous</button>
              <span class="muted">{{ index() + 1 }} of {{ chapters().length }}</span>
              <button type="button" [disabled]="index() === chapters().length - 1" (click)="open(index() + 1)">Next</button>
            </div>
          </article>
        }

        @if (story().accounts.length) {
          <app-chart [story]="story()" [highlight]="highlight()" [(measure)]="measure" (pick)="year.set($event)" />
        }
      </div>
    </section>
  `,
})
export class StoryView {
  story = input.required<Story>();
  year = model.required<number>();
  measure = model<Measure>('Revenue');
  showIssue = output<string>();
  date = formatDate;

  chapters = computed(() => makeChapters(this.story()));

  // the chapter that contains the selected year
  index = computed(() => {
    const found = this.chapters().findIndex((c) => c.years.some((y) => y.year === this.year()));
    return Math.max(found, 0);
  });
  chapter = computed(() => this.chapters()[this.index()]);
  highlight = computed(() => this.chapter()?.years.map((y) => y.year) ?? []);

  // annual returns are routine, so they are left out of the story
  events = computed(() =>
    (this.chapter()?.years ?? []).flatMap((y) => y.events).filter((e) => e.form !== 'Annual return'),
  );

  // each problem once, even if it touches several years of the chapter
  issues = computed(() => {
    const all = (this.chapter()?.years ?? []).flatMap((y) => y.issues).filter((i) => i.key !== 'no-returns');
    return all.filter((issue, at) => all.findIndex((other) => other.key === issue.key) === at);
  });

  open(index: number) {
    const chapter = this.chapters()[index];
    if (chapter) this.year.set(chapter.years[0].year);
  }
}
