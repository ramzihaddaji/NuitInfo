import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { EXPEDITION_API, OUTINGS_API, TASKS_API } from '../../core/api/api-tokens';
import { ROBOT_4X4_NAME } from '../../core/constants/robots.constants';
import { extractFieldErrors } from '../../core/interceptors/error.interceptor';
import {
  Outing,
  OutingDifficulty,
  OutingMode,
  TaskCategory,
  TaskRecurrence,
} from '../../core/models';
import { generateOutingPack } from '../../core/utils/domain-helpers';
import {
  DataStateBadgeComponent,
  GaugeComponent,
  SectionHeaderComponent,
  StatusBadgeComponent,
} from '../../shared/components';

@Component({
  selector: 'app-outings-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    SectionHeaderComponent,
    GaugeComponent,
    StatusBadgeComponent,
    DataStateBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-section-header
      title="Sorties & Checklist"
      subtitle="Assistant de préparation de sortie en 3 étapes et tâches planifiées"
    >
      <div class="flex gap-2">
        <button
          type="button"
          (click)="activeTab.set('OUTING')"
          class="touch-target px-4 rounded-[var(--radius-sm)] text-xs font-semibold border cursor-pointer"
          [class]="
            activeTab() === 'OUTING'
              ? 'bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]'
              : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border-strong)]'
          "
        >
          Préparer une sortie
        </button>
        <button
          type="button"
          (click)="activeTab.set('TASKS')"
          class="touch-target px-4 rounded-[var(--radius-sm)] text-xs font-semibold border cursor-pointer"
          [class]="
            activeTab() === 'TASKS'
              ? 'bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]'
              : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border-strong)]'
          "
        >
          Tâches planifiées ({{ completionRate() }} %)
        </button>
      </div>
    </app-section-header>

    @if (activeTab() === 'OUTING') {
      <!-- Assistant 3 étapes -->
      <div class="cockpit-card p-5 mb-6">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-[var(--border)]">
          <div class="flex gap-2">
            @for (step of [1, 2, 3]; track step) {
              <button
                type="button"
                (click)="wizardStep.set(step)"
                class="touch-target px-3 rounded-[var(--radius-sm)] text-xs font-bold border cursor-pointer"
                [class]="
                  wizardStep() === step
                    ? 'bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]'
                    : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border-strong)]'
                "
              >
                Étape {{ step }}
              </button>
            }
          </div>
          <span class="text-xs text-[var(--text-muted)]">Estimation indicative</span>
        </div>

        @if (wizardStep() === 1) {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div class="flex flex-col gap-4">
              <div>
                <label for="outing-title" class="text-xs font-semibold uppercase text-[var(--text-muted)]">
                  Intitulé de la sortie
                </label>
                <input
                  id="outing-title"
                  type="text"
                  [ngModel]="outingTitle()"
                  (ngModelChange)="outingTitle.set($event)"
                  class="touch-target w-full mt-1 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm"
                />
              </div>

              <div>
                <div class="flex justify-between text-xs font-semibold uppercase text-[var(--text-muted)]">
                  <label for="outing-duration">Durée prévue</label>
                  <span class="font-mono-num text-[var(--text)]">{{ durationHours() }} h</span>
                </div>
                <input
                  id="outing-duration"
                  type="range"
                  min="1"
                  max="12"
                  step="1"
                  [ngModel]="durationHours()"
                  (ngModelChange)="durationHours.set(+$event)"
                  class="w-full mt-1 accent-[var(--primary)]"
                />
              </div>

              <div>
                <label for="outing-temp" class="text-xs font-semibold uppercase text-[var(--text-muted)]">
                  Température prévue (°C, pré-remplie météo)
                </label>
                <input
                  id="outing-temp"
                  type="number"
                  [ngModel]="expectedTempC()"
                  (ngModelChange)="expectedTempC.set(+$event)"
                  class="touch-target mt-1 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] font-mono-num text-sm w-32 block"
                />
              </div>
            </div>

            <div class="flex flex-col gap-4">
              <div>
                <div class="text-xs font-semibold uppercase text-[var(--text-muted)] mb-2">
                  Difficulté
                </div>
                <div class="grid grid-cols-3 gap-2">
                  @for (d of difficulties; track d.value) {
                    <button
                      type="button"
                      (click)="difficulty.set(d.value)"
                      class="touch-target py-3 px-2 rounded-[var(--radius-sm)] border font-semibold text-xs cursor-pointer"
                      [class]="
                        difficulty() === d.value
                          ? 'bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]'
                          : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border-strong)]'
                      "
                    >
                      {{ d.label }}
                    </button>
                  }
                </div>
              </div>

              <div>
                <div class="text-xs font-semibold uppercase text-[var(--text-muted)] mb-2">
                  Mode de déplacement
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    (click)="mode.set('ON_FOOT')"
                    class="touch-target py-2.5 px-3 rounded-[var(--radius-sm)] border font-semibold text-xs cursor-pointer"
                    [class]="
                      mode() === 'ON_FOOT'
                        ? 'bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]'
                        : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border-strong)]'
                    "
                  >
                    À pied
                  </button>
                  <button
                    type="button"
                    (click)="mode.set('WITH_QRX16')"
                    class="touch-target py-2.5 px-3 rounded-[var(--radius-sm)] border font-semibold text-xs cursor-pointer"
                    [class]="
                      mode() === 'WITH_QRX16'
                        ? 'bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]'
                        : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border-strong)]'
                    "
                  >
                    Avec {{ robot4x4 }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        } @else if (wizardStep() === 2) {
          <div>
            <div class="p-3 mb-4 rounded-[var(--radius-sm)] bg-[var(--info-bg)] border border-[var(--info)]/35 text-xs">
              <strong>Formule eau (estimation indicative) :</strong>
              <code>eau (L) = durée × (0,5 + (temp &gt; 40 ? 0,25 : 0)) × coeff (1 / 1,25 / 1,5)</code>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              @for (item of generatedPack(); track item.id) {
                <label class="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between gap-2 cursor-pointer">
                  <div>
                    <div class="text-sm font-semibold text-[var(--text)]">{{ item.label }}</div>
                    @if (item.indicativeNote) {
                      <div class="text-[11px] text-[var(--text-muted)]">{{ item.indicativeNote }}</div>
                    }
                  </div>
                  <span class="font-mono-num text-sm font-bold text-[var(--primary)]">
                    {{ item.recommendedQuantity }} {{ item.unit }}
                  </span>
                </label>
              }
            </div>
          </div>
        } @else {
          <div class="flex flex-col gap-4">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label class="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  [ngModel]="checkBatteryOk()"
                  (ngModelChange)="checkBatteryOk.set($event)"
                  class="w-4 h-4 accent-[var(--primary)]"
                />
                <span>Batterie suffisante (autonomie ≥ {{ durationHours() * 1.5 }} h)</span>
              </label>
              <label class="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  [ngModel]="checkRecentInspection()"
                  (ngModelChange)="checkRecentInspection.set($event)"
                  class="w-4 h-4 accent-[var(--primary)]"
                />
                <span>Dernier contrôle &lt; 7 jours</span>
              </label>
              <label class="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  [ngModel]="checkCablePresent()"
                  (ngModelChange)="checkCablePresent.set($event)"
                  class="w-4 h-4 accent-[var(--primary)]"
                />
                <span>Câble de charge présent</span>
              </label>
            </div>

            <div class="p-4 rounded-[var(--radius-sm)] border" [class]="blockingIssues().length === 0 ? 'bg-[var(--ok-bg)] border-[var(--ok)]' : 'bg-[var(--critical-bg)] border-[var(--critical)]'">
              <div class="flex items-center gap-2 mb-1">
                <app-status-badge
                  [status]="blockingIssues().length === 0 ? 'OK' : 'CRITICAL'"
                  [label]="blockingIssues().length === 0 ? 'PRÊT' : blockingIssues().length + ' PROBLÈME(S)'"
                />
              </div>
              @if (blockingIssues().length > 0) {
                <ul class="m-0 pl-5 text-xs text-[var(--text)]">
                  @for (issue of blockingIssues(); track issue) {
                    <li>{{ issue }}</li>
                  }
                </ul>
              } @else {
                <p class="text-xs text-[var(--text)] m-0">Tous les contrôles matériels et thermiques sont conformes.</p>
              }
            </div>

            @if (outingServerErrorEntries().length > 0) {
              <div class="p-3 rounded-[var(--radius-sm)] bg-[var(--critical-bg)] border border-[var(--critical)] text-xs text-[var(--critical)]">
                @for (entry of outingServerErrorEntries(); track entry[0]) {
                  <div><strong>{{ entry[0] }}</strong> : {{ entry[1] }}</div>
                }
              </div>
            }

            <div class="flex flex-wrap gap-3">
              <button
                type="button"
                [disabled]="blockingIssues().length > 0"
                (click)="saveAndStartOuting('IN_PROGRESS')"
                class="touch-target px-5 rounded-[var(--radius)] bg-[var(--ok)] text-white font-semibold text-sm border-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Démarrer la sortie
              </button>
              <button
                type="button"
                (click)="saveAndStartOuting('POSTPONED')"
                class="touch-target px-5 rounded-[var(--radius)] bg-[var(--warn)] text-[var(--accent-contrast)] font-semibold text-sm border-0 cursor-pointer"
              >
                Reporter la sortie {{ expectedTempC() >= 45 ? '(Recommandé)' : '' }}
              </button>
            </div>
          </div>
        }
      </div>

      <!-- Historique sorties -->
      <section class="cockpit-card p-4">
        <h3 class="font-display text-base font-bold mt-0 mb-3 text-[var(--text)]">Historique des sorties</h3>
        <div class="flex flex-col gap-2">
          @for (o of outingsApi.outings(); track o.id) {
            <div class="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <strong class="text-sm text-[var(--text)]">{{ o.title }}</strong>
                <div class="text-[var(--text-muted)]">
                  {{ o.durationHours }}h • {{ o.difficulty }} • {{ o.mode }} • {{ o.expectedTempC }} °C
                </div>
              </div>
              <div class="flex items-center gap-2">
                <app-status-badge
                  [status]="o.status === 'POSTPONED' ? 'WARNING' : 'OK'"
                  [label]="o.status"
                />
                <app-data-state-badge [state]="o.syncState" />
              </div>
            </div>
          }
        </div>
      </section>
    } @else {
      <!-- Onglet Tâches planifiées -->
      <div class="cockpit-card p-4 mb-5 flex flex-wrap items-center justify-between gap-4">
        <div class="flex-1 min-w-56">
          <app-gauge label="Taux de réalisation" [value]="completionRate()" unit="%" />
        </div>
        <div class="flex gap-2">
          @for (f of ['ALL', 'TODAY', 'OVERDUE']; track f) {
            <button
              type="button"
              (click)="taskFilter.set($any(f))"
              class="touch-target px-3 rounded-[var(--radius-sm)] text-xs font-semibold border cursor-pointer"
              [class]="
                taskFilter() === f
                  ? 'bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]'
                  : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border-strong)]'
              "
            >
              {{ f === 'ALL' ? 'Toutes' : f === 'TODAY' ? "Aujourd'hui" : 'En retard' }}
            </button>
          }
        </div>
      </div>

      <!-- Création rapide de tâche -->
      <form [formGroup]="taskForm" (ngSubmit)="createTask()" class="cockpit-card p-4 mb-5 flex flex-wrap items-end gap-3">
        <div class="flex-1 min-w-52 flex flex-col gap-1">
          <label for="new-task-title" class="text-xs font-semibold text-[var(--text-muted)]">Nouvelle tâche</label>
          <input
            id="new-task-title"
            type="text"
            formControlName="title"
            placeholder="Ex: Vérifier filtre eau potable"
            class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm"
          />
        </div>
        <div class="flex flex-col gap-1">
          <label for="new-task-cat" class="text-xs font-semibold text-[var(--text-muted)]">Catégorie</label>
          <select
            id="new-task-cat"
            formControlName="category"
            class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm"
          >
            <option value="ENERGIE">ENERGIE</option>
            <option value="SANTE">SANTE</option>
            <option value="SURVIE">SURVIE</option>
            <option value="CAMP">CAMP</option>
            <option value="ROBOTS">ROBOTS</option>
          </select>
        </div>
        <div class="flex flex-col gap-1">
          <label for="new-task-rec" class="text-xs font-semibold text-[var(--text-muted)]">Récurrence</label>
          <select
            id="new-task-rec"
            formControlName="recurrence"
            class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm"
          >
            <option value="DAILY">Quotidienne</option>
            <option value="WEEKLY">Hebdomadaire</option>
            <option value="ONCE">Ponctuelle</option>
          </select>
        </div>
        <button
          type="submit"
          [disabled]="taskForm.invalid"
          class="touch-target px-4 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold border-0 cursor-pointer"
        >
          Ajouter
        </button>
        @if (taskForm.controls.title.errors?.['server']; as serverErr) {
          <div class="w-full text-xs font-semibold text-[var(--critical)]">
            Champ title : {{ serverErr }}
          </div>
        }
      </form>

      <!-- Liste des tâches -->
      <div class="flex flex-col gap-3">
        @for (task of filteredTasks(); track task.id) {
          <article class="cockpit-card p-4 flex flex-col gap-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <app-status-badge
                  [status]="task.status === 'FAIT' ? 'OK' : task.status === 'EN_RETARD' ? 'WARNING' : 'INFO'"
                  [label]="task.status"
                />
                <span class="font-mono-num text-xs px-2 py-0.5 rounded bg-[var(--surface)]">{{ task.category }}</span>
                <h4 class="font-display text-base font-bold m-0 text-[var(--text)]">{{ task.title }}</h4>
              </div>
              <div class="flex items-center gap-2">
                <app-data-state-badge [state]="task.syncState" />
                @if (task.status !== 'FAIT') {
                  <button
                    type="button"
                    (click)="tasksApi.markCompleted(task.id, 'Validé manuellement')"
                    class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--ok)] text-white text-xs font-semibold border-0 cursor-pointer"
                  >
                    Marquer FAIT
                  </button>
                }
                <button
                  type="button"
                  (click)="tasksApi.deleteTask(task.id)"
                  class="touch-target px-2 rounded-[var(--radius-sm)] bg-[var(--surface)] text-[var(--text-muted)] border border-[var(--border)] text-xs cursor-pointer"
                  aria-label="Supprimer la tâche"
                >
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                </button>
              </div>
            </div>

            @if (task.steps.length > 0) {
              <div class="flex flex-col gap-1.5 pl-1">
                @for (step of task.steps; track step.id) {
                  <label class="flex items-center gap-2 text-xs text-[var(--text)] cursor-pointer">
                    <input
                      type="checkbox"
                      [checked]="step.done"
                      (change)="tasksApi.toggleStep(task.id, step.id)"
                      class="w-4 h-4 accent-[var(--primary)]"
                    />
                    <span [class.line-through]="step.done">{{ step.label }}</span>
                  </label>
                }
              </div>
            }
          </article>
        }
      </div>
    }
  `,
})
export class OutingsPage {
  private readonly expeditionApi = inject(EXPEDITION_API);
  protected readonly outingsApi = inject(OUTINGS_API);
  protected readonly tasksApi = inject(TASKS_API);
  private readonly fb = inject(FormBuilder);

  protected readonly robot4x4 = ROBOT_4X4_NAME;
  protected readonly activeTab = signal<'OUTING' | 'TASKS'>('OUTING');
  protected readonly wizardStep = signal<number>(1);
  protected readonly outingFieldErrors = signal<Record<string, string>>({});
  protected readonly outingServerErrorEntries = computed(() =>
    Object.entries(this.outingFieldErrors())
  );

  protected readonly outingTitle = signal('Reconnaissance secteur Nord');
  protected readonly durationHours = signal(4);
  protected readonly difficulty = signal<OutingDifficulty>('MODERATE');
  protected readonly mode = signal<OutingMode>('ON_FOOT');
  protected readonly expectedTempC = signal(this.expeditionApi.expedition().ambientTempC);

  protected readonly completionRate = computed(() => {
    const all = this.tasksApi.tasks();
    if (all.length === 0) return 100;
    const done = all.filter((t) => t.status === 'FAIT').length;
    return Math.round((done / all.length) * 100);
  });

  protected readonly checkBatteryOk = signal(true);
  protected readonly checkRecentInspection = signal(true);
  protected readonly checkCablePresent = signal(true);

  protected readonly difficulties: Array<{ value: OutingDifficulty; label: string }> = [
    { value: 'EASY', label: 'FACILE (×1)' },
    { value: 'MODERATE', label: 'MODÉRÉE (×1,25)' },
    { value: 'EXTREME', label: 'EXTRÊME (×1,5)' },
  ];

  protected readonly generatedPack = computed(() =>
    generateOutingPack(
      this.durationHours(),
      this.expectedTempC(),
      this.difficulty(),
      this.mode()
    )
  );

  protected readonly blockingIssues = computed(() => {
    const issues: string[] = [];
    if (!this.checkBatteryOk()) {
      issues.push(`Batterie insuffisante pour ${this.durationHours()} h (marge ×1,5 requise).`);
    }
    if (!this.checkRecentInspection()) {
      issues.push('Dernier contrôle matériel supérieur à 7 jours.');
    }
    if (!this.checkCablePresent()) {
      issues.push('Câble de charge absent du paquetage.');
    }
    if (this.expectedTempC() >= 45) {
      issues.push('Risque chaleur CRITICAL (≥ 45 °C) : départ bloqué, report fortement recommandé.');
    }
    return issues;
  });

  protected readonly taskFilter = signal<'ALL' | 'TODAY' | 'OVERDUE'>('ALL');

  protected readonly filteredTasks = computed(() => {
    const all = this.tasksApi.tasks();
    const f = this.taskFilter();
    if (f === 'OVERDUE') return all.filter((t) => t.status === 'EN_RETARD');
    if (f === 'TODAY') return all.filter((t) => t.recurrence === 'DAILY' || t.status === 'EN_RETARD');
    return all;
  });

  protected readonly taskForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3)]],
    category: ['CAMP' as TaskCategory, Validators.required],
    recurrence: ['DAILY' as TaskRecurrence, Validators.required],
  });

  async saveAndStartOuting(status: 'IN_PROGRESS' | 'POSTPONED'): Promise<void> {
    const now = new Date().toISOString();
    this.outingFieldErrors.set({});
    const outing: Outing = {
      id: crypto.randomUUID(),
      title: this.outingTitle() || 'Sortie terrain',
      durationHours: this.durationHours(),
      difficulty: this.difficulty(),
      mode: this.mode(),
      expectedTempC: this.expectedTempC(),
      status,
      packItems: this.generatedPack(),
      equipmentReady: this.blockingIssues().length === 0,
      blockingIssues: this.blockingIssues(),
      startedAt: status === 'IN_PROGRESS' ? now : undefined,
      createdAt: now,
      updatedAt: now,
      source: 'WEB',
      syncState: 'LOCAL',
    };
    try {
      await this.outingsApi.saveOuting(outing);
      if (status === 'IN_PROGRESS') {
        await this.outingsApi.startOuting(outing.id);
      }
      this.wizardStep.set(1);
    } catch (err: unknown) {
      this.outingFieldErrors.set(extractFieldErrors(err));
    }
  }

  async createTask(): Promise<void> {
    if (this.taskForm.invalid) return;
    const raw = this.taskForm.getRawValue();
    try {
      await this.tasksApi.addTask({
        title: raw.title,
        category: raw.category,
        recurrence: raw.recurrence,
        dueAt: new Date(Date.now() + 4 * 3600_000).toISOString(),
        status: 'A_FAIRE',
        priority: 'MEDIUM',
        steps: [],
        source: 'WEB',
        syncState: 'LOCAL',
      });
      this.taskForm.reset({ title: '', category: 'CAMP', recurrence: 'DAILY' });
    } catch (err: unknown) {
      const fieldErrors = extractFieldErrors(err);
      for (const [field, message] of Object.entries(fieldErrors)) {
        const ctrl = this.taskForm.get(field);
        if (ctrl) {
          ctrl.setErrors({ server: message });
          ctrl.markAsTouched();
        }
      }
    }
  }
}
