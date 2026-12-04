import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AuthApi } from '../../api/api-tokens';
import { HttpAssistanceService } from './http-assistance.service';

describe('HttpAssistanceService', () => {
  let service: HttpAssistanceService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const authStub: Partial<AuthApi> = { isAuthenticated: signal(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: authStub },
        HttpAssistanceService,
      ],
    });
    service = TestBed.inject(HttpAssistanceService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
    httpMock.expectOne(`${environment.apiBaseUrl}/api/assistance/messages`).flush([]);
  });

  afterEach(() => httpMock.verify());

  it('sends assistance message and appends delivered message', () => {
    service.sendMessage('Besoin de confirmation météo', 'EXPLORER');
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/assistance/messages`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.content).toBe('Besoin de confirmation météo');
    expect(req.request.body.senderRole).toBe('EXPLORER');
    req.flush({
      id: req.request.body.id,
      senderRole: 'EXPLORER',
      senderName: 'Alex Mercer',
      content: 'Besoin de confirmation météo',
      deliveryState: 'DELIVERED',
      sentAt: '2026-12-03T14:00:00Z',
      createdAt: '2026-12-03T14:00:00Z',
      updatedAt: '2026-12-03T14:00:00Z',
      source: 'WEB',
      syncState: 'SYNCED',
    });

    expect(service.messages().length).toBe(1);
    expect(service.messages()[0].deliveryState).toBe('DELIVERED');
  });
});
