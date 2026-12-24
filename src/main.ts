import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { addRipples } from './app/ripple';

addRipples();

bootstrapApplication(App).catch((error) => console.error(error));
