import { Component, computed, DestroyRef, effect, inject, input, model, signal, untracked } from '@angular/core';
import { Story } from './clean-filings';
import { tourSteps } from './story';

const TARGETS = { top: '.replay', filings: '.insights', next: '.next' };

// A guided walk through the company, with captions and an optional voice
@Component({
  selector: 'app-tour',
  host: { '(window:keydown.escape)': 'close()' },
  template: `
    <button type="button" class="button primary start" (click)="start()">▶ Walk me through this company</button>

    @if (current(); as now) {
      <div class="caption" role="region" aria-label="Guided tour">
        <p class="muted">Step {{ index() + 1 }} of {{ steps().length }}</p>
        <p class="words" aria-live="polite">{{ now.text }}</p>
        <div class="buttons">
          <button type="button" (click)="back()" [disabled]="index() === 0">Back</button>
          <button type="button" (click)="togglePause()">{{ paused() ? 'Resume' : 'Pause' }}</button>
          <button type="button" (click)="next()">Next</button>
          <button type="button" (click)="toggleVoice()">{{ voice() ? 'Mute' : 'Read aloud' }}</button>
          <button type="button" (click)="close()">End tour</button>
        </div>
      </div>
    }
  `,
})
export class Tour {
  story = input.required<Story>();
  year = model.required<number>();

  steps = computed(() => tourSteps(this.story()));
  index = signal(-1); // -1 means the tour is not running
  paused = signal(false);
  voice = signal(true);
  current = computed(() => this.steps()[this.index()]);

  private timer: ReturnType<typeof setTimeout> | undefined;
  private turn = 0; // lets us ignore a voice that finishes after we have moved on

  constructor() {
    // end the tour when another file is opened
    effect(() => {
      this.story();
      untracked(() => this.close());
    });
    inject(DestroyRef).onDestroy(() => this.silence());
  }

  start() {
    this.paused.set(false);
    this.show(0);
  }

  next() {
    if (this.index() >= this.steps().length - 1) this.close();
    else this.show(this.index() + 1);
  }

  back() {
    this.show(Math.max(this.index() - 1, 0));
  }

  togglePause() {
    this.paused.set(!this.paused());
    if (this.paused()) this.silence();
    else this.play();
  }

  toggleVoice() {
    this.voice.set(!this.voice());
    if (!this.paused()) this.play();
  }

  close() {
    this.silence();
    this.index.set(-1);
  }

  private show(i: number) {
    this.index.set(i);
    const step = this.current();
    if (!step) return;
    if (step.year !== null) this.year.set(step.year);
    document.querySelector(TARGETS[step.target])?.scrollIntoView({ block: 'start' });
    if (this.paused()) this.silence();
    else this.play();
  }

  // Speaks the step and moves on when it finishes, or after a reading pause
  private play() {
    this.silence();
    const step = this.current();
    if (!step) return;
    const turn = this.turn;
    const advance = () => {
      if (turn === this.turn) this.next();
    };

    if (this.voice() && 'speechSynthesis' in window) {
      const speech = new SpeechSynthesisUtterance(spoken(step.text));
      speech.lang = 'en-IN';
      speech.onend = () => {
        if (turn === this.turn) this.timer = setTimeout(advance, 700);
      };
      window.speechSynthesis.speak(speech);
      this.timer = setTimeout(advance, 4000 + step.text.length * 110); // in case the voice never ends
    } else {
      this.timer = setTimeout(advance, Math.max(4000, step.text.length * 60));
    }
  }

  private silence() {
    this.turn++;
    clearTimeout(this.timer);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }
}

// Writes money and years the way a person would say them
function spoken(text: string): string {
  return text
    .replace(/FY (\d{4})-(\d{2})/g, 'financial year $1 to $2')
    .replace(/₹([\d,.]+) lakh/g, '$1 lakh rupees');
}
