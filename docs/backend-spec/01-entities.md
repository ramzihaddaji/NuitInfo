# 01 — Modèle de données complet (Audit Frontend → Spring Boot / PostgreSQL)

> **Règle de preuve** : chaque fait cite son fichier et sa ligne exacte dans `src/app/`. Les propositions Java 21 / PostgreSQL / Flyway sont marquées **DÉDUIT** ou **RECOMMANDATION**.

---

## 1. Socle commun : `BaseEntity`

**FAIT** — Défini dans `src/app/core/models/common.model.ts:7-18`.

| Champ | Type TS | Type Java proposé (DÉDUIT) | Type PostgreSQL proposé (DÉDUIT) | Obligatoire | Valeur par défaut | Contrainte déduite | Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | `UUID` | `UUID` (`PRIMARY KEY`) | Oui | `UUID.randomUUID()` | Format UUID v4 (certains mocks utilisent `tsk-...` / `msg-...`, à normaliser en UUID) | `common.model.ts:9` |
| `createdAt` | `string` | `Instant` | `TIMESTAMPTZ` | Oui | `NOW()` | ISO 8601 UTC | `common.model.ts:11` |
| `updatedAt` | `string` | `Instant` | `TIMESTAMPTZ` | Oui | `NOW()` | ISO 8601 UTC | `common.model.ts:13` |
| `source` | `EntitySource` | `EntitySource` (`Enum`) | `VARCHAR(16)` | Oui | `'WEB'` | `WEB \| MOBILE \| ROBOT \| SIMULATED` | `common.model.ts:15` |
| `syncState` | `SyncState` | `SyncState` (`Enum`) | `VARCHAR(16)` | Oui | `'SYNCED'` | `LOCAL \| PENDING \| SYNCED` | `common.model.ts:17` |

**RECOMMANDATION** : Utiliser `@MappedSuperclass` JPA pour `BaseEntity`. Côté serveur, `syncState` d'une entité persistée en base doit être `'SYNCED'` (le suivi `'LOCAL'` / `'PENDING'` étant propre au client hors ligne).

---

## 2. Entités de sécurité & contexte global

### 2.1 `UserProfile` (Persistée — table `users`)
**FAIT** — Défini dans `src/app/core/models/common.model.ts:26-33`. N'hérite PAS de `BaseEntity`.

| Champ | Type TS | Type Java | Type PostgreSQL | Obligatoire | Défaut | Contrainte déduite | Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | `UUID` | `UUID PK` | Oui | - | UUID | `common.model.ts:27` |
| `name` | `string` | `String` | `VARCHAR(120)` | Oui | - | Non vide | `common.model.ts:28` |
| `email` | `string` | `String` | `VARCHAR(180) UNIQUE` | Oui | - | Format `@Email` (`login.page.ts:136`) | `common.model.ts:29` |
| `role` | `UserRole` | `UserRole` | `VARCHAR(24)` | Oui | `'EXPLORER'` | `ADMIN \| EXPLORER \| REMOTE_OPERATOR` | `common.model.ts:30` |
| `initials` | `string` | `String` | `VARCHAR(4)` | Oui | Calculable | 1–4 caractères | `common.model.ts:31` |
| `simulated` | `boolean` | `boolean` | `BOOLEAN` | Oui | `false` | Flag démo uniquement | `common.model.ts:32` |

**DÉDUIT** : Ajouter côté serveur `passwordHash` (`VARCHAR(255)`, BCrypt) non exposé dans le DTO `UserProfile`, ainsi que `active` (`BOOLEAN`). Index unique sur `email`.

### 2.2 `ExpeditionSummary` (Persistée partiellement + champs calculés — table `expeditions`)
**FAIT** — Défini dans `src/app/core/models/expedition.model.ts:9-18`.

| Champ | Type TS | Type Java | Type PostgreSQL | Obligatoire | Défaut | Contrainte / Nature | Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `name` | `string` | `String` | `VARCHAR(160)` | Oui | - | Persisté | `expedition.model.ts:10` |
| `sector` | `string` | `String` | `VARCHAR(160)` | Oui | - | Persisté | `expedition.model.ts:11` |
| `dayNumber` | `number` | `Integer` | `INTEGER` | Oui | `1` | `>= 1` (ou calculé depuis `startedAt`) | `expedition.model.ts:12` |
| `globalStatus` | `StatusLevel` | `StatusLevel` | **CALCULÉ (NE PAS STOCKER)** | Oui | `'OK'` | Dérivé de la pire alerte `ACTIVE` (`mock-expedition.service.ts:20-26`) | `expedition.model.ts:13` |
| `ambientTempC` | `number` | `Double` | **CALCULÉ / DERNIÈRE MESURE** | Oui | - | Dernière température camp/météo | `expedition.model.ts:14` |
| `connectivity` | `ConnectivityState` | `ConnectivityState` | **TRANSITOIRE CLIENT** | Oui | `'ONLINE'` | État réseau client | `expedition.model.ts:15` |
| `lastSyncAt` | `string` | `Instant` | `TIMESTAMPTZ` | Oui | - | Dernière synchro | `expedition.model.ts:16` |
| `simulated` | `boolean` | `boolean` | `BOOLEAN` | Oui | `false` | Flag démo | `expedition.model.ts:17` |

**DÉDUIT** : Toutes les entités opérationnelles ci-dessous ont une **clé étrangère implicite** `expedition_id UUID REFERENCES expeditions(id)` (actuellement mono-expédition dans `SimulationStore`, mais indispensable pour le multi-expéditions Spring Boot).

---

## 3. Alertes & Règles

### 3.1 `Alert` (Persistée — table `alerts`, hérite de `BaseEntity`)
**FAIT** — `src/app/core/models/alert.model.ts:16-27`.

| Champ | Type TS | Type Java | Type PostgreSQL | Obligatoire | Défaut | Contrainte déduite | Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ruleId` | `string?` | `String` | `VARCHAR(64)` | Non | `null` | Référence `alert-rules.json` (`id`) | `alert.model.ts:17` |
| `type` | `AlertType` | `AlertType` | `VARCHAR(32)` | Oui | - | 7 valeurs exactes | `alert.model.ts:18` |
| `severity` | `AlertSeverity` | `AlertSeverity` | `VARCHAR(16)` | Oui | - | `INFO \| WARNING \| CRITICAL` | `alert.model.ts:19` |
| `status` | `AlertWorkflowStatus` | `AlertWorkflowStatus` | `VARCHAR(16)` | Oui | `'ACTIVE'` | `ACTIVE \| ACKNOWLEDGED \| RESOLVED` | `alert.model.ts:20` |
| `title` | `string` | `String` | `VARCHAR(160)` | Oui | - | Non vide | `alert.model.ts:21` |
| `message` | `string` | `String` | `TEXT` | Oui | - | Non vide | `alert.model.ts:22` |
| `recommendedAction` | `string?` | `String` | `TEXT` | Non | `null` | - | `alert.model.ts:23` |
| `sourceLabel` | `string` | `String` | `VARCHAR(120)` | Oui | - | Ex. `"Capteur météo CH2019"` | `alert.model.ts:24` |
| `acknowledgedAt` | `string?` | `Instant` | `TIMESTAMPTZ` | Non | `null` | Posé lors de `ACKNOWLEDGED` | `alert.model.ts:25` |
| `resolvedAt` | `string?` | `Instant` | `TIMESTAMPTZ` | Non | `null` | Posé lors de `RESOLVED` | `alert.model.ts:26` |

**Index recommandés** : `(expedition_id, status, severity, created_at DESC)`.

### 3.2 `AlertRule` (Configuration JSON / Persistée — `alert-rules.json`)
**FAIT** — `src/app/core/models/alert.model.ts:31-50`.
- `id` (`string`), `level` (`AlertSeverity`), `type` (`AlertType`), `title` (`string`), `conditions` (`RuleConditionGroup` récursif `all`/`any` de `RuleConditionLeaf { field, op, value }`), `message` (`string`), `recommendedAction` (`string`).
- **RECOMMANDATION** : Stocker `conditions` en `JSONB` dans une table `alert_rules` (ou charger `alert-rules.json` en lecture seule au démarrage).

### 3.3 `AlertSettings` (Locale au client uniquement)
**FAIT** — `src/app/core/models/alert.model.ts:52-57` (`soundEnabled`, `volume` 0..1, `antiRepeatMinutes` défaut 10, `browserNotificationsEnabled`).
- **Nature** : Locale au navigateur (Web Audio API & Notification API), ou préférences utilisateur optionnelles.

---

## 4. Télémétrie (Géolocalisation, Météo, Santé, Vigilance)

### 4.1 `GeoPosition` (Persistée — table `geo_positions`, hérite de `BaseEntity`)
**FAIT** — `src/app/core/models/telemetry.model.ts:3-14`.

| Champ | Type TS | Type Java | Type PostgreSQL | Obligatoire | Contrainte déduite | Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `entityId` | `string` | `String` | `VARCHAR(64)` | Oui | Ex. `'exp-01'`, `'camp-01'`, `'robot-qrx16'` | `telemetry.model.ts:4` |
| `entityType` | union | `GeoEntityType` | `VARCHAR(24)` | Oui | `EXPLORER \| BASE_CAMP \| ROBOT_4X4 \| ROBOT_SENSOR` | `telemetry.model.ts:5` |
| `label` | `string` | `String` | `VARCHAR(120)` | Oui | - | `telemetry.model.ts:6` |
| `latitude` | `number` | `Double` | `DOUBLE PRECISION` | Oui | `-90..90` | `telemetry.model.ts:7` |
| `longitude` | `number` | `Double` | `DOUBLE PRECISION` | Oui | `-180..180` | `telemetry.model.ts:8` |
| `altitudeM` | `number?` | `Double` | `DOUBLE PRECISION` | Non | - | `telemetry.model.ts:9` |
| `accuracyM` | `number?` | `Double` | `DOUBLE PRECISION` | Non | `>= 0` | `telemetry.model.ts:10` |
| `speedKmh` | `number?` | `Double` | `DOUBLE PRECISION` | Non | `>= 0` | `telemetry.model.ts:11` |
| `headingDeg` | `number?` | `Double` | `DOUBLE PRECISION` | Non | `0..360` | `telemetry.model.ts:12` |
| `recordedAt` | `string` | `Instant` | `TIMESTAMPTZ` | Oui | ISO 8601 UTC | `telemetry.model.ts:13` |

**Index** : `(expedition_id, entity_id, recorded_at DESC)`.

### 4.2 `WeatherSnapshot` & `WeatherForecastPoint` (Transitoire / Cache)
**FAIT** — `src/app/core/models/telemetry.model.ts:16-43`.
- **Nature** : Transitoire (récupérée depuis Open-Meteo par le client dans `weather.service.ts:94-103`, mise en cache IndexedDB).
- Champs : `latitude`, `longitude`, `origin` (`LIVE_API | CACHE_STALE | SIMULATED`), `fetchedAt`, `currentTempC`, `humidityPct`, `windKmh`, `gustKmh`, `uvIndex`, `stormRiskIn3h` (**calculé** : `maxGust3h > 60`), `heatRiskIndex` (**calculé** : `tempC + 0.1 * humidityPct`), `heatRiskLevel` (`OK | WARNING | CRITICAL`), `hourlyForecast24h` (`WeatherForecastPoint[]`), `dailyForecast7d` (`WeatherForecastPoint[]`).
- **RECOMMANDATION** : Si le backend proxifie Open-Meteo, stocker en cache mémoire (Caffeine/Redis) ou table `weather_snapshots` avec `hourly_forecast` et `daily_forecast` en `JSONB`.

### 4.3 `HealthMeasurement` (Persistée — table `health_measurements`, hérite de `BaseEntity`)
**FAIT** — `src/app/core/models/telemetry.model.ts:45-54`.

| Champ | Type TS | Type Java | Type PostgreSQL | Obligatoire | Contrainte déduite | Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `heartRateBpm` | `number` | `Integer` | `INTEGER` | Oui | `> 0` | `telemetry.model.ts:46` |
| `bodyTempC` | `number?` | `Double` | `DOUBLE PRECISION` | Non | `30..45` | `telemetry.model.ts:47` |
| `activityLevel` | union | `ActivityLevel` | `VARCHAR(16)` | Oui | `REST \| MODERATE \| HIGH` | `telemetry.model.ts:48` |
| `hydrationEstimatePct` | `number?` | `Integer` | `INTEGER` | Non | `0..100` | `telemetry.model.ts:49` |
| `fatigueLevel` | `1..5?` | `Integer` | `INTEGER` | Non | `1..5` (`health.page.ts:212`) | `telemetry.model.ts:50` |
| `symptoms` | `string[]?` | `List<String>` | `JSONB` | Non | Tableau de chaînes | `telemetry.model.ts:51` |
| `notes` | `string?` | `String` | `TEXT` | Non | - | `telemetry.model.ts:52` |
| `recordedAt` | `string` | `Instant` | `TIMESTAMPTZ` | Oui | ISO 8601 UTC | `telemetry.model.ts:53` |

### 4.4 `VigilanceScore` & `VigilanceComponents` (Persistée — table `vigilance_scores`, hérite de `BaseEntity`)
**FAIT** — `src/app/core/models/telemetry.model.ts:56-72`.
- Champs : `score` (`0..100`), `components` (`{ reaction, activity, gait, alertResponsiveness, physiology }` chacun `0..100`), `timestamp` (`TIMESTAMPTZ`), `immobilityDetected` (`boolean`), `immobilityMinutes?` (`Integer`), `sourceLabel` (`VARCHAR(120)`), `originSource` (`EntitySource`).
- **Choix de modélisation pour `components`** :
  - **RECOMMANDATION** : Utiliser `@Embedded` JPA avec 5 colonnes (`comp_reaction`, `comp_activity`, `comp_gait`, `comp_alert_resp`, `comp_physiology`) ou `JSONB`. Les 5 colonnes plates (`@Embedded`) facilitent les agrégations SQL (moyenne des 3 premiers jours) et restent strictement typées.

---

## 5. Opérations (Ressources, Sorties, Tâches, Robots, SOS, Messagerie)

### 5.1 `ResourceItem` (Persistée — table `resources`, hérite de `BaseEntity`)
**FAIT** — `src/app/core/models/operations.model.ts:11-20`.
- Champs : `name` (`VARCHAR(120)`), `category` (`ResourceCategory`), `quantity` (`DOUBLE PRECISION >= 0`), `maxQuantity` (`DOUBLE PRECISION > 0`), `minThreshold` (`DOUBLE PRECISION >= 0`), `unit` (`VARCHAR(24)`), `dailyConsumption` (`DOUBLE PRECISION >= 0`), `assumptionNote` (`TEXT`).
- **Note** : L'autonomie (`computeAutonomyHours` / `computeAutonomyDays`) est **calculée** à la volée et NE doit PAS être stockée.

### 5.2 `Outing` & `OutingItem` (Persistée — table `outings` + `outing_items` ou `JSONB`)
**FAIT** — `src/app/core/models/operations.model.ts:26-47`.
- `Outing` : `title`, `durationHours` (`1..12` dans `outings.page.ts:99-100`), `difficulty` (`EASY | MODERATE | EXTREME`), `mode` (`ON_FOOT | WITH_QRX16`), `expectedTempC`, `status` (`PLANNED | IN_PROGRESS | COMPLETED | POSTPONED`), `packItems` (`OutingItem[]`), `equipmentReady` (`boolean`), `blockingIssues` (`string[]`), `startedAt?`.
- **Choix de modélisation (`packItems`, `blockingIssues`)** :
  - **RECOMMANDATION** : `blockingIssues` en `JSONB`. `packItems` soit en table enfant `outing_items` (`FK outing_id`, utile si le mobile coche les items individuellement), soit en `JSONB` (plus simple si sauvegardé en bloc).

### 5.3 `PlannedTask` & `TaskChecklistStep` (Persistée — table `planned_tasks`)
**FAIT** — `src/app/core/models/operations.model.ts:53-69`.
- `PlannedTask` : `title` (`minLength(3)` dans `outings.page.ts:392`), `category` (`ENERGIE | SANTE | SURVIE | CAMP | ROBOTS`), `recurrence` (`DAILY | WEEKLY | ONCE`), `dueAt` (`TIMESTAMPTZ`), `status` (`FAIT | A_FAIRE | EN_RETARD`), `priority` (`LOW | MEDIUM | HIGH`), `steps` (`TaskChecklistStep[]`), `proofNote?`, `completedAt?`.
- **Champ calculé** : `EN_RETARD` est calculé dynamiquement par `computeTaskStatus` (`mock-tasks.service.ts:7-16`). En base, stocker `'A_FAIRE'` / `'FAIT'` et calculer `'EN_RETARD'` en DTO/requête si `now > due_at` et `completed_at IS NULL` (ou le recalculer par job/lecture).
- **Choix de modélisation (`steps`)** : **RECOMMANDATION** `JSONB` (liste ordonnée de `{ id, label, done }`), car les étapes sont propres à chaque tâche et toujours chargées avec elle.

### 5.4 `RobotStatus` & `RobotTelemetry` (Persistées — tables `robots` et `robot_telemetry`)
**FAIT** — `src/app/core/models/operations.model.ts:73-93`.
- `RobotStatus` : `robotName` (`'QrX16' | 'CH2019'`, `UNIQUE`), `role`, `batteryPct` (`0..100`), `operationalStatus`, `lastCommunicationAt`, `availableSensors` (`JSONB`), `warnings` (`JSONB`), `snakeDetectionNote?`.
- `RobotTelemetry` : `robotName`, `batteryPct`, `speedKmh`, `internalTempC`, `signalStrengthPct`, `sector`, `snakeAlertDetected?`, `recordedAt`. Index sur `(robot_name, recorded_at DESC)`.

### 5.5 `EmergencyEvent` (Persistée — table `emergency_events`, hérite de `BaseEntity`)
**FAIT** — `src/app/core/models/operations.model.ts:101-110`.
- Champs : `sosState` (`LOCAL_ACTIVATED | QUEUED_OFFLINE | TRANSMITTED | ACKNOWLEDGED`), `latitude`, `longitude`, `reason`, `activatedAt`, `transmittedAt?`, `acknowledgedAt?`, `acknowledgedBy?`.

### 5.6 `AssistanceMessage` (Persistée — table `assistance_messages`, hérite de `BaseEntity`)
**FAIT** — `src/app/core/models/operations.model.ts:114-120`.
- Champs : `senderRole` (`EXPLORER | REMOTE_OPERATOR`), `senderName`, `content`, `deliveryState` (`SENT_LOCAL | QUEUED | DELIVERED`), `sentAt`.
