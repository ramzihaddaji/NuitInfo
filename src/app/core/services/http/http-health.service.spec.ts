import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AuthApi } from '../../api/api-tokens';
import { HttpHealthService } from './http-health.service';

describe('HttpHealthService', () => {
  let service: HttpHealthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const authStub: Partial<AuthApi> = { isAuthenticated: signal(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: authStub },
        HttpHealthService,
      ],
    });
    service = TestBed.inject(HttpHealthService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
    httpMock.expectOne(`${environment.apiBaseUrl}/api/health/measurements`).flush([]);
  });

  afterEach(() => httpMock.verify());

  it('posts manual health report and prepends to measurements signal', () => {
    service.addManualReport({
      heartRateBpm: 92,
      bodyTempC: 37.4,
      activityLevel: 'MODERATE',
      hydrationEstimatePct: 68,
      fatigueLevel: 3,
      symptoms: ['Soif'],
      notes: 'Pause ombre',
      recordedAt: '2026-12-03T14:00:00Z',
      source: 'WEB',
      syncState: 'LOCAL',
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/health/measurements`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.fatigueLevel).toBe(3);
    req.flush({ ...req.request.body, syncState: 'SYNCED', createdAt: '2026-12-03T14:00:00Z', updatedAt: '2026-12-03T14:00:00Z' });

    expect(service.measurements().length).toBe(1);
    expect(service.measurements()[0].heartRateBpm).toBe(92);
  });
});
