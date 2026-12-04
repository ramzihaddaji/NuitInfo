import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AuthApi } from '../../api/api-tokens';
import { HttpRobotsService } from './http-robots.service';

describe('HttpRobotsService', () => {
  let service: HttpRobotsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const authStub: Partial<AuthApi> = { isAuthenticated: signal(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: authStub },
        HttpRobotsService,
      ],
    });
    service = TestBed.inject(HttpRobotsService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
    httpMock.expectOne(`${environment.apiBaseUrl}/api/robots`).flush([
      {
        id: 'rob-1',
        robotName: 'QrX16',
        role: '4x4',
        batteryPct: 84,
        operationalStatus: 'NOMINAL',
        lastCommunicationAt: '2026-12-03T14:00:00Z',
        availableSensors: ['GPS'],
        warnings: [],
        assistanceState: 'IDLE',
        createdAt: '2026-12-03T14:00:00Z',
        updatedAt: '2026-12-03T14:00:00Z',
        source: 'ROBOT',
        syncState: 'SYNCED',
      },
    ]);
    httpMock.expectOne(`${environment.apiBaseUrl}/api/robots/telemetry?limit=100`).flush([]);
  });

  afterEach(() => httpMock.verify());

  it('requests QrX16 assistance and updates assistanceState', () => {
    service.requestQrx16Assistance();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/robots/QrX16/assist`);
    expect(req.request.method).toBe('POST');
    req.flush({ ...service.robots()[0], assistanceState: 'ACCEPTED' });

    expect(service.robots()[0].assistanceState).toBe('ACCEPTED');
  });
});
