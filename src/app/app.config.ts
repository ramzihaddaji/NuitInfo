import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import {
  ALERTS_API,
  ASSISTANCE_API,
  AUTH_API,
  EMERGENCIES_API,
  EXPEDITION_API,
  HEALTH_API,
  LOCATIONS_API,
  OUTINGS_API,
  RESOURCES_API,
  ROBOTS_API,
  TASKS_API,
  VIGILANCE_API,
  WEATHER_API,
} from './core/api/api-tokens';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { MockAlertsService } from './core/services/mock/mock-alerts.service';
import { MockAssistanceService } from './core/services/mock/mock-assistance.service';
import { MockAuthService } from './core/services/mock/mock-auth.service';
import { MockEmergencyService } from './core/services/mock/mock-emergency.service';
import { MockExpeditionService } from './core/services/mock/mock-expedition.service';
import { MockHealthService } from './core/services/mock/mock-health.service';
import { MockLocationsService } from './core/services/mock/mock-locations.service';
import { MockOutingsService } from './core/services/mock/mock-outings.service';
import { MockResourcesService } from './core/services/mock/mock-resources.service';
import { MockRobotsService } from './core/services/mock/mock-robots.service';
import { MockTasksService } from './core/services/mock/mock-tasks.service';
import { MockVigilanceService } from './core/services/mock/mock-vigilance.service';
import { WeatherService } from './core/services/weather.service';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideRouter(routes),
    { provide: AUTH_API, useExisting: MockAuthService },
    { provide: EXPEDITION_API, useExisting: MockExpeditionService },
    { provide: ALERTS_API, useExisting: MockAlertsService },
    { provide: EMERGENCIES_API, useExisting: MockEmergencyService },
    { provide: LOCATIONS_API, useExisting: MockLocationsService },
    { provide: VIGILANCE_API, useExisting: MockVigilanceService },
    { provide: OUTINGS_API, useExisting: MockOutingsService },
    { provide: TASKS_API, useExisting: MockTasksService },
    { provide: ASSISTANCE_API, useExisting: MockAssistanceService },
    { provide: ROBOTS_API, useExisting: MockRobotsService },
    { provide: RESOURCES_API, useExisting: MockResourcesService },
    { provide: WEATHER_API, useExisting: WeatherService },
    { provide: HEALTH_API, useExisting: MockHealthService },
  ],
};
