import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AuthApi } from '../../api/api-tokens';
import { HttpVigilanceService } from './http-vigilance.service';

describe('HttpVigilanceService', () => {
  let service: HttpVigilanceService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const authStub: Partial<AuthApi> = { isAuthenticated: signal(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: authStub },
        HttpVigilanceService,
      ],
    });
    service = TestBed.inject(HttpVigilanceService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
  });

  afterEach(() => httpMock.verify());

  it('fetches vigilance history and computes staleness', () => {
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/vigilance?limit=50`);
    expect(req.request.method).toBe('GET');
    req.flush([
      {
        id: 'vig-1',
        score: 79,
        components: { reaction: 80, activity: 78, gait: 80, alertResponsiveness: 79, physiology: 78 },
        timestamp: new Date().toISOString(),
        immobilityDetected: false,
        sourceLabel: 'Mobile',
        originSource: 'MOBILE',
        createdAt: '2026-12-03T14:00:00Z',
        updatedAt: '2026-12-03T14:00:00Z',
        source: 'MOBILE',
        syncState: 'SYNCED',
      },
    ]);

    expect(service.latestScore()?.score).toBe(79);
    expect(service.isStale()).toBe(false);
  });
});
