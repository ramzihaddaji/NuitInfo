import { Injectable, computed, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { ROBOT_4X4_NAME, ROBOT_SENSOR_NAME } from '../../constants/robots.constants';
import {
  AssistanceMessage,
  ConnectivityState,
  GeoPosition,
  HealthMeasurement,
  Outing,
  PlannedTask,
  ResourceItem,
  RobotStatus,
  RobotTelemetry,
  VigilanceScore,
} from '../../models';

export interface HealthThresholds {
  maxHeartRateBpm: number;
  maxBodyTempC: number;
  minHydrationPct: number;
}

export interface VigilanceWeights {
  reaction: number;
  activity: number;
  gait: number;
  alertResponsiveness: number;
  physiology: number;
}

export interface WaterFormulaConfig {
  baseRateLPerHour: number;
  hotBonusLPerHour: number;
  hotThresholdC: number;
}

export type Qrx16AssistanceState = 'IDLE' | 'SENT_LOCAL' | 'PENDING' | 'ACCEPTED';

/**
 * Source de vérité unique (en signals) pour l'état simulé de l'expédition.
 * Tous les services mock lisent et écrivent dans ce store.
 */
@Injectable({ providedIn: 'root' })
export class SimulationStore {
  readonly expeditionName = signal('Expédition Namib — Secteur Naukluft');
  readonly sector = signal('Dunes Sossusvlei / Naukluft');
  readonly dayNumber = signal(4);
  readonly connectivity = signal<ConnectivityState>('ONLINE');
  readonly lastSyncAt = signal(this.formatTime(new Date()));

  // Météo camp (utilisée par les règles et le widget avant/avec Open-Meteo)
  readonly ambientTempC = signal(43.2);
  readonly windKmh = signal(24);
  readonly gust3hKmh = signal(38);
  readonly humidityPct = signal(14);
  readonly uvIndex = signal(10);

  // Positions GPS (Namib ≈ -24.7, 15.3)
  readonly positions = signal<GeoPosition[]>(this.createInitialPositions());
  readonly locationHistory = signal<GeoPosition[]>(this.createInitialLocationHistory());
  readonly lastExplorerFixAt = signal<string>(new Date().toISOString());
  readonly gpsStaleThresholdMinutes = signal<number>(15);

  // Santé (source mobile simulée + rapports manuels)
  readonly healthMeasurements = signal<HealthMeasurement[]>(this.createInitialHealth());
  readonly healthThresholds = signal<HealthThresholds>({
    maxHeartRateBpm: 135,
    maxBodyTempC: 38.5,
    minHydrationPct: 55,
  });

  // Vigilance (calculée côté mobile, simulée ici)
  readonly vigilanceScores = signal<VigilanceScore[]>(this.createInitialVigilance());
  readonly vigilanceBaseline3Days = signal<number>(76);
  readonly vigilanceWeights = signal<VigilanceWeights>({
    reaction: 35,
    activity: 25,
    gait: 15,
    alertResponsiveness: 15,
    physiology: 10,
  });
  readonly vigilanceStaleMinutes = signal<number>(5);
  readonly lastVigilanceReceivedAt = signal<string>(new Date().toISOString());

  // Ressources
  readonly resources = signal<ResourceItem[]>(this.createInitialResources());
  readonly waterFormula = signal<WaterFormulaConfig>({
    baseRateLPerHour: 0.5,
    hotBonusLPerHour: 0.25,
    hotThresholdC: 40,
  });

  // Robots
  readonly robots = signal<RobotStatus[]>(this.createInitialRobots());
  readonly robotTelemetry = signal<RobotTelemetry[]>(this.createInitialRobotTelemetry());
  readonly ch2019SnakeDetected = signal<boolean>(false);
  readonly qrx16AssistanceState = signal<Qrx16AssistanceState>('IDLE');

  // Sorties & Tâches
  readonly outings = signal<Outing[]>(this.createInitialOutings());
  readonly tasks = signal<PlannedTask[]>(this.createInitialTasks());

  // Messagerie QG
  readonly assistanceMessages = signal<AssistanceMessage[]>(this.createInitialMessages());

  // Tick de simulation (uniquement actif en mode mock)
  readonly tickEnabled = signal<boolean>(environment.useMocks);
  readonly tickIntervalMs = signal<number>(6000);
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private onTickCallback: (() => void) | null = null;

  readonly latestHealth = computed(() => this.healthMeasurements()[0] ?? null);
  readonly latestVigilance = computed(() => this.vigilanceScores()[0] ?? null);
  readonly waterResource = computed(
    () => this.resources().find((r) => r.category === 'WATER') ?? null
  );

  readonly waterHoursLeft = computed(() => {
    const water = this.waterResource();
    if (!water || water.dailyConsumption <= 0) return 99;
    const hourlyRate = water.dailyConsumption / 24;
    return Number((water.quantity / hourlyRate).toFixed(1));
  });

  readonly overdueTasksCount = computed(
    () => this.tasks().filter((t) => t.status === 'EN_RETARD').length
  );

  readonly gpsLostMinutes = computed(() => {
    const diffMs = Date.now() - new Date(this.lastExplorerFixAt()).getTime();
    return Math.max(0, Math.floor(diffMs / 60_000));
  });

  registerTickListener(cb: () => void): void {
    this.onTickCallback = cb;
    if (environment.useMocks) {
      this.startTick();
    }
  }

  startTick(): void {
    this.stopTick();
    if (!environment.useMocks || !this.tickEnabled()) return;
    this.tickTimer = setInterval(() => {
      if (this.tickEnabled()) {
        this.applyRealisticDrift();
        this.onTickCallback?.();
      }
    }, this.tickIntervalMs());
  }

  stopTick(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  setTickEnabled(enabled: boolean): void {
    this.tickEnabled.set(enabled);
    if (enabled) {
      this.startTick();
    } else {
      this.stopTick();
    }
  }

  buildRuleContext(): Record<string, unknown> {
    const health = this.latestHealth();
    const qrx16 = this.robots().find((r) => r.robotName === ROBOT_4X4_NAME);
    const ch2019 = this.robots().find((r) => r.robotName === ROBOT_SENSOR_NAME);
    const vig = this.latestVigilance();

    return {
      physio: {
        bodyTemp: health?.bodyTempC ?? 37.0,
        heartRate: health?.heartRateBpm ?? 85,
      },
      camp: {
        temp: this.ambientTempC(),
      },
      robots: {
        qrx16: { battery: qrx16?.batteryPct ?? 100 },
        ch2019: {
          battery: ch2019?.batteryPct ?? 100,
          snakeDetected: this.ch2019SnakeDetected(),
        },
      },
      weather: {
        gust3h: this.gust3hKmh(),
      },
      resources: {
        waterHoursLeft: this.waterHoursLeft(),
      },
      mobile: {
        vigilanceScore: vig?.score ?? 80,
        gpsLostMinutes: this.gpsLostMinutes(),
      },
      tasks: {
        overdueCount: this.overdueTasksCount(),
      },
    };
  }

  resetAll(): void {
    this.connectivity.set('ONLINE');
    this.ambientTempC.set(43.2);
    this.windKmh.set(24);
    this.gust3hKmh.set(38);
    this.humidityPct.set(14);
    this.ch2019SnakeDetected.set(false);
    this.qrx16AssistanceState.set('IDLE');
    this.positions.set(this.createInitialPositions());
    this.locationHistory.set(this.createInitialLocationHistory());
    this.lastExplorerFixAt.set(new Date().toISOString());
    this.healthMeasurements.set(this.createInitialHealth());
    this.vigilanceScores.set(this.createInitialVigilance());
    this.lastVigilanceReceivedAt.set(new Date().toISOString());
    this.resources.set(this.createInitialResources());
    this.robots.set(this.createInitialRobots());
    this.tasks.set(this.createInitialTasks());
    this.outings.set(this.createInitialOutings());
  }

  private applyRealisticDrift(): void {
    const now = new Date();
    const iso = now.toISOString();

    // Dérive température selon l'heure
    const tempDelta = (Math.random() - 0.48) * 0.4;
    this.ambientTempC.update((t) => Number(Math.max(6, Math.min(52, t + tempDelta)).toFixed(1)));

    // Consommation lente de l'eau
    this.resources.update((list) =>
      list.map((r) =>
        r.category === 'WATER'
          ? { ...r, quantity: Number(Math.max(0, r.quantity - 0.03).toFixed(2)), updatedAt: iso }
          : r
      )
    );

    // Batterie robots
    this.robots.update((list) =>
      list.map((bot) => ({
        ...bot,
        batteryPct: Math.max(5, Number((bot.batteryPct - 0.15).toFixed(1))),
        lastCommunicationAt: iso,
        updatedAt: iso,
      }))
    );

    // Déplacement léger GPS explorateur
    this.positions.update((list) =>
      list.map((pos) => {
        if (pos.entityType !== 'EXPLORER') return pos;
        const nextLat = Number((pos.latitude + (Math.random() - 0.5) * 0.0004).toFixed(5));
        const nextLng = Number((pos.longitude + (Math.random() - 0.5) * 0.0004).toFixed(5));
        return { ...pos, latitude: nextLat, longitude: nextLng, recordedAt: iso, updatedAt: iso };
      })
    );
    this.lastExplorerFixAt.set(iso);

    if (this.connectivity() === 'ONLINE') {
      this.lastSyncAt.set(this.formatTime(now));
    }
  }

  private formatTime(d: Date): string {
    return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(d);
  }

  private createInitialPositions(): GeoPosition[] {
    const now = new Date().toISOString();
    return [
      {
        id: 'pos-camp',
        entityId: 'camp-01',
        entityType: 'BASE_CAMP',
        label: 'Camp de base Naukluft',
        latitude: -24.715,
        longitude: 15.302,
        altitudeM: 640,
        accuracyM: 2,
        recordedAt: now,
        createdAt: now,
        updatedAt: now,
        source: 'WEB',
        syncState: 'SYNCED',
      },
      {
        id: 'pos-explorer',
        entityId: 'exp-01',
        entityType: 'EXPLORER',
        label: 'Explorateur (Mobile simulé)',
        latitude: -24.706,
        longitude: 15.311,
        altitudeM: 658,
        accuracyM: 5,
        speedKmh: 3.4,
        recordedAt: now,
        createdAt: now,
        updatedAt: now,
        source: 'MOBILE',
        syncState: 'SYNCED',
      },
      {
        id: 'pos-qrx16',
        entityId: 'robot-qrx16',
        entityType: 'ROBOT_4X4',
        label: `${ROBOT_4X4_NAME} (4x4 Transport)`,
        latitude: -24.711,
        longitude: 15.306,
        altitudeM: 645,
        accuracyM: 3,
        speedKmh: 0,
        recordedAt: now,
        createdAt: now,
        updatedAt: now,
        source: 'ROBOT',
        syncState: 'SYNCED',
      },
      {
        id: 'pos-ch2019',
        entityId: 'robot-ch2019',
        entityType: 'ROBOT_SENSOR',
        label: `${ROBOT_SENSOR_NAME} (Capteurs)`,
        latitude: -24.701,
        longitude: 15.316,
        altitudeM: 672,
        accuracyM: 4,
        speedKmh: 1.8,
        recordedAt: now,
        createdAt: now,
        updatedAt: now,
        source: 'ROBOT',
        syncState: 'SYNCED',
      },
    ];
  }

  private createInitialLocationHistory(): GeoPosition[] {
    const base = Date.now();
    const coords = [
      [-24.715, 15.302],
      [-24.713, 15.305],
      [-24.710, 15.307],
      [-24.708, 15.309],
      [-24.706, 15.311],
    ];
    return coords.map(([lat, lng], idx) => {
      const ts = new Date(base - (coords.length - idx) * 20 * 60_000).toISOString();
      return {
        id: `hist-${idx}`,
        entityId: 'exp-01',
        entityType: 'EXPLORER',
        label: 'Trace Explorateur',
        latitude: lat,
        longitude: lng,
        accuracyM: 6,
        recordedAt: ts,
        createdAt: ts,
        updatedAt: ts,
        source: 'MOBILE',
        syncState: 'SYNCED',
      };
    });
  }

  private createInitialHealth(): HealthMeasurement[] {
    const base = Date.now();
    const hrs = [82, 86, 94, 102, 98, 96];
    const temps = [36.8, 37.0, 37.3, 37.6, 37.4, 37.3];
    return hrs
      .map((hr, idx) => {
        const ts = new Date(base - (hrs.length - 1 - idx) * 60 * 60_000).toISOString();
        return {
          id: `hlth-${idx}`,
          heartRateBpm: hr,
          bodyTempC: temps[idx],
          activityLevel: hr > 100 ? 'HIGH' : hr > 88 ? 'MODERATE' : 'REST',
          hydrationEstimatePct: 72 - idx * 2,
          fatigueLevel: 2,
          recordedAt: ts,
          createdAt: ts,
          updatedAt: ts,
          source: 'MOBILE',
          syncState: 'SYNCED',
        } as HealthMeasurement;
      })
      .reverse();
  }

  private createInitialVigilance(): VigilanceScore[] {
    const base = Date.now();
    const scores = [78, 76, 74, 71, 68, 65];
    return scores
      .map((s, idx) => {
        const ts = new Date(base - (scores.length - 1 - idx) * 45 * 60_000).toISOString();
        return {
          id: `vig-${idx}`,
          score: s,
          components: {
            reaction: s + 4,
            activity: s - 3,
            gait: s + 2,
            alertResponsiveness: s + 6,
            physiology: s - 4,
          },
          timestamp: ts,
          immobilityDetected: false,
          sourceLabel: 'Source : application mobile (simulée)',
          originSource: 'MOBILE',
          createdAt: ts,
          updatedAt: ts,
          source: 'SIMULATED',
          syncState: 'SYNCED',
        } as VigilanceScore;
      })
      .reverse();
  }

  private createInitialResources(): ResourceItem[] {
    const now = new Date().toISOString();
    return [
      {
        id: 'res-water',
        name: 'Eau potable (camp + réserve)',
        category: 'WATER',
        quantity: 14.5,
        maxQuantity: 40,
        minThreshold: 8,
        unit: 'L',
        dailyConsumption: 6.5,
        assumptionNote: 'Hypothèse : 6,5 L/jour (chaleur > 40 °C)',
        createdAt: now,
        updatedAt: now,
        source: 'SIMULATED',
        syncState: 'SYNCED',
      },
      {
        id: 'res-food',
        name: 'Rations lyophilisées',
        category: 'FOOD',
        quantity: 12,
        maxQuantity: 20,
        minThreshold: 4,
        unit: 'jours',
        dailyConsumption: 1,
        assumptionNote: 'Hypothèse : 1 ration complète (2800 kcal)/jour',
        createdAt: now,
        updatedAt: now,
        source: 'SIMULATED',
        syncState: 'SYNCED',
      },
      {
        id: 'res-energy',
        name: 'Station solaire camp',
        category: 'ENERGY',
        quantity: 82,
        maxQuantity: 100,
        minThreshold: 25,
        unit: '%',
        dailyConsumption: 35,
        assumptionNote: 'Recharge diurne estimée +45 %/jour',
        createdAt: now,
        updatedAt: now,
        source: 'SIMULATED',
        syncState: 'SYNCED',
      },
      {
        id: 'res-battery',
        name: 'Batteries auxiliaires (radio/GPS)',
        category: 'BATTERY',
        quantity: 68,
        maxQuantity: 100,
        minThreshold: 20,
        unit: '%',
        dailyConsumption: 22,
        assumptionNote: 'Hypothèse : 22 %/jour en usage continu',
        createdAt: now,
        updatedAt: now,
        source: 'SIMULATED',
        syncState: 'SYNCED',
      },
      {
        id: 'res-medical',
        name: 'Trousse premiers secours',
        category: 'MEDICAL',
        quantity: 90,
        maxQuantity: 100,
        minThreshold: 40,
        unit: '%',
        dailyConsumption: 2,
        assumptionNote: 'Vérification visuelle requise avant sortie',
        createdAt: now,
        updatedAt: now,
        source: 'SIMULATED',
        syncState: 'SYNCED',
      },
      {
        id: 'res-equip',
        name: 'Équipement protection / abri',
        category: 'EQUIPMENT',
        quantity: 100,
        maxQuantity: 100,
        minThreshold: 50,
        unit: '%',
        dailyConsumption: 0,
        assumptionNote: 'Contrôle matériel complet',
        createdAt: now,
        updatedAt: now,
        source: 'SIMULATED',
        syncState: 'SYNCED',
      },
    ];
  }

  private createInitialRobots(): RobotStatus[] {
    const now = new Date().toISOString();
    return [
      {
        id: 'rob-qrx16',
        robotName: ROBOT_4X4_NAME,
        role: '4x4 de transport lourd & relais',
        batteryPct: 74,
        operationalStatus: 'NOMINAL',
        lastCommunicationAt: now,
        availableSensors: ['GPS différentiel', 'Odométrie 4x4', 'Charge utile 120 kg', 'Relais UHF'],
        warnings: [],
        createdAt: now,
        updatedAt: now,
        source: 'ROBOT',
        syncState: 'SYNCED',
      },
      {
        id: 'rob-ch2019',
        robotName: ROBOT_SENSOR_NAME,
        role: 'Robot léger d’éclaireur à capteurs',
        batteryPct: 58,
        operationalStatus: 'WARNING',
        lastCommunicationAt: now,
        availableSensors: ['Température sol/air', 'Anémomètre', 'Caméra thermique (optionnelle)'],
        warnings: ['Atténuation signal derrière crête Nord (420 m)'],
        snakeDetectionNote:
          'La détection de serpents dépend exclusivement des capteurs réellement installés (thermique/optique).',
        createdAt: now,
        updatedAt: now,
        source: 'ROBOT',
        syncState: 'SYNCED',
      },
    ];
  }

  private createInitialRobotTelemetry(): RobotTelemetry[] {
    const now = new Date().toISOString();
    return [
      {
        id: 'tel-qrx16',
        robotName: ROBOT_4X4_NAME,
        batteryPct: 74,
        speedKmh: 0,
        internalTempC: 39,
        signalStrengthPct: 92,
        sector: 'Camp avancé',
        recordedAt: now,
        createdAt: now,
        updatedAt: now,
        source: 'ROBOT',
        syncState: 'SYNCED',
      },
      {
        id: 'tel-ch2019',
        robotName: ROBOT_SENSOR_NAME,
        batteryPct: 58,
        speedKmh: 1.8,
        internalTempC: 44,
        signalStrengthPct: 68,
        sector: 'Secteur B (Crête Nord)',
        snakeAlertDetected: false,
        recordedAt: now,
        createdAt: now,
        updatedAt: now,
        source: 'ROBOT',
        syncState: 'SYNCED',
      },
    ];
  }

  private createInitialOutings(): Outing[] {
    const yesterday = new Date(Date.now() - 24 * 3600_000).toISOString();
    return [
      {
        id: 'out-1',
        title: 'Relevé géologique Dune 45',
        durationHours: 3,
        difficulty: 'MODERATE',
        mode: 'WITH_QRX16',
        expectedTempC: 39,
        status: 'COMPLETED',
        packItems: [],
        equipmentReady: true,
        blockingIssues: [],
        startedAt: yesterday,
        createdAt: yesterday,
        updatedAt: yesterday,
        source: 'WEB',
        syncState: 'SYNCED',
      },
    ];
  }

  private createInitialTasks(): PlannedTask[] {
    const now = new Date().toISOString();
    const soon = new Date(Date.now() + 2 * 3600_000).toISOString();
    const overdue = new Date(Date.now() - 90 * 60_000).toISOString();
    return [
      {
        id: 'tsk-1',
        title: 'Bilan de santé & hydratation',
        category: 'SANTE',
        recurrence: 'DAILY',
        dueAt: soon,
        status: 'FAIT',
        priority: 'HIGH',
        steps: [
          { id: 's1', label: 'Vérifier fréquence cardiaque au repos', done: true },
          { id: 's2', label: 'Boire 500 ml avec électrolytes', done: true },
        ],
        completedAt: now,
        createdAt: now,
        updatedAt: now,
        source: 'WEB',
        syncState: 'SYNCED',
      },
      {
        id: 'tsk-2',
        title: 'Nettoyage des panneaux solaires',
        category: 'ENERGIE',
        recurrence: 'DAILY',
        dueAt: overdue,
        status: 'EN_RETARD',
        priority: 'HIGH',
        steps: [
          { id: 's3', label: 'Dépoussiérer les 4 modules photovoltaïques', done: false },
          { id: 's4', label: 'Vérifier le rendement régulateur', done: false },
        ],
        createdAt: now,
        updatedAt: now,
        source: 'WEB',
        syncState: 'LOCAL',
      },
      {
        id: 'tsk-3',
        title: 'Entretien des éoliennes',
        category: 'ENERGIE',
        recurrence: 'WEEKLY',
        dueAt: soon,
        status: 'A_FAIRE',
        priority: 'MEDIUM',
        steps: [
          { id: 's5', label: 'Inspecter pales et haubans avant rafales', done: false },
        ],
        createdAt: now,
        updatedAt: now,
        source: 'WEB',
        syncState: 'SYNCED',
      },
      {
        id: 'tsk-4',
        title: `Entretien des robots (${ROBOT_4X4_NAME} & ${ROBOT_SENSOR_NAME})`,
        category: 'ROBOTS',
        recurrence: 'DAILY',
        dueAt: soon,
        status: 'A_FAIRE',
        priority: 'HIGH',
        steps: [
          { id: 's6', label: 'Nettoyer filtres sable et optiques capteurs', done: false },
          { id: 's7', label: 'Contrôler connectique charge rapide', done: false },
        ],
        createdAt: now,
        updatedAt: now,
        source: 'WEB',
        syncState: 'SYNCED',
      },
      {
        id: 'tsk-5',
        title: 'Contrôle du camp (ancrage & réserves)',
        category: 'CAMP',
        recurrence: 'DAILY',
        dueAt: soon,
        status: 'A_FAIRE',
        priority: 'MEDIUM',
        steps: [
          { id: 's8', label: 'Vérifier sardines et toile d’ombrage', done: false },
          { id: 's9', label: 'Relever niveau cuve eau potable', done: false },
        ],
        createdAt: now,
        updatedAt: now,
        source: 'WEB',
        syncState: 'SYNCED',
      },
    ];
  }

  private createInitialMessages(): AssistanceMessage[] {
    const earlier = new Date(Date.now() - 40 * 60_000).toISOString();
    return [
      {
        id: 'msg-1',
        senderRole: 'REMOTE_OPERATOR',
        senderName: 'Karim Mansouri (QG Star Command)',
        content: 'Bonjour Amira, liaison satellite nominale. Température prévue > 44 °C cet après-midi, privilégier le camp entre 12h et 16h.',
        deliveryState: 'DELIVERED',
        sentAt: earlier,
        createdAt: earlier,
        updatedAt: earlier,
        source: 'WEB',
        syncState: 'SYNCED',
      },
    ];
  }
}
