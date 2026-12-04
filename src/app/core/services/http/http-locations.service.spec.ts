import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AuthApi } from '../../api/api-tokens';
import { HttpLocationsService } from './http-locations.service';

describe('HttpLocationsService', () => {
  let service: HttpLocationsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const authStub: Partial<AuthApi> = { isAuthenticated: signal(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: authStub },
        HttpLocationsService,
      ],
    });
    service = TestBed.inject(HttpLocationsService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
    httpMock.expectOne(`${environment.apiBaseUrl}/api/locations`).flush([]);
    httpMock.expectOne(`${environment.apiBaseUrl}/api/locations/history`).flush([]);
  });

  afterEach(() => httpMock.verify());

  it('pushes GPS position and updates latest positions & history', () => {
    service.pushPosition({
      entityId: 'exp-01',
      entityType: 'EXPLORER',
      label: 'Explorateur',
      latitude: -24.705,
      longitude: 15.305,
      recordedAt: '2026-12-03T12:00:00Z',
      source: 'MOBILE',
      syncState: 'LOCAL',
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/locations`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.entityId).toBe('exp-01');
    req.flush({ ...req.request.body, syncState: 'SYNCED', createdAt: '2026-12-03T12:00:00Z', updatedAt: '2026-12-03T12:00:00Z' });

    expect(service.positions().length).toBe(1);
    expect(service.history().length).toBe(1);
  });
});
