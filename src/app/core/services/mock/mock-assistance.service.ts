import { Injectable, inject } from '@angular/core';
import { AssistanceApi } from '../../api/api-tokens';
import { AssistanceMessage } from '../../models';
import { SyncQueueService } from '../sync-queue.service';
import { SimulationStore } from './simulation.store';

@Injectable({ providedIn: 'root' })
export class MockAssistanceService implements AssistanceApi {
  private readonly store = inject(SimulationStore);
  private readonly syncQueue = inject(SyncQueueService);

  readonly messages = this.store.assistanceMessages.asReadonly();

  sendMessage(content: string, senderRole: 'EXPLORER' | 'REMOTE_OPERATOR'): void {
    const trimmed = content.trim();
    if (!trimmed) return;

    const now = new Date().toISOString();
    const isOffline = this.store.connectivity() === 'OFFLINE';

    const msg: AssistanceMessage = {
      id: `msg-${Date.now()}`,
      senderRole,
      senderName:
        senderRole === 'REMOTE_OPERATOR'
          ? 'Karim Mansouri (QG Star Command)'
          : 'Dr. Amira Benali (Explorateur)',
      content: trimmed,
      deliveryState: isOffline ? 'QUEUED' : 'DELIVERED',
      sentAt: now,
      createdAt: now,
      updatedAt: now,
      source: 'WEB',
      syncState: isOffline ? 'PENDING' : 'SYNCED',
    };

    this.store.assistanceMessages.update((list) => [...list, msg]);

    if (isOffline) {
      void this.syncQueue.enqueue('MESSAGE', msg.id, 'CREATE', msg);
    }
  }
}
