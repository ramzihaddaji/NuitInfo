import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AuthApi } from '../../api/api-tokens';
import { HttpOutingsService } from './http-outings.service';

describe('HttpOutingsService', () => {
  let service: HttpOutingsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const authStub: Partial<AuthApi> = { isAuthenticated: signal(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: authStub },
        HttpOutingsService,
      ],
    });
    service = TestBed.inject(HttpOutingsService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
    httpMock.expectOne(`${environment.apiBaseUrl}/api/outings`).flush([]);
  });

  afterEach(() => httpMock.verify());

  it('saves and starts an outing with OutingItem label and recommendedQuantity', async () => {
    const savePromise = service.saveOuting({
      id: '',
      title: 'Sortie Dune',
      durationHours: 4,
      difficulty: 'MODERATE',
      mode: 'ON_FOOT',
      expectedTempC: 36,
      status: 'PLANNED',
      packItems: [
        {
          id: 'pk-water',
          label: 'Eau potable',
          recommendedQuantity: 2.5,
          unit: 'L',
          category: 'WATER',
          checked: false,
        },
      ],
      equipmentReady: true,
      blockingIssues: [],
      createdAt: '2026-12-03T10:00:00Z',
      updatedAt: '2026-12-03T10:00:00Z',
      source: 'WEB',
      syncState: 'LOCAL',
    });

    const postReq = httpMock.expectOne(`${environment.apiBaseUrl}/api/outings`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body.packItems[0].label).toBe('Eau potable');
    postReq.flush({ ...postReq.request.body, syncState: 'SYNCED' });
    await savePromise;

    const id = service.outings()[0].id;
    const startPromise = service.startOuting(id);
    const startReq = httpMock.expectOne(`${environment.apiBaseUrl}/api/outings/${id}/start`);
    expect(startReq.request.method).toBe('POST');
    startReq.flush({ ...service.outings()[0], status: 'IN_PROGRESS', startedAt: '2026-12-03T11:00:00Z' });
    await startPromise;

    expect(service.outings()[0].status).toBe('IN_PROGRESS');
  });
});
