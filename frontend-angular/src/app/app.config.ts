import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { authInterceptor } from './core/auth.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // withComponentInputBinding: route params / query params become @Input / input() values
    provideRouter(routes, withComponentInputBinding()),
    // functional interceptor attaches the JWT and handles 401 + refresh
    provideHttpClient(withInterceptors([authInterceptor])),
  ],
};
