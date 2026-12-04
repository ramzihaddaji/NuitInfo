import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AuthApi } from '../../api/api-tokens';
import { HttpResourcesService } from './http-resources.service';

describe('HttpResourcesService', () => {
  let service: HttpResourcesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const authStub: Partial<AuthApi> = { isAuthenticated: signal(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: authStub },
        HttpResourcesService,
      ],
    });
    service = TestBed.inject(HttpResourcesService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
    httpMock.expectOne(`${environment.apiBaseUrl}/api/resources`).flush([
      {
        id: 'res-1',
        name: 'Eau potable',
        category: 'WATER',
        quantity: 20,
        maxQuantity: 50,
        minThreshold: 8,
        unit: 'L',
        dailyConsumption: 4,
        assumptionNote: 'Base',
        autonomyHours: 120,
        autonomyDays: 5,
        createdAt: '2026-12-03T10:00:00Z',
        updatedAt: '2026-12-03T10:00:00Z',
        source: 'WEB',
        syncState: 'SYNCED',
      },
    ]);
  });

  afterEach(() => httpMock.verify());

  it('records resource consumption and updates signal with calculated autonomy', () => {
    service.recordConsumption('res-1', 2.5);
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/resources/res-1/consume`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ delta: 2.5 });
    req.flush({
      id: 'res-1',
      name: 'Eau potable',
      category: 'WATER',
      quantity: 17.5,
      maxQuantity: 50,
      minThreshold: 8,
      unit: 'L',
      dailyConsumption: 4,
      assumptionNote: 'Base',
      autonomyHours: 105,
      autonomyDays: 4.4,
      createdAt: '2026-12-03T10:00:00Z',
      updatedAt: '2026-12-03T11:00:00Z',
      source: 'WEB',
      syncState: 'SYNCED',
    });

    expect(service.resources()[0].quantity).toBe(17.5);
    expect(service.resources()[0].autonomyHours).toBe(105);
  });
});
