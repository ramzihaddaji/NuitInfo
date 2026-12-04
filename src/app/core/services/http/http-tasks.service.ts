import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AUTH_API, TasksApi } from '../../api/api-tokens';
import { PlannedTask } from '../../models';
import { SyncQueueService } from '../sync-queue.service';

@Injectable({ providedIn: 'root' })
export class HttpTasksService implements TasksApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AUTH_API);
  private readonly syncQueue = inject(SyncQueueService);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _tasks = signal<PlannedTask[]>([]);
  readonly tasks = this._tasks.asReadonly();

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refresh();
      } else {
        this._tasks.set([]);
      }
    });
  }

  refresh(filter: 'ALL' | 'TODAY' | 'OVERDUE' = 'ALL'): void {
    this.http
      .get<PlannedTask[]>(`${this.baseUrl}/api/tasks`, { params: { filter } })
      .subscribe({
        next: (items) => this._tasks.set(items),
      });
  }

  toggleStep(taskId: string, stepId: string): void {
    this.http
      .patch<PlannedTask>(`${this.baseUrl}/api/tasks/${taskId}/steps/${stepId}`, {})
      .subscribe({
        next: (updated) => {
          this._tasks.update((list) =>
            list.map((t) => (t.id === updated.id ? updated : t))
          );
        },
      });
  }

  markCompleted(taskId: string, proofNote?: string): void {
    this.http
      .patch<PlannedTask>(`${this.baseUrl}/api/tasks/${taskId}/complete`, { proofNote })
      .subscribe({
        next: (updated) => {
          this._tasks.update((list) =>
            list.map((t) => (t.id === updated.id ? updated : t))
          );
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 0) {
            const now = new Date().toISOString();
            this._tasks.update((list) =>
              list.map((t) =>
                t.id === taskId
                  ? { ...t, status: 'FAIT', completedAt: now, proofNote, syncState: 'PENDING', updatedAt: now }
                  : t
              )
            );
            void this.syncQueue.enqueue('TASK', taskId, 'UPDATE', { proofNote });
          }
        },
      });
  }

  async addTask(task: Omit<PlannedTask, 'id' | 'createdAt' | 'updatedAt'>): Promise<void> {
    const id = crypto.randomUUID();
    const payload = { ...task, id };
    try {
      const created = await firstValueFrom(
        this.http.post<PlannedTask>(`${this.baseUrl}/api/tasks`, payload)
      );
      this._tasks.update((list) => [created, ...list]);
    } catch (err: unknown) {
      if (err instanceof HttpErrorResponse && err.status === 0) {
        const now = new Date().toISOString();
        const local: PlannedTask = {
          ...task,
          id,
          createdAt: now,
          updatedAt: now,
          syncState: 'PENDING',
        };
        this._tasks.update((list) => [local, ...list]);
        void this.syncQueue.enqueue('TASK', id, 'CREATE', payload);
        return;
      }
      throw err;
    }
  }

  deleteTask(taskId: string): void {
    this.http.delete<void>(`${this.baseUrl}/api/tasks/${taskId}`).subscribe({
      next: () => {
        this._tasks.update((list) => list.filter((t) => t.id !== taskId));
      },
    });
  }
}
