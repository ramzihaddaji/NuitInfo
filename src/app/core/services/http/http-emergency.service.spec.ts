import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AuthApi } from '../../api/api-tokens';
import { HttpEmergencyService } from './http-emergency.service';

describe('HttpEmergencyService', () => {
  let service: HttpEmergencyService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const authStub: Partial<AuthApi> = { isAuthenticated: signal(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: authStub },
        HttpEmergencyService,
      ],
    });
    service = TestBed.inject(HttpEmergencyService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
    httpMock.expectOne(`${environment.apiBaseUrl}/api/emergencies/sos`).flush([]);
  });

  afterEach(() => httpMock.verify());

  it('activates and acknowledges SOS events', () => {
    service.activateSos('Chute', { latitude: -24.71, longitude: 15.31 });
    const postReq = httpMock.expectOne(`${environment.apiBaseUrl}/api/emergencies/sos`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body.reason).toBe('Chute');
    postReq.flush({
      id: postReq.request.body.id,
      sosState: 'TRANSMITTED',
      latitude: -24.71,
      longitude: 15.31,
      reason: 'Chute',
      activatedAt: postReq.request.body.activatedAt,
      transmittedAt: '2026-12-03T12:00:00Z',
      createdAt: '2026-12-03T12:00:00Z',
      updatedAt: '2026-12-03T12:00:00Z',
      source: 'WEB',
      syncState: 'SYNCED',
    });

    expect(service.currentSos()?.sosState).toBe('TRANSMITTED');

    service.simulateAcknowledge('Star Command');
    const ackReq = httpMock.expectOne(
      `${environment.apiBaseUrl}/api/emergencies/sos/${service.currentSos()!.id}/acknowledge`
    );
    expect(ackReq.request.method).toBe('PATCH');
    expect(ackReq.request.body).toEqual({ acknowledgedBy: 'Star Command' });
    ackReq.flush({ ...service.currentSos()!, sosState: 'ACKNOWLEDGED', acknowledgedBy: 'Star Command' });

    expect(service.currentSos()).toBeNull();
    expect(service.history()[0]?.sosState).toBe('ACKNOWLEDGED');
  });
});
