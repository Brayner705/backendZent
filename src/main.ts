import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { reportClientError } from './app/services/error-reporter';

bootstrapApplication(App, appConfig).catch((err) => {
  console.error(err);
  reportClientError(err, 'bootstrap');
});
