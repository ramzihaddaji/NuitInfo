import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AssistanceApi } from '../../api/api-tokens';
import { AssistanceMessage } from '../../models';
import { SyncQueueService } from '../sync-queue.service';

@Injectable({ providedIn: 'root' })
export class HttpAssistanceService implements AssistanceApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AUTH_API);
  private readonly syncQueue = inject(SyncQueueService);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _messages = signal<AssistanceMessage[]>([]);
  readonly messages = this._messages.asReadonly();

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refresh();
      } else {
        this._messages.set([]);
      }
    });
  }

  refresh(): void {
    this.http
      .get<AssistanceMessage[]>(`${this.baseUrl}/api/assistance/messages`)
      .subscribe({
        next: (items) => this._messages.set(items),
      });
  }

  sendMessage(content: string, senderRole: 'EXPLORER' | 'REMOTE_OPERATOR'): void {
    const id = crypto.randomUUID();
    const payload = { id, content, senderRole, source: 'WEB' as const };
    this.http
      .post<AssistanceMessage>(`${this.baseUrl}/api/assistance/messages`, payload)
      .subscribe({
        next: (created) => this.appendMessage(created),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 0) {
            const now = new Date().toISOString();
            this.appendMessage({
              id,
              senderRole,
              senderName: this.auth.currentUser()?.name ?? senderRole,
              content,
              deliveryState: 'QUEUED',
              sentAt: now,
              createdAt: now,
              updatedAt: now,
              source: 'WEB',
              syncState: 'PENDING',
            });
            void this.syncQueue.enqueue('MESSAGE', id, 'CREATE', payload);
          }
        },
      });
  }

  appendMessage(msg: AssistanceMessage): void {
    this._messages.update((list) =>
      list.some((m) => m.id === msg.id) ? list : [...list, msg]
    );
  }
}
