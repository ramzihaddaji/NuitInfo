import { Injectable, inject, signal } from '@angular/core';
import { AlertRuleEngineService } from '../alert-rule-engine.service';
import { MockAlertsService } from './mock-alerts.service';
import { MockEmergencyService } from './mock-emergency.service';
import { MockVigilanceService } from './mock-vigilance.service';
import { SimulationStore } from './simulation.store';

export interface ScenarioStep {
  delayMs: number;
  action: string;
  label: string;
}

export interface DemoScenario {
  id: string;
  name: string;
  description: string;
  steps: ScenarioStep[];
}

@Injectable({ providedIn: 'root' })
export class ScenarioService {
  private readonly store = inject(SimulationStore);
  private readonly alertsService = inject(MockAlertsService);
  private readonly ruleEngine = inject(AlertRuleEngineService);
  private readonly emergencyService = inject(MockEmergencyService);
  private readonly vigilanceService = inject(MockVigilanceService);

  readonly demoModeActive = signal(false);
  readonly runningScenario = signal<string | null>(null);
  readonly paused = signal(false);
  readonly speed = signal<1 | 5 | 10>(1);
  readonly eventLog = signal<string[]>([]);

  private timers: Array<ReturnType<typeof setTimeout>> = [];

  async loadScenarios(): Promise<DemoScenario[]> {
    try {
      const res = await fetch('/assets/scenarios/scenarios.json');
      if (res.ok) return (await res.json()) as DemoScenario[];
    } catch {
      // Fallback
    }
    return [];
  }

  runScenario(scenario: DemoScenario): void {
    this.clearTimers();
    this.demoModeActive.set(true);
    this.paused.set(false);
    this.runningScenario.set(scenario.name);
    this.ruleEngine.resetCooldowns();
    this.log(`Démarrage scénario : ${scenario.name} (×${this.speed()})`);

    const factor = this.speed();
    for (const step of scenario.steps) {
      const timer = setTimeout(() => {
        if (!this.paused()) {
          this.executeAction(step.action, step.label);
        }
      }, Math.round(step.delayMs / factor));
      this.timers.push(timer);
    }
  }

  togglePause(): void {
    this.paused.update((p) => !p);
    this.log(this.paused() ? 'Scénario mis en pause.' : 'Reprise du scénario.');
  }

  resetDemo(): void {
    this.clearTimers();
    this.demoModeActive.set(false);
    this.runningScenario.set(null);
    this.paused.set(false);
    this.store.resetAll();
    this.emergencyService.resetSos();
    this.ruleEngine.resetCooldowns();
    this.log('Réinitialisation complète des données simulées.');
  }

  private executeAction(action: string, label: string): void {
    this.log(label);
    switch (action) {
      case 'RESET_NORMAL':
        this.store.resetAll();
        this.emergencyService.resetSos();
        break;
      case 'SNAKE_ON':
        this.store.ch2019SnakeDetected.set(true);
        break;
      case 'HEATWAVE_ON':
        this.store.ambientTempC.set(47.2);
        this.store.healthMeasurements.update((list) =>
          list.map((m, idx) => (idx === 0 ? { ...m, bodyTempC: 38.9 } : m))
        );
        break;
      case 'STORM_ON':
        this.store.gust3hKmh.set(74);
        break;
      case 'OFFLINE_ON':
        this.store.connectivity.set('OFFLINE');
        break;
      case 'TRIGGER_SOS_OFFLINE':
        this.emergencyService.activateSos('Scénario Démo : perte de connexion');
        break;
      case 'VIGILANCE_DROP':
        this.vigilanceService.pushSimulatedScore(32, false);
        break;
      case 'IMMOBILITY_ALERT':
        this.vigilanceService.pushSimulatedScore(28, true, 18);
        this.alertsService.triggerAlert({
          type: 'HEALTH_ALERT',
          severity: 'CRITICAL',
          status: 'ACTIVE',
          title: 'Immobilité prolongée détectée (Mobile simulé)',
          message: 'Aucune activité détectée depuis 18 min. Proposer assistance QrX16 au QG.',
          recommendedAction: 'Contacter l explorateur et proposer QrX16 si aucune réponse.',
          sourceLabel: 'Source : application mobile (simulée)',
          source: 'MOBILE',
          syncState: 'SYNCED',
        });
        break;
      case 'EVAL_RULES':
        void this.alertsService.evaluateTelemetry(this.store.buildRuleContext());
        break;
    }
  }

  private log(msg: string): void {
    const time = new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date());
    this.eventLog.update((l) => [`[${time}] ${msg}`, ...l.slice(0, 29)]);
  }

  private clearTimers(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }
}
