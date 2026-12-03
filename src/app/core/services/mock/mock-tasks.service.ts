import { Injectable, computed, inject } from '@angular/core';
import { TasksApi } from '../../api/api-tokens';
import { PlannedTask, TaskStatus } from '../../models';
import { SyncQueueService } from '../sync-queue.service';
import { SimulationStore } from './simulation.store';

export function computeTaskStatus(
  task: Pick<PlannedTask, 'status' | 'dueAt' | 'completedAt'>,
  nowMs = Date.now()
): TaskStatus {
  if (task.status === 'FAIT' || task.completedAt) {
    return 'FAIT';
  }
  const dueMs = new Date(task.dueAt).getTime();
  return nowMs > dueMs ? 'EN_RETARD' : 'A_FAIRE';
}

@Injectable({ providedIn: 'root' })
export class MockTasksService implements TasksApi {
  private readonly store = inject(SimulationStore);
  private readonly syncQueue = inject(SyncQueueService);

  readonly tasks = computed(() =>
    this.store.tasks().map((t) => ({
      ...t,
      status: computeTaskStatus(t),
    }))
  );

  readonly completionRate = computed(() => {
    const all = this.tasks();
    if (all.length === 0) return 100;
    const done = all.filter((t) => t.status === 'FAIT').length;
    return Math.round((done / all.length) * 100);
  });

  toggleStep(taskId: string, stepId: string): void {
    const now = new Date().toISOString();
    const isOffline = this.store.connectivity() === 'OFFLINE';

    this.store.tasks.update((list) =>
      list.map((t) => {
        if (t.id !== taskId) return t;
        const steps = t.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s));
        const allDone = steps.length > 0 && steps.every((s) => s.done);
        return {
          ...t,
          steps,
          status: allDone ? 'FAIT' : computeTaskStatus({ ...t, completedAt: undefined }),
          completedAt: allDone ? now : undefined,
          syncState: isOffline ? 'PENDING' : 'SYNCED',
          updatedAt: now,
        };
      })
    );
  }

  markCompleted(taskId: string, proofNote?: string): void {
    const now = new Date().toISOString();
    const isOffline = this.store.connectivity() === 'OFFLINE';

    this.store.tasks.update((list) =>
      list.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: 'FAIT',
              proofNote: proofNote ?? t.proofNote,
              completedAt: now,
              steps: t.steps.map((s) => ({ ...s, done: true })),
              syncState: isOffline ? 'PENDING' : 'SYNCED',
              updatedAt: now,
            }
          : t
      )
    );

    if (isOffline) {
      void this.syncQueue.enqueue('TASK', taskId, 'UPDATE', { status: 'FAIT', proofNote });
    }
  }

  addTask(task: Omit<PlannedTask, 'id' | 'createdAt' | 'updatedAt'>): void {
    const now = new Date().toISOString();
    const isOffline = this.store.connectivity() === 'OFFLINE';
    const created: PlannedTask = {
      ...task,
      id: `tsk-${Date.now()}`,
      status: computeTaskStatus(task),
      syncState: isOffline ? 'PENDING' : 'SYNCED',
      createdAt: now,
      updatedAt: now,
    };
    this.store.tasks.update((list) => [created, ...list]);
    if (isOffline) {
      void this.syncQueue.enqueue('TASK', created.id, 'CREATE', created);
    }
  }

  deleteTask(taskId: string): void {
    this.store.tasks.update((list) => list.filter((t) => t.id !== taskId));
  }
}
