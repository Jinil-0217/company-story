import { Component, computed, DestroyRef, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { fyLabel, Story } from './clean-filings';
import { makeChapters } from './story';
import { CountUp } from './count-up';

const STEP = 1600; // milliseconds per year while playing

// The opening screen: replay the company's life, or tap any year
@Component({
  selector: 'app-replay',
  imports: [CountUp],
  template: `
    <section class="replay">
      <h1>{{ story().company }}</h1>

      @if (current(); as now) {
        <div class="readout">
          <p class="bigyear">{{ label(now.year) }}</p>
          @if (now.accounts; as a) {
            <div class="figures">
              <p><strong><app-count-up [value]="a.revenue" /></strong>revenue</p>
              <p [class.negative]="a.profit < 0">
                <strong><app-count-up [value]="abs(a.profit)" /></strong>{{ a.profit < 0 ? 'loss' : 'profit' }}
              </p>
            </div>
          } @else {
            <p class="nofigures">No accounts in the file for this year.</p>
          }
          <p class="happened">{{ now.happened }}</p>
        </div>
      }

      <div class="trackscroll">
        <div class="track" [style.min-width.px]="points().length * 30">
          <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
            @for (path of lines(); track $index) {
              <path [attr.d]="path" />
            }
          </svg>
          @for (point of points(); track point.year; let i = $index) {
            <button type="button" class="yearpick" [attr.data-mood]="point.mood"
                    [attr.aria-pressed]="index() === i" [attr.aria-label]="label(point.year)" (click)="choose(i)">
              @if (point.height !== null) {
                <span class="dot" [style.bottom.%]="point.height"></span>
              }
              <span class="tick">’{{ short(point.year) }}</span>
            </button>
          }
        </div>
      </div>

      <div class="controls">
        <button type="button" class="play" (click)="togglePlay()">{{ playing() ? 'Pause' : 'Play the story' }}</button>
        <p>The line is revenue. Tap a year to see it.</p>
      </div>
    </section>
  `,
})
export class Replay {
  story = input.required<Story>();
  label = fyLabel;
  abs = Math.abs;
  playing = signal(false);
  private timer: ReturnType<typeof setInterval> | undefined;

  points = computed(() => {
    const story = this.story();
    const moods = new Map(makeChapters(story).flatMap((c) => c.years.map((y) => [y.year, c.mood] as const)));
    const highest = Math.max(1, ...story.accounts.map((a) => a.revenue));
    return story.years.map((y) => ({
      year: y.year,
      accounts: y.accounts,
      mood: moods.get(y.year) ?? 'plain',
      // height of the dot, as % from the bottom of the track
      height: y.accounts ? 22 + (Math.max(y.accounts.revenue, 0) / highest) * 70 : null,
      happened: y.events.filter((e) => e.form !== 'Annual return').map((e) => e.text).join(' '),
    }));
  });

  // One line for each unbroken run of years, so missing years stay visible as breaks
  lines = computed(() => {
    const width = 1000 / this.points().length;
    const runs: string[][] = [[]];
    this.points().forEach((p, i) => {
      if (p.height === null) runs.push([]);
      else runs[runs.length - 1].push(`${(i + 0.5) * width} ${100 - p.height}`);
    });
    return runs.filter((run) => run.length > 1).map((run) => 'M' + run.join(' L'));
  });

  // Starts on the latest year that has accounts
  index = linkedSignal<number>(() => {
    const years = this.story().years;
    for (let i = years.length - 1; i >= 0; i--) if (years[i].accounts) return i;
    return 0;
  });
  current = computed(() => this.points()[this.index()]);

  constructor() {
    // stop playing when another file is opened or the page part is removed
    effect(() => {
      this.story();
      untracked(() => this.stop());
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  short(year: number) {
    return String(year % 100).padStart(2, '0');
  }

  choose(i: number) {
    this.stop();
    this.index.set(i);
  }

  togglePlay() {
    if (this.playing()) {
      this.stop();
      return;
    }
    const last = this.points().length - 1;
    if (this.index() >= last - 1) this.index.set(0);
    this.playing.set(true);
    this.timer = setInterval(() => {
      if (this.index() >= last) this.stop();
      else this.index.set(this.index() + 1);
    }, STEP);
  }

  private stop() {
    clearInterval(this.timer);
    this.playing.set(false);
  }
}
