import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AuthApi } from '../../api/api-tokens';
import { HttpAlertsService } from './http-alerts.service';

describe('HttpAlertsService', () => {
  let service: HttpAlertsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const authStub: Partial<AuthApi> = { isAuthenticated: signal(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: authStub },
        HttpAlertsService,
      ],
    });
    service = TestBed.inject(HttpAlertsService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
    httpMock.expectOne(`${environment.apiBaseUrl}/api/alerts`).flush([
      {
        id: 'al-1',
        type: 'WATER_ALERT',
        severity: 'CRITICAL',
        status: 'ACTIVE',
        title: 'Eau basse',
        message: 'Autonomie < 6h',
        sourceLabel: 'Capteur',
        createdAt: '2026-12-03T10:00:00Z',
        updatedAt: '2026-12-03T10:00:00Z',
        source: 'WEB',
        syncState: 'SYNCED',
      },
    ]);
  });

  afterEach(() => httpMock.verify());

  it('acknowledges and resolves alerts via PATCH', () => {
    expect(service.criticalUnacknowledged()?.id).toBe('al-1');

    service.acknowledgeAlert('al-1');
    const ackReq = httpMock.expectOne(`${environment.apiBaseUrl}/api/alerts/al-1/acknowledge`);
    expect(ackReq.request.method).toBe('PATCH');
    ackReq.flush({ ...service.alerts()[0], status: 'ACKNOWLEDGED', acknowledgedAt: '2026-12-03T10:05:00Z' });
    expect(service.criticalUnacknowledged()).toBeNull();

    service.resolveAlert('al-1');
    const resReq = httpMock.expectOne(`${environment.apiBaseUrl}/api/alerts/al-1/resolve`);
    expect(resReq.request.method).toBe('PATCH');
    resReq.flush({ ...service.alerts()[0], status: 'RESOLVED', resolvedAt: '2026-12-03T10:10:00Z' });
    expect(service.activeAlerts().length).toBe(0);
  });
});
