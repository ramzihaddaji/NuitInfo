import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AuthApi } from '../../api/api-tokens';
import { HttpExpeditionService } from './http-expedition.service';

describe('HttpExpeditionService', () => {
  let service: HttpExpeditionService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const authStub: Partial<AuthApi> = { isAuthenticated: signal(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: authStub },
        HttpExpeditionService,
      ],
    });
    service = TestBed.inject(HttpExpeditionService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
  });

  afterEach(() => httpMock.verify());

  it('fetches current expedition with id and maps status', () => {
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/expedition/current`);
    expect(req.request.method).toBe('GET');
    req.flush({
      id: 'exp-uuid-1',
      name: 'Expédition Namib',
      sector: 'Sossusvlei',
      dayNumber: 4,
      globalStatus: 'WARNING',
      ambientTempC: 39.5,
      connectivity: 'ONLINE',
      lastSyncAt: '2026-12-03T18:00:00Z',
      simulated: false,
    });

    expect(service.expedition().id).toBe('exp-uuid-1');
    expect(service.expedition().globalStatus).toBe('WARNING');
    expect(service.expedition().ambientTempC).toBe(39.5);
  });
});
