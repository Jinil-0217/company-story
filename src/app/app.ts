import { Component, computed, ElementRef, linkedSignal, signal, viewChild } from '@angular/core';
import { cleanFilings, Story } from './clean-filings';
import { Health } from './health';
import { StoryView } from './story-view';
import { Measure } from './story';
import { DataChecks } from './data-checks';
import { Actions } from './actions';
import { Insights } from './insights';
import { Tour } from './tour';
import { Replay } from './replay';
import { ThemeToggle } from './theme-toggle';

const MAX_FILE_BYTES = 2_000_000;

@Component({
  selector: 'app-root',
  imports: [Health, StoryView, DataChecks, Actions, Replay, ThemeToggle, Insights, Tour],
  template: `
    <header>
      <p class="brand">Company story</p>
      <div class="tools">
      <app-theme-toggle />
      <label class="button">
        Open another file
        <input type="file" accept=".json,application/json" (change)="openFile($event)" />
      </label>
      </div>
    </header>

    <main>
      @if (error()) {
        <section class="card error" role="alert">
          <h2>We could not show this file</h2>
          <p>{{ error() }}</p>
          <button type="button" class="button" (click)="loadSample()">Back to the sample company</button>
        </section>
      } @else if (story(); as story) {
        <app-tour [story]="story" [(year)]="year" />
        <app-replay [story]="story" [(year)]="year" />
        <app-health [story]="story" (ask)="answer($event)" />
        <app-insights [story]="story" [(year)]="year" />
        <app-story [story]="story" [(measure)]="measure" [(year)]="year" (showIssue)="openChecks($event)" />
        <app-actions [story]="story" />
        <button type="button" class="button" (click)="openChecks()">What we fixed or could not verify</button>
      } @else {
        <p class="card">Loading the filings…</p>
      }
    </main>

    <dialog #panel aria-label="Data checks" (click)="closeOnOutside($event)">
      <div class="sheet">
      <form method="dialog"><button class="button">Close</button></form>
      @if (story(); as story) {
        <app-data-checks [story]="story" />
      }
      </div>
    </dialog>

    <footer>Built from the filings listed in the file. The company and figures in the sample are made up.</footer>
  `,
})
export class App {
  private text = signal<string | null>(null);
  private readError = signal('');
  measure = signal<Measure>('Revenue');
  private panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');

  private result = computed(() => {
    const text = this.text();
    return text === null ? null : cleanFilings(text);
  });

  story = computed<Story | null>(() => {
    const result = this.result();
    return result?.ok ? result.story : null;
  });

  error = computed(() => {
    const result = this.result();
    return this.readError() || (result && !result.ok ? result.message : '');
  });

  // The one selected year, shared by every part of the page. Starts on the latest accounts.
  year = linkedSignal<number>(() => {
    const story = this.story();
    return story?.accounts.at(-1)?.year ?? story?.years[0]?.year ?? 0;
  });

  constructor() {
    this.loadSample();
  }

  async loadSample() {
    this.readError.set('');
    try {
      const response = await fetch('filings.json');
      if (!response.ok) throw new Error();
      this.text.set(await response.text());
    } catch {
      this.readError.set('The sample filings did not load. Check your connection and try again.');
    }
  }

  async openFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // lets the same file be picked again
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      this.readError.set('This file is larger than 2 MB, which is too big to show here.');
      return;
    }
    this.readError.set('');
    this.text.set(await file.text());
  }

  // A health answer either opens the checks or shows the matching chart
  answer(opens: Measure | 'checks') {
    if (opens === 'checks') {
      this.openChecks();
      return;
    }
    this.measure.set(opens);
    document.getElementById('story')?.scrollIntoView();
  }

  closeOnOutside(event: MouseEvent) {
    const dialog = this.panel().nativeElement;
    if (event.target === dialog) dialog.close();
  }

  openChecks(key?: string) {
    this.panel().nativeElement.showModal();
    if (key) document.getElementById('issue-' + key)?.scrollIntoView();
  }
}
