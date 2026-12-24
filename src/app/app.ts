import { Component, computed, signal } from '@angular/core';
import { cleanFilings, Story } from './clean-filings';
import { Summary } from './summary';
import { Chart } from './chart';
import { Timeline } from './timeline';
import { DataChecks } from './data-checks';

const MAX_FILE_BYTES = 2_000_000;

@Component({
  selector: 'app-root',
  imports: [Summary, Chart, Timeline, DataChecks],
  template: `
    <header>
      <p class="brand">Company story</p>
      <label class="button">
        Open another file
        <input type="file" accept=".json,application/json" (change)="openFile($event)" />
      </label>
    </header>

    <main>
      @if (error()) {
        <section class="card error" role="alert">
          <h2>We could not show this file</h2>
          <p>{{ error() }}</p>
          <button type="button" class="button" (click)="loadSample()">Back to the sample company</button>
        </section>
      } @else if (story(); as story) {
        <app-summary [story]="story" (showIssue)="goToIssue($event)" />
        @if (story.accounts.length) {
          <app-chart [story]="story" [selected]="selected()" (pick)="goToYear($event)" />
        }
        <app-timeline [years]="story.years" [selected]="selected()" (showIssue)="goToIssue($event)" />
        <app-data-checks [story]="story" />
      } @else {
        <p class="card">Loading the filings…</p>
      }
    </main>

    <footer>Built from the filings listed in the file. The company and figures in the sample are made up.</footer>
  `,
})
export class App {
  private text = signal<string | null>(null);
  private readError = signal('');
  selected = signal<number | null>(null);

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

  constructor() {
    this.loadSample();
  }

  async loadSample() {
    this.readError.set('');
    this.selected.set(null);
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
    this.selected.set(null);
    if (file.size > MAX_FILE_BYTES) {
      this.readError.set('This file is larger than 2 MB, which is too big to show here.');
      return;
    }
    this.readError.set('');
    this.text.set(await file.text());
  }

  goToYear(year: number) {
    this.selected.set(year);
    // wait for the timeline to redraw before scrolling
    setTimeout(() => document.getElementById('year-' + year)?.scrollIntoView({ block: 'start' }));
  }

  goToIssue(key: string) {
    document.getElementById('issue-' + key)?.scrollIntoView({ block: 'start' });
  }
}
