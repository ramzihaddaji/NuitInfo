# 03 — Endpoints REST réellement nécessaires

> **Source de vérité** : `src/app/core/api/api-tokens.ts` et les appels dans `src/app/features/*/*.page.ts`.

---

## 1. Inventaire complet des méthodes de `api-tokens.ts`

### A. Endpoints OBLIGATOIRES (pour remplacer les mocks sans casser le frontend)

| Méthode | Chemin | Interface / Méthode TS (`api-tokens.ts`) | Utilisé par | Corps requête | Réponse | Filtres / Tri | Rôles (RECOMMANDATION) | Erreurs | Idempotence | Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | `AuthApi.login(email, password)` | `LoginPage` | `{ email, password }` | `{ token, user: UserProfile }` | - | Public | `400, 401` | Non | `api-tokens.ts:26` |
| `GET` | `/api/auth/me` | `AuthApi.me()` | `AuthGuard`, `ShellComponent` | - | `UserProfile` | - | Tous authentifiés | `401` | Oui | `api-tokens.ts:29` |
| `POST` | `/api/auth/logout` | `AuthApi.logout()` | `ShellComponent` | - | `204 No Content` | - | Tous authentifiés | `401` | Oui | `api-tokens.ts:28` |
| `GET` | `/api/expedition/current` | `ExpeditionApi.getCurrent()` | `ShellComponent`, `DashboardPage`, `RemotePage`, `MapPage` | - | `ExpeditionSummary` | - | Tous | `401, 404` | Oui | `api-tokens.ts:34` |
| `GET` | `/api/alerts` | `AlertsApi.alerts` / `activeAlerts` | `ShellComponent`, `DashboardPage`, `AlertsPage`, `RemotePage` | - | `Alert[]` | `?severity=&status=&type=` ; tri sévérité DESC, `createdAt` DESC | Tous | `401` | Oui | `api-tokens.ts:38-40` |
| `POST` | `/api/alerts` | `AlertsApi.triggerAlert(alert)` | `MockAlertsService`, moteur règles | `Omit<Alert, 'id'\|'createdAt'\|'updatedAt'>` (ou avec `id` client) | `Alert` (`201`) | - | `EXPLORER, ADMIN, MOBILE` | `400, 401` | Oui (si `id` client) | `api-tokens.ts:44` |
| `PATCH` | `/api/alerts/{id}/acknowledge` | `AlertsApi.acknowledgeAlert(id)` | `ShellComponent`, `AlertsPage` | `{}` | `Alert` | - | Tous | `401, 404, 409` | Oui | `api-tokens.ts:42` |
| `PATCH` | `/api/alerts/{id}/resolve` | `AlertsApi.resolveAlert(id)` | `AlertsPage` | `{}` | `Alert` | - | Tous | `401, 404` | Oui | `api-tokens.ts:43` |
| `GET` | `/api/alerts/rules` | `AlertsApi.getRules()` | `AlertsPage`, `MockAlertsService` | - | `AlertRule[]` | - | Tous | `401` | Oui | `api-tokens.ts:46` |
| `POST` | `/api/emergencies/sos` | `EmergenciesApi.activateSos(reason, coords)` | `AlertsPage` | `{ id?, reason, latitude, longitude, activatedAt }` | `EmergencyEvent` (`201`) | - | `EXPLORER, ADMIN` | `400, 401` | Oui (UUID client) | `api-tokens.ts:52` |
| `PATCH` | `/api/emergencies/sos/{id}/acknowledge` | `EmergenciesApi.simulateAcknowledge()` | `RemotePage` | `{ acknowledgedBy? }` | `EmergencyEvent` | - | `REMOTE_OPERATOR, ADMIN` | `401, 404, 409` | Oui | `api-tokens.ts:54` |
| `GET` | `/api/emergencies/sos` | `EmergenciesApi.currentSos` / `sosHistory` | `AlertsPage`, `RemotePage` | - | `EmergencyEvent[]` | Tri `activatedAt` DESC | Tous | `401` | Oui | `api-tokens.ts:50-51` |
| `GET` | `/api/locations` | `LocationsApi.positions` | `DashboardPage`, `MapPage`, `RobotsPage`, `RemotePage` | - | `GeoPosition[]` | Dernière position par `entityId` | Tous | `401` | Oui | `api-tokens.ts:59` |
| `GET` | `/api/locations/history` | `LocationsApi.history` | `MapPage`, `DashboardPage`, `RemotePage` | - | `GeoPosition[]` | `?since=&entityId=` | Tous | `401` | Oui | `api-tokens.ts:60` |
| `POST` | `/api/locations` | `LocationsApi.pushPosition(pos)` | Mobile (futur) | `GeoPosition` (sans dates) | `GeoPosition` (`201`) | - | `EXPLORER, ADMIN` | `400, 401` | Oui | `api-tokens.ts:61` |
| `GET` | `/api/vigilance` | `VigilanceApi.latestScore` / `history` | `VigilancePage`, `RemotePage` | - | `VigilanceScore[]` | `?limit=` ; tri `timestamp` DESC | Tous | `401` | Oui | `api-tokens.ts:65-66` |
| `GET` | `/api/health/measurements` | `HealthApi.measurements` | `DashboardPage`, `HealthPage`, `RemotePage` | - | `HealthMeasurement[]` | Tri `recordedAt` DESC | `EXPLORER, ADMIN` (`REMOTE_OPERATOR` lecture seule) | `401` | Oui | `api-tokens.ts:104` |
| `POST` | `/api/health/measurements` | `HealthApi.addManualReport(report)` | `HealthPage` | `HealthMeasurement` (rapport manuel) | `HealthMeasurement` (`201`) | - | `EXPLORER, ADMIN` (interdit `REMOTE_OPERATOR`) | `400, 401, 403` | Oui | `api-tokens.ts:105` |
| `GET` | `/api/resources` | `ResourcesApi.resources` | `DashboardPage`, `ResourcesPage`, `RemotePage` | - | `ResourceItem[]` | - | Tous | `401` | Oui | `api-tokens.ts:94` |
| `POST` | `/api/resources/{id}/consume` | `ResourcesApi.recordConsumption(id, delta)` | `ResourcesPage` | `{ delta: number }` | `ResourceItem` | - | `EXPLORER, ADMIN` | `400, 401, 404, 409` | Non (sauf `requestId`) | `api-tokens.ts:95` |
| `GET` | `/api/outings` | `OutingsApi.outings` | `OutingsPage` | - | `Outing[]` | Tri `createdAt` DESC | Tous | `401` | Oui | `api-tokens.ts:71` |
| `POST` | `/api/outings` | `OutingsApi.saveOuting(outing)` | `OutingsPage` | `Outing` | `Outing` (`201`) | - | `EXPLORER, ADMIN` | `400, 401, 422` | Oui (UUID client) | `api-tokens.ts:72` |
| `POST` | `/api/outings/{id}/start` | `OutingsApi.startOuting(id)` | `OutingsPage` | `{}` | `Outing` | - | `EXPLORER, ADMIN` | `401, 404, 409` | Oui | `api-tokens.ts:73` |
| `GET` | `/api/tasks` | `TasksApi.tasks` | `DashboardPage`, `OutingsPage`, `RemotePage` | - | `PlannedTask[]` | `?filter=ALL\|TODAY\|OVERDUE` | Tous | `401` | Oui | `api-tokens.ts:77` |
| `POST` | `/api/tasks` | `TasksApi.addTask(task)` | `OutingsPage` | `PlannedTask` | `PlannedTask` (`201`) | - | `EXPLORER, ADMIN` | `400, 401` | Oui | `api-tokens.ts:80` |
| `PATCH` | `/api/tasks/{id}/steps/{stepId}` | `TasksApi.toggleStep(taskId, stepId)` | `OutingsPage` | `{}` | `PlannedTask` | - | `EXPLORER, ADMIN` | `401, 404` | Non | `api-tokens.ts:78` |
| `PATCH` | `/api/tasks/{id}/complete` | `TasksApi.markCompleted(id, proofNote)` | `OutingsPage` | `{ proofNote? }` | `PlannedTask` | - | `EXPLORER, ADMIN` | `401, 404` | Oui | `api-tokens.ts:79` |
| `DELETE` | `/api/tasks/{id}` | `MockTasksService.deleteTask(id)` | `OutingsPage` | - | `204 No Content` | - | `EXPLORER, ADMIN` | `401, 404` | Oui | `mock-tasks.service.ts:100` |
| `GET` | `/api/robots` | `RobotsApi.robots` | `DashboardPage`, `RobotsPage` | - | `RobotStatus[]` | - | Tous | `401` | Oui | `api-tokens.ts:89` |
| `GET` | `/api/robots/telemetry` | `RobotsApi.telemetry` | `RobotsPage` | - | `RobotTelemetry[]` | `?robotName=&limit=` | Tous | `401` | Oui | `api-tokens.ts:90` |
| `GET` | `/api/assistance/messages` | `AssistanceApi.messages` | `RemotePage` | - | `AssistanceMessage[]` | Tri `sentAt` ASC | Tous | `401` | Oui | `api-tokens.ts:84` |
| `POST` | `/api/assistance/messages` | `AssistanceApi.sendMessage(content, role)` | `RemotePage` | `{ id?, content, senderRole }` | `AssistanceMessage` (`201`) | - | Tous | `400, 401` | Oui (UUID client) | `api-tokens.ts:85` |
| `POST` | `/api/sync` | `SyncQueueService.flushSimulated()` | `MockExpeditionService` | `{ items: SyncQueueItem[] }` | `{ syncedIds: string[], errors?: [] }` | - | `EXPLORER, ADMIN` | `400, 401` | Oui | `sync-queue.service.ts:48` |

### B. Endpoints OPTIONNELS (hors ligne / client ou appel direct tiers)
- `GET /api/weather/current` (`WeatherApi.refresh` — `api-tokens.ts:100`) : **OPTIONNEL** car `WeatherService` appelle directement `https://api.open-meteo.com/v1/forecast` (`weather.service.ts:95`). Utile uniquement si le backend centralise la météo.
- `POST /api/robots/QrX16/assist` (`MockRobotsService.requestQrx16Assistance` — `mock-robots.service.ts:14`) : absent de `RobotsApi` dans `api-tokens.ts`, mais appelé par `RobotsPage` et `VigilancePage`.
- `PUT /api/settings/alerts` (`AlertsApi.updateSettings` — `api-tokens.ts:45`) : actuellement local au navigateur.
- `POST /api/vigilance` (ingestion depuis l'app mobile uniquement, pas depuis le frontend web).

---

## 2. Comparaison avec `docs/API-CONTRACT.md` (Écarts relevés)

**FAIT** — Comparaison entre `docs/API-CONTRACT.md` et le code :
1. **`DELETE /api/tasks/{id}`** : utilisé dans `OutingsPage` (`mock-tasks.service.ts:100`), **NON DOCUMENTÉ** dans `docs/API-CONTRACT.md`.
2. **`POST /api/outings/{id}/start`** : méthode `startOuting(id)` présente dans `OutingsApi` (`api-tokens.ts:73`), **NON DOCUMENTÉE** dans `docs/API-CONTRACT.md`.
3. **`POST /api/robots/QrX16/assist`** : présent dans `MockRobotsService`, absent de `api-tokens.ts` et de `docs/API-CONTRACT.md`.
4. **`POST /api/auth/logout`** : présent dans `AuthApi` (`api-tokens.ts:28`), absent de `docs/API-CONTRACT.md`.
5. **Routes `GET /api/robots/{name}/telemetry` vs `RobotsApi.telemetry`** : `docs/API-CONTRACT.md:165` indique `{name}` dans le chemin, alors que `RobotsPage` consomme la liste globale de tous les robots (`RobotsApi.telemetry`).

---

## 3. Génération des UUID, format d'erreur et pagination

- **Qui génère l'UUID ?**
  - **FAIT** : Le client génère déjà des identifiants côté frontend (`crypto.randomUUID()` dans `mock-alerts.service.ts:192` et `mock-emergency.service.ts:105`, ou préfixés `out-`, `tsk-`, `msg-`, `hlth-` dans les autres mocks).
  - **RECOMMANDATION** : Pour supporter le mode hors ligne (`POST /api/sync`), le backend doit **accepter l'UUID généré par le client** (s'il est fourni et valide) afin de garantir l'idempotence lors des retries, et en générer un côté serveur s'il est absent.
- **Format d'erreur attendu** :
  - **FAIT** : `auth.interceptor.ts:25` inspecte uniquement `HttpErrorResponse.status === 401` (et `weather.service.ts:115` capture toute erreur réseau). Aucun format JSON d'erreur spécifique (type RFC 7807) n'est encore parsé par le frontend.
  - **RECOMMANDATION** : Utiliser `ProblemDetail` (RFC 7807 natif Spring Boot 3) : `{ type, title, status, detail, timestamp }`.
- **Pagination** :
  - **FAIT** : Aucune pagination n'est implémentée côté frontend (`NON TROUVÉ` dans `api-tokens.ts` : toutes les méthodes retournent des tableaux complets `Signal<T[]>`).
  - **RECOMMANDATION** : Pour l'historique GPS, télémétrie et alertes, retourner soit un tableau simple avec `?limit=100` par défaut, soit adapter les futurs `Http*Service` à `Page<T>`.
