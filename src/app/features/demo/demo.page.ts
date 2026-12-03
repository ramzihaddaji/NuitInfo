import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DemoScenario, ScenarioService } from '../../core/services/mock/scenario.service';
import { DataStateBadgeComponent, SectionHeaderComponent } from '../../shared/components';

@Component({
  selector: 'app-demo-page',
  standalone: true,
  imports: [SectionHeaderComponent, DataStateBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-section-header
      title="Panneau de scénarios de démo (ADMIN)"
      subtitle="Pilote le SimulationStore avec des séquences temporisées visibles sur tout le cockpit"
    >
      <div class="flex items-center gap-2">
        <app-data-state-badge state="SIMULATED" />
        <button
          type="button"
          (click)="scenarioService.togglePause()"
          class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-xs font-semibold cursor-pointer"
        >
          {{ scenarioService.paused() ? 'Reprendre' : 'Pause' }}
        </button>
        <button
          type="button"
          (click)="scenarioService.resetDemo()"
          class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--critical)] text-white text-xs font-semibold border-0 cursor-pointer"
        >
          Reset
        </button>
      </div>
    </app-section-header>

    <!-- Vitesse -->
    <div class="cockpit-card p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
      <div class="text-sm font-semibold text-[var(--text)]">
        Scénario actif : {{ scenarioService.runningScenario() ?? 'Aucun' }}
      </div>
      <div class="flex items-center gap-2">
        <span class="text-xs text-[var(--text-muted)]">Vitesse :</span>
        @for (spd of [1, 5, 10]; track spd) {
          <button
            type="button"
            (click)="scenarioService.speed.set($any(spd))"
            class="touch-target px-3 rounded-[var(--radius-sm)] text-xs font-mono-num font-bold border cursor-pointer"
            [class]="
              scenarioService.speed() === spd
                ? 'bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]'
                : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border-strong)]'
            "
          >
            ×{{ spd }}
          </button>
        }
      </div>
    </div>

    <!-- Cartes des 6 scénarios -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
      @for (sc of scenarios(); track sc.id) {
        <article class="cockpit-card p-4 flex flex-col justify-between gap-3">
          <div>
            <h3 class="font-display text-lg font-bold m-0 text-[var(--text)]">{{ sc.name }}</h3>
            <p class="text-xs text-[var(--text-muted)] mt-1 mb-0">{{ sc.description }}</p>
          </div>
          <button
            type="button"
            (click)="scenarioService.runScenario(sc)"
            class="touch-target w-full rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold border-0 cursor-pointer"
          >
            Lancer le scénario
          </button>
        </article>
      }
    </div>

    <!-- Journal des événements -->
    <section class="cockpit-card p-4">
      <h3 class="font-display text-base font-bold mt-0 mb-2 text-[var(--text)]">
        Journal des événements déclenchés
      </h3>
      <div class="max-h-52 overflow-y-auto font-mono-num text-xs flex flex-col gap-1 text-[var(--text-muted)]">
        @for (line of scenarioService.eventLog(); track $index) {
          <div>{{ line }}</div>
        } @empty {
          <div>Aucun événement enregistré.</div>
        }
      </div>
    </section>
  `,
})
export class DemoPage implements OnInit {
  protected readonly scenarioService = inject(ScenarioService);
  protected readonly scenarios = signal<DemoScenario[]>([]);

  async ngOnInit(): Promise<void> {
    this.scenarios.set(await this.scenarioService.loadScenarios());
  }
}
