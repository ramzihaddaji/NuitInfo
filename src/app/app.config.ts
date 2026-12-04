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
import { environment } from '../environments/environment';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { HttpAlertsService } from './core/services/http/http-alerts.service';
import { HttpAssistanceService } from './core/services/http/http-assistance.service';
import { HttpAuthService } from './core/services/http/http-auth.service';
import { HttpEmergencyService } from './core/services/http/http-emergency.service';
import { HttpExpeditionService } from './core/services/http/http-expedition.service';
import { HttpHealthService } from './core/services/http/http-health.service';
import { HttpLocationsService } from './core/services/http/http-locations.service';
import { HttpOutingsService } from './core/services/http/http-outings.service';
import { HttpResourcesService } from './core/services/http/http-resources.service';
import { HttpRobotsService } from './core/services/http/http-robots.service';
import { HttpTasksService } from './core/services/http/http-tasks.service';
import { HttpVigilanceService } from './core/services/http/http-vigilance.service';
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
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    provideRouter(routes),
    {
      provide: AUTH_API,
      useExisting: environment.useMocks ? MockAuthService : HttpAuthService,
    },
    {
      provide: EXPEDITION_API,
      useExisting: environment.useMocks ? MockExpeditionService : HttpExpeditionService,
    },
    {
      provide: ALERTS_API,
      useExisting: environment.useMocks ? MockAlertsService : HttpAlertsService,
    },
    {
      provide: EMERGENCIES_API,
      useExisting: environment.useMocks ? MockEmergencyService : HttpEmergencyService,
    },
    {
      provide: LOCATIONS_API,
      useExisting: environment.useMocks ? MockLocationsService : HttpLocationsService,
    },
    {
      provide: VIGILANCE_API,
      useExisting: environment.useMocks ? MockVigilanceService : HttpVigilanceService,
    },
    {
      provide: OUTINGS_API,
      useExisting: environment.useMocks ? MockOutingsService : HttpOutingsService,
    },
    {
      provide: TASKS_API,
      useExisting: environment.useMocks ? MockTasksService : HttpTasksService,
    },
    {
      provide: ASSISTANCE_API,
      useExisting: environment.useMocks ? MockAssistanceService : HttpAssistanceService,
    },
    {
      provide: ROBOTS_API,
      useExisting: environment.useMocks ? MockRobotsService : HttpRobotsService,
    },
    {
      provide: RESOURCES_API,
      useExisting: environment.useMocks ? MockResourcesService : HttpResourcesService,
    },
    { provide: WEATHER_API, useExisting: WeatherService },
    {
      provide: HEALTH_API,
      useExisting: environment.useMocks ? MockHealthService : HttpHealthService,
    },
  ],
};
