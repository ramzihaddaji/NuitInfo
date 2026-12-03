import { Injectable, computed, inject, signal } from '@angular/core';
import { AlertsApi } from '../../api/api-tokens';
import { ROBOT_4X4_NAME, ROBOT_SENSOR_NAME } from '../../constants/robots.constants';
import { Alert, AlertRule, AlertSeverity, AlertSettings } from '../../models';
import { AlertRuleEngineService } from '../alert-rule-engine.service';
import { AlertSoundService } from '../alert-sound.service';

const SEVERITY_RANK: Record<AlertSeverity, number> = {
  CRITICAL: 3,
  WARNING: 2,
  INFO: 1,
};

@Injectable({ providedIn: 'root' })
export class MockAlertsService implements AlertsApi {
  private readonly ruleEngine = inject(AlertRuleEngineService);
  private readonly soundService = inject(AlertSoundService);

  private readonly _settings = signal<AlertSettings>({
    soundEnabled: true,
    volume: 0.7,
    antiRepeatMinutes: 10,
    browserNotificationsEnabled: false,
  });

  private readonly _alerts = signal<Alert[]>([
    {
      id: '11111111-1111-4111-8111-111111111101',
      ruleId: 'storm',
      type: 'TEMPERATURE_ALERT',
      severity: 'WARNING',
      status: 'ACTIVE',
      title: 'Chaleur extrême secteur Sud',
      message:
        'Risque thermique élevé : température prévue > 43 °C. Hydratation renforcée et ombre recommandées.',
      recommendedAction: 'Limiter l effort physique entre 12h et 16h et boire 0,5 L/h.',
      sourceLabel: `Capteur météo ${ROBOT_SENSOR_NAME} (simulé)`,
      source: 'SIMULATED',
      syncState: 'SYNCED',
      createdAt: new Date(Date.now() - 25 * 60_000).toISOString(),
      updatedAt: new Date(Date.now() - 25 * 60_000).toISOString(),
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      ruleId: 'dehydration',
      type: 'WATER_ALERT',
      severity: 'WARNING',
      status: 'ACTIVE',
      title: 'Réserve eau camp avancé à 38 %',
      message:
        'Risque de baisse hydrique : autonomie estimée à 7 h au rythme actuel (indicatif).',
      recommendedAction: `Planifier un ravitaillement via ${ROBOT_4X4_NAME} avant demain 09:00.`,
      sourceLabel: 'Suivi ressources (simulé)',
      source: 'SIMULATED',
      syncState: 'LOCAL',
      createdAt: new Date(Date.now() - 65 * 60_000).toISOString(),
      updatedAt: new Date(Date.now() - 65 * 60_000).toISOString(),
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      type: 'ROBOT_ALERT',
      severity: 'INFO',
      status: 'ACKNOWLEDGED',
      title: `${ROBOT_SENSOR_NAME} : atténuation signal`,
      message: 'Liaison intermittente derrière la crête Nord (420 m).',
      recommendedAction: 'Relais radio nominal via camp de base.',
      sourceLabel: `Télémétrie ${ROBOT_SENSOR_NAME} (simulée)`,
      source: 'ROBOT',
      syncState: 'SYNCED',
      createdAt: new Date(Date.now() - 120 * 60_000).toISOString(),
      updatedAt: new Date(Date.now() - 90 * 60_000).toISOString(),
      acknowledgedAt: new Date(Date.now() - 90 * 60_000).toISOString(),
    },
  ]);

  private cachedRules: AlertRule[] | null = null;

  readonly alerts = computed(() =>
    [...this._alerts()].sort((a, b) => {
      const sevDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
      if (sevDiff !== 0) return sevDiff;
      return b.createdAt.localeCompare(a.createdAt);
    })
  );

  readonly activeAlerts = computed(() =>
    this.alerts().filter((a) => a.status === 'ACTIVE')
  );

  readonly criticalUnacknowledged = computed(
    () =>
      this.alerts().find(
        (a) => a.severity === 'CRITICAL' && a.status === 'ACTIVE'
      ) ?? null
  );

  readonly settings = this._settings.asReadonly();

  acknowledgeAlert(id: string): void {
    const now = new Date().toISOString();
    this._alerts.update((list) =>
      list.map((a) =>
        a.id === id && a.status === 'ACTIVE'
          ? { ...a, status: 'ACKNOWLEDGED', acknowledgedAt: now, updatedAt: now }
          : a
      )
    );
  }

  resolveAlert(id: string): void {
    const now = new Date().toISOString();
    this._alerts.update((list) =>
      list.map((a) =>
        a.id === id
          ? {
              ...a,
              status: 'RESOLVED',
              acknowledgedAt: a.acknowledgedAt ?? now,
              resolvedAt: now,
              updatedAt: now,
            }
          : a
      )
    );
  }

  triggerAlert(input: Omit<Alert, 'id' | 'createdAt' | 'updatedAt'>): void {
    const now = new Date().toISOString();
    const created: Alert = {
      ...input,
      id: this.generateUuid(),
      createdAt: now,
      updatedAt: now,
    };
    this._alerts.update((list) => [created, ...list]);

    const cfg = this._settings();
    if (cfg.soundEnabled) {
      void this.soundService.playAlertBeep(created.severity, cfg.volume);
    }
    if (cfg.browserNotificationsEnabled) {
      this.soundService.sendBrowserNotification(
        `[${created.severity}] ${created.title}`,
        created.message
      );
    }
  }

  updateSettings(patch: Partial<AlertSettings>): void {
    this._settings.update((prev) => ({ ...prev, ...patch }));
  }

  async getRules(): Promise<AlertRule[]> {
    if (this.cachedRules) return this.cachedRules;
    try {
      const res = await fetch('/assets/alert-rules.json');
      if (res.ok) {
        this.cachedRules = (await res.json()) as AlertRule[];
        return this.cachedRules;
      }
    } catch {
      // Fallback hors ligne
    }
    return [];
  }

  async evaluateTelemetry(context: Record<string, unknown>): Promise<AlertRule[]> {
    const rules = await this.getRules();
    const triggered = this.ruleEngine.evaluateRules(
      rules,
      context,
      this._settings().antiRepeatMinutes
    );

    for (const rule of triggered) {
      this.triggerAlert({
        ruleId: rule.id,
        type: rule.type,
        severity: rule.level,
        status: 'ACTIVE',
        title: rule.title,
        message: rule.message,
        recommendedAction: rule.recommendedAction,
        sourceLabel: 'Moteur de règles (simulé)',
        source: 'SIMULATED',
        syncState: 'LOCAL',
      });
    }
    return triggered;
  }

  private generateUuid(): string {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID();
    }
    return `alt-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  }
}
