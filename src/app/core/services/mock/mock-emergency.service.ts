import { Injectable, inject, signal } from '@angular/core';
import { EmergenciesApi } from '../../api/api-tokens';
import { EmergencyEvent } from '../../models';
import { MockAlertsService } from './mock-alerts.service';
import { MockExpeditionService } from './mock-expedition.service';

@Injectable({ providedIn: 'root' })
export class MockEmergencyService implements EmergenciesApi {
  private readonly expeditionService = inject(MockExpeditionService);
  private readonly alertsService = inject(MockAlertsService);

  private readonly _currentSos = signal<EmergencyEvent | null>(null);
  private readonly _sosHistory = signal<EmergencyEvent[]>([]);

  readonly currentSos = this._currentSos.asReadonly();
  readonly sosHistory = this._sosHistory.asReadonly();

  activateSos(
    reason = 'Urgence déclenchée depuis le cockpit web',
    coords = { latitude: -24.712, longitude: 15.308 }
  ): void {
    const now = new Date().toISOString();
    const isOnline = this.expeditionService.expedition().connectivity === 'ONLINE';

    const event: EmergencyEvent = {
      id: this.generateUuid(),
      sosState: isOnline ? 'TRANSMITTED' : 'QUEUED_OFFLINE',
      latitude: coords.latitude,
      longitude: coords.longitude,
      reason,
      activatedAt: now,
      transmittedAt: isOnline ? now : undefined,
      source: 'WEB',
      syncState: isOnline ? 'SYNCED' : 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    this._currentSos.set(event);
    this._sosHistory.update((list) => [event, ...list]);

    this.alertsService.triggerAlert({
      type: 'EMERGENCY_SOS',
      severity: 'CRITICAL',
      status: 'ACTIVE',
      title: 'SOS D’URGENCE ACTIVÉ',
      message: isOnline
        ? 'Signal SOS transmis au QG Star Command. Restez visible et économisez vos ressources.'
        : 'Hors ligne : SOS activé localement et placé en file d attente de transmission.',
      recommendedAction:
        'Chercher l ombre, rationner l eau, rester près du camp ou de QrX16.',
      sourceLabel: 'Bouton SOS Cockpit (simulé)',
      source: 'WEB',
      syncState: isOnline ? 'SYNCED' : 'PENDING',
    });
  }

  /** Bouton de démo : simule la transmission réseau lorsque la connexion revient. */
  simulateTransmit(): void {
    const current = this._currentSos();
    if (!current || current.sosState === 'TRANSMITTED' || current.sosState === 'ACKNOWLEDGED') {
      return;
    }
    const now = new Date().toISOString();
    const updated: EmergencyEvent = {
      ...current,
      sosState: 'TRANSMITTED',
      transmittedAt: now,
      syncState: 'SYNCED',
      updatedAt: now,
    };
    this._currentSos.set(updated);
    this.updateHistoryItem(updated);
  }

  /** Bouton de démo : simule l'acquittement par le QG Star Command. */
  simulateAcknowledge(operatorName = 'QG Star Command (Karim M.)'): void {
    const current = this._currentSos();
    if (!current) return;
    const now = new Date().toISOString();
    const updated: EmergencyEvent = {
      ...current,
      sosState: 'ACKNOWLEDGED',
      transmittedAt: current.transmittedAt ?? now,
      acknowledgedAt: now,
      acknowledgedBy: operatorName,
      syncState: 'SYNCED',
      updatedAt: now,
    };
    this._currentSos.set(updated);
    this.updateHistoryItem(updated);
  }

  resetSos(): void {
    this._currentSos.set(null);
  }

  private updateHistoryItem(updated: EmergencyEvent): void {
    this._sosHistory.update((list) =>
      list.map((item) => (item.id === updated.id ? updated : item))
    );
  }

  private generateUuid(): string {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID();
    }
    return `sos-${Date.now()}`;
  }
}
