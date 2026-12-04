import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AuthApi } from '../../api/api-tokens';
import { HttpTasksService } from './http-tasks.service';

describe('HttpTasksService', () => {
  let service: HttpTasksService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    const authStub: Partial<AuthApi> = { isAuthenticated: signal(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: authStub },
        HttpTasksService,
      ],
    });
    service = TestBed.inject(HttpTasksService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
    httpMock.expectOne(`${environment.apiBaseUrl}/api/tasks?filter=ALL`).flush([]);
  });

  afterEach(() => httpMock.verify());

  it('creates, completes, and deletes a task using French TaskStatus enums', async () => {
    const addPromise = service.addTask({
      title: 'Inspecter filtres',
      category: 'ENERGIE',
      recurrence: 'DAILY',
      dueAt: '2026-12-04T12:00:00Z',
      status: 'A_FAIRE',
      priority: 'HIGH',
      steps: [],
      source: 'WEB',
      syncState: 'LOCAL',
    });

    const createReq = httpMock.expectOne(`${environment.apiBaseUrl}/api/tasks`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body.id).toBeTruthy();
    createReq.flush({
      ...createReq.request.body,
      status: 'A_FAIRE',
      syncState: 'SYNCED',
      createdAt: '2026-12-03T12:00:00Z',
      updatedAt: '2026-12-03T12:00:00Z',
    });
    await addPromise;
    expect(service.tasks().length).toBe(1);

    const taskId = service.tasks()[0].id;
    service.markCompleted(taskId, 'OK');
    const completeReq = httpMock.expectOne(`${environment.apiBaseUrl}/api/tasks/${taskId}/complete`);
    expect(completeReq.request.method).toBe('PATCH');
    expect(completeReq.request.body).toEqual({ proofNote: 'OK' });
    completeReq.flush({ ...service.tasks()[0], status: 'FAIT', completedAt: '2026-12-03T13:00:00Z' });
    expect(service.tasks()[0].status).toBe('FAIT');

    service.deleteTask(taskId);
    const delReq = httpMock.expectOne(`${environment.apiBaseUrl}/api/tasks/${taskId}`);
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null);
    expect(service.tasks().length).toBe(0);
  });
});
