# 02 — Énumérations et Vocabulaire exact

> **Règle de preuve** : toutes les valeurs et casses ci-dessous sont extraites directement du code TypeScript.

---

## 1. Inventaire exhaustif des enums / types union

| Nom du type | Valeurs exactes (casse exacte) | Source (`fichier:ligne`) | Utilisé dans |
| :--- | :--- | :--- | :--- |
| `EntitySource` | `'WEB' \| 'MOBILE' \| 'ROBOT' \| 'SIMULATED'` | `common.model.ts:1` | `BaseEntity.source`, `VigilanceScore.originSource` |
| `SyncState` | `'LOCAL' \| 'PENDING' \| 'SYNCED'` | `common.model.ts:3` | `BaseEntity.syncState` |
| `DataState` | `'LOCAL' \| 'PENDING' \| 'SYNCED' \| 'SIMULATED' \| 'STALE'` | `common.model.ts:5` | `DataStateBadgeComponent` (UI uniquement) |
| `StatusLevel` | `'OK' \| 'WARNING' \| 'CRITICAL' \| 'INFO'` | `common.model.ts:20` | `ExpeditionSummary.globalStatus`, `StatusBadgeComponent` |
| `ConnectivityState` | `'ONLINE' \| 'OFFLINE' \| 'SYNCING'` | `common.model.ts:22` | `ExpeditionSummary.connectivity`, `ConnectivityIndicatorComponent` |
| `UserRole` | `'ADMIN' \| 'EXPLORER' \| 'REMOTE_OPERATOR'` | `common.model.ts:24` | `UserProfile.role`, `roleGuard`, `ShellComponent` |
| `AlertType` | `'HEALTH_ALERT' \| 'TEMPERATURE_ALERT' \| 'WATER_ALERT' \| 'BATTERY_ALERT' \| 'ROBOT_ALERT' \| 'GPS_ALERT' \| 'EMERGENCY_SOS'` | `alert.model.ts:3-10` | `Alert.type`, `AlertRule.type`, filtre `alerts.page.ts` |
| `AlertSeverity` | `'INFO' \| 'WARNING' \| 'CRITICAL'` | `alert.model.ts:12` | `Alert.severity`, `AlertRule.level` |
| `AlertWorkflowStatus` | `'ACTIVE' \| 'ACKNOWLEDGED' \| 'RESOLVED'` | `alert.model.ts:14` | `Alert.status` |
| `RuleOperator` | `'>' \| '>=' \| '<' \| '<=' \| '==' \| '!='` | `alert.model.ts:29` | `RuleConditionLeaf.op`, `AlertRuleEngineService` |
| `GeoEntityType` (inline) | `'EXPLORER' \| 'BASE_CAMP' \| 'ROBOT_4X4' \| 'ROBOT_SENSOR'` | `telemetry.model.ts:5` | `GeoPosition.entityType` |
| `WeatherDataOrigin` | `'LIVE_API' \| 'CACHE_STALE' \| 'SIMULATED'` | `telemetry.model.ts:16` | `WeatherSnapshot.origin` |
| `heatRiskLevel` (inline) | `'OK' \| 'WARNING' \| 'CRITICAL'` | `telemetry.model.ts:40` | `WeatherSnapshot.heatRiskLevel` |
| `activityLevel` (inline) | `'REST' \| 'MODERATE' \| 'HIGH'` | `telemetry.model.ts:48` | `HealthMeasurement.activityLevel` |
| `fatigueLevel` (inline) | `1 \| 2 \| 3 \| 4 \| 5` | `telemetry.model.ts:50` | `HealthMeasurement.fatigueLevel` |
| `ResourceCategory` | `'WATER' \| 'FOOD' \| 'ENERGY' \| 'BATTERY' \| 'MEDICAL' \| 'EQUIPMENT'` | `operations.model.ts:3-9` | `ResourceItem.category`, `OutingItem.category` |
| `OutingDifficulty` | `'EASY' \| 'MODERATE' \| 'EXTREME'` | `operations.model.ts:22` | `Outing.difficulty` |
| `OutingMode` | `'ON_FOOT' \| 'WITH_QRX16'` | `operations.model.ts:23` | `Outing.mode` |
| `OutingStatus` | `'PLANNED' \| 'IN_PROGRESS' \| 'COMPLETED' \| 'POSTPONED'` | `operations.model.ts:24` | `Outing.status` |
| `TaskCategory` | `'ENERGIE' \| 'SANTE' \| 'SURVIE' \| 'CAMP' \| 'ROBOTS'` | `operations.model.ts:49` | `PlannedTask.category` |
| `TaskRecurrence` | `'DAILY' \| 'WEEKLY' \| 'ONCE'` | `operations.model.ts:50` | `PlannedTask.recurrence` |
| `TaskStatus` | `'FAIT' \| 'A_FAIRE' \| 'EN_RETARD'` | `operations.model.ts:51` | `PlannedTask.status` |
| `priority` (inline) | `'LOW' \| 'MEDIUM' \| 'HIGH'` | `operations.model.ts:65` | `PlannedTask.priority` |
| `RobotOperationalStatus` | `'NOMINAL' \| 'WARNING' \| 'CRITICAL' \| 'OFFLINE'` | `operations.model.ts:71` | `RobotStatus.operationalStatus` |
| `robotName` (inline) | `'QrX16' \| 'CH2019'` | `operations.model.ts:74,85` | `RobotStatus.robotName`, `RobotTelemetry.robotName` |
| `SosState` | `'LOCAL_ACTIVATED' \| 'QUEUED_OFFLINE' \| 'TRANSMITTED' \| 'ACKNOWLEDGED'` | `operations.model.ts:95-99` | `EmergencyEvent.sosState` |
| `MessageDeliveryState` | `'SENT_LOCAL' \| 'QUEUED' \| 'DELIVERED'` | `operations.model.ts:112` | `AssistanceMessage.deliveryState` |
| `senderRole` (inline) | `'EXPLORER' \| 'REMOTE_OPERATOR'` | `operations.model.ts:115` | `AssistanceMessage.senderRole` |
| `Qrx16AssistanceState` | `'IDLE' \| 'SENT_LOCAL' \| 'PENDING' \| 'ACCEPTED'` | `simulation.store.ts:36` | `SimulationStore.qrx16AssistanceState` |
| `SyncQueueEntityType` | `'HEALTH_REPORT' \| 'OUTING' \| 'TASK' \| 'RESOURCE' \| 'SOS' \| 'MESSAGE' \| 'ALERT'` | `sync-queue.service.ts:6` | `SyncQueueItem.entityType` |
| `SyncQueueAction` | `'CREATE' \| 'UPDATE' \| 'CONSUME'` | `sync-queue.service.ts:8` | `SyncQueueItem.action` |

---

## 2. Valeurs en français vs anglais (Risque d'interopérabilité mobile)

**FAIT** — Deux énumérations utilisent des libellés **français sans accents** alors que toutes les autres sont en anglais :
1. `TaskStatus` (`operations.model.ts:51`) : `'FAIT' | 'A_FAIRE' | 'EN_RETARD'`.
2. `TaskCategory` (`operations.model.ts:49`) : `'ENERGIE' | 'SANTE' | 'SURVIE' | 'CAMP' | 'ROBOTS'`.

**DÉDUIT / RISQUE** :
- Le développeur mobile risque d'utiliser `'DONE' / 'TODO' / 'OVERDUE'` ou `'ENERGY' / 'HEALTH' / 'SURVIVAL'` s'il ne lit pas `operations.model.ts`.
- **RECOMMANDATION** : Soit **conserver** exactement `FAIT / A_FAIRE / EN_RETARD` et `ENERGIE / SANTE / SURVIE / CAMP / ROBOTS` dans l'API Spring Boot (et le figer dans le contrat OpenAPI partagé avec le mobile), soit normaliser en anglais des deux côtés avant le premier déploiement. Pour zéro refactoring frontend, **garder les valeurs exactes actuelles**.

---

## 3. Incohérences de nommage relevées dans le code

1. **Nom du robot 4x4 (`QrX16` vs `qrx16`)** :
   - **FAIT** : `ROBOT_4X4_NAME = 'QrX16'` (`core/constants/robots.constants.ts:1`), `OutingMode = 'WITH_QRX16'` (`operations.model.ts:23`), `entityId: 'robot-qrx16'` (`simulation.store.ts:273`).
   - **FAIT** : Dans `alert-rules.json:62` et `simulation.store.ts:180`, la clé du contexte est `robots.qrx16.battery` (minuscule), tandis que `RobotStatus.robotName` est `'QrX16'` (casse mixte).
   - **FAIT** : Aucune occurrence résiduelle de `QrX6` n'a été trouvée dans `src/app/` (remplacée partout par `QrX16`).
2. **Type générique d'entité robot vs nom** :
   - `GeoPosition.entityType` utilise `'ROBOT_4X4' | 'ROBOT_SENSOR'` (`telemetry.model.ts:5`), tandis que `RobotStatus.robotName` utilise `'QrX16' | 'CH2019'` (`operations.model.ts:74`).
3. **Statuts de sévérité vs statut global** :
   - `AlertSeverity` = `'INFO' | 'WARNING' | 'CRITICAL'` (`alert.model.ts:12`), mais `StatusLevel` = `'OK' | 'WARNING' | 'CRITICAL' | 'INFO'` (`common.model.ts:20`), et `RobotOperationalStatus` = `'NOMINAL' | 'WARNING' | 'CRITICAL' | 'OFFLINE'` (`operations.model.ts:71`). Attention au mapping `'OK'` vs `'NOMINAL'`.

---

## 4. Règles sur `source` et `syncState`

- **`source`** (`'WEB' | 'MOBILE' | 'ROBOT' | 'SIMULATED'`) :
  - **FAIT** : `'WEB'` est posé par le cockpit web (`Outing`, `PlannedTask`, `EmergencyEvent`, `AssistanceMessage`, `HealthMeasurement` rapport manuel). `'MOBILE'` est posé par les données venant du téléphone (`GeoPosition` explorateur, `HealthMeasurement` capteur, `VigilanceScore.originSource`). `'ROBOT'` pour `QrX16`/`CH2019`. `'SIMULATED'` uniquement pour les données de démonstration.
  - **RECOMMANDATION** : Le backend ne doit **jamais** accepter `'SIMULATED'` en production (ou le rejeter / le marquer hors périmètre réel). Côté serveur, valider que `source` correspond au client authentifié (ou le déduire du scope JWT).
- **`syncState`** (`'LOCAL' | 'PENDING' | 'SYNCED'`) :
  - **FAIT** : `'LOCAL'` et `'PENDING'` sont des états **côté client** (`MockOutingsService`, `MockTasksService`, `MockResourcesService`, `MockHealthService`, `MockEmergencyService`, `MockAssistanceService`).
  - **RECOMMANDATION** : Dès qu'une entité est persistée avec succès en base PostgreSQL par Spring Boot, le serveur doit retourner `syncState: 'SYNCED'`.
