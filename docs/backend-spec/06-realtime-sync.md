# 06 — Temps réel, Hors ligne & Synchronisation

> **Sources** : `simulation.store.ts`, `sync-queue.service.ts`, `indexed-db.service.ts`, `weather.service.ts`.

---

## 1. Temps réel (Tick actuel & Topics WebSocket / STOMP proposés)

### 1.1 Fréquence actuelle du tick de simulation
**FAIT** — `SimulationStore` (`src/app/core/services/mock/simulation.store.ts:106-147`) exécute un tick toutes les **`6000 ms` (6 s)** lorsque `tickEnabled() === true`, et met à jour :
- Température ambiante camp (`ambientTempC`)
- Consommation d'eau (`resources` catégorie `WATER`)
- Batterie des robots `QrX16` et `CH2019` (`robots`)
- Position GPS explorateur (`positions` + `lastExplorerFixAt`)
- Évaluation des règles d'alerte (`mock-expedition.service.ts:47-49`)

### 1.2 Topics STOMP proposés (RECOMMANDATION)

| Donnée | Topic STOMP proposé | Payload | Émetteur | Abonnés |
| :--- | :--- | :--- | :--- | :--- |
| Alertes (création / ack) | `/topic/expeditions/{id}/alerts` | `Alert` | Backend | Cockpit, QG |
| Urgences SOS | `/topic/expeditions/{id}/sos` | `EmergencyEvent` | Backend | Cockpit, QG |
| Positions GPS | `/topic/expeditions/{id}/locations` | `GeoPosition` | Mobile / Robots → Backend | Carte, Cockpit, QG |
| Télémétrie robots | `/topic/expeditions/{id}/robots` | `RobotStatus` / `RobotTelemetry` | Robots → Backend | Cockpit, Robots, QG |
| Vigilance mobile | `/topic/expeditions/{id}/vigilance` | `VigilanceScore` | Mobile → Backend | Vigilance, QG |
| Messagerie QG | `/topic/expeditions/{id}/messages` | `AssistanceMessage` | Explorateur / QG → Backend | QG, Cockpit |

---

## 2. File d'attente hors ligne (`SyncQueueService`)

### 2.1 Structure exacte
**FAIT** — `src/app/core/services/sync-queue.service.ts:4-12` :
```ts
export interface SyncQueueItem {
  id: string; // "sync-{timestamp}-{random}"
  entityType: 'HEALTH_REPORT' | 'OUTING' | 'TASK' | 'RESOURCE' | 'SOS' | 'MESSAGE' | 'ALERT';
  entityId: string;
  action: 'CREATE' | 'UPDATE' | 'CONSUME';
  payload: unknown;
  createdAt: string; // ISO 8601 UTC
  status: 'PENDING' | 'SYNCED';
}
```
- **Ordre** : trié par `createdAt DESC` en mémoire (`sync-queue.service.ts:42, 72`). *Attention* : pour rejouer chronologiquement côté serveur, le backend doit trier les items reçus par `createdAt ASC` !
- **Retry** : **NON TROUVÉ** (actuellement `flushSimulated()` passe tout à `'SYNCED'` lors du retour à `'ONLINE'` dans `mock-expedition.service.ts:59-61`).

### 2.2 Comportement hors ligne par page (FAIT)
- `/alerts` (SOS) : crée `EmergencyEvent` en `QUEUED_OFFLINE` + `syncState: 'PENDING'` (`mock-emergency.service.ts:27, 34`).
- `/health` : rapport manuel toujours mis en file (`HEALTH_REPORT`, `CREATE`, `PENDING` si hors ligne, sinon `LOCAL`).
- `/resources` : consommation mise en file (`RESOURCE`, `CONSUME`) si `OFFLINE`.
- `/outings` : sortie (`OUTING`, `CREATE`) et tâche (`TASK`, `CREATE`/`UPDATE`) mises en file si `OFFLINE`.
- `/remote` : message (`MESSAGE`, `CREATE`, `deliveryState: 'QUEUED'`) mis en file si `OFFLINE`.
- `/weather` : passe sur le cache IndexedDB (`CACHE_STALE`, badge `DONNÉES ANCIENNES`), ou repli `SIMULATED`.

### 2.3 Contrat proposé pour `POST /api/sync` (RECOMMANDATION)
- **Requête** : `{ items: SyncQueueItem[] }` (triés chronologiquement).
- **Réponse par élément** :
  ```json
  {
    "results": [
      { "queueItemId": "sync-...", "entityId": "uuid", "status": "SYNCED" },
      { "queueItemId": "sync-...", "entityId": "uuid", "status": "CONFLICT", "reason": "Stock insuffisant" }
    ]
  }
  ```
- **Idempotence** : clé d'idempotence = `(queueItemId)` ou `(entityType, entityId, action, createdAt)` stockée en table `processed_sync_items` pour éviter les doubles consommations de stock lors d'un retry réseau.

---

## 3. Résolution de conflits (DÉDUIT / RECOMMANDATION)

- **Entités append-only** (`Alert`, `HealthMeasurement`, `GeoPosition`, `AssistanceMessage`, `EmergencyEvent`) : pas de conflit d'écrasement, insertion idempotente par `id` UUID.
- **Modifications de statut** (`Alert.status`, `EmergencyEvent.sosState`, `PlannedTask.status`) : appliquer une **machine d'états monotone** côté serveur (ex. `ACKNOWLEDGED` ne peut jamais revenir à `ACTIVE` ou `QUEUED_OFFLINE`).
- **Consommation de ressources (`RESOURCE` / `CONSUME`)** : appliquer les deltas séquentiellement ; si le stock tombe sous `0`, plafonner à `0` ou retourner `CONFLICT` selon règle métier décidée avec l'équipe.

---

## 4. Cache IndexedDB & Météo Open-Meteo

### 4.1 IndexedDB (`src/app/core/services/indexed-db.service.ts`)
**FAIT** — Base `explorer-assistant-db` (version `1`), deux object stores (`indexed-db.service.ts:3-5, 81-88`) :
1. `weather_cache` : clé `'namib_latest_weather'` (`weather.service.ts:9`), stocke le dernier `WeatherSnapshot`. Aucun TTL d'expiration automatique (`NON TROUVÉ`), mais l'UI affiche l'âge (`minutesSinceUpdate`) et le badge `DONNÉES ANCIENNES` (`CACHE_STALE`) hors ligne.
2. `sync_queue` : stocke les `SyncQueueItem` jusqu'à `clearSynced()`.

### 4.2 Météo Open-Meteo : appel direct vs Backend
**FAIT** — Actuellement, le frontend appelle **directement** `https://api.open-meteo.com/v1/forecast` (`weather.service.ts:95-102`) avec un timeout de `6000 ms`, sans passer par un backend, et sans en-tête `Authorization` (`auth.interceptor.ts:15`).
**RECOMMANDATION** :
- Pour les prévisions affichées à l'explorateur, l'appel direct + cache IndexedDB peut rester côté frontend.
- Pour que le **moteur de règles côté serveur** puisse évaluer la règle `storm` (`weather.gust3h > 60`) et `heatstroke` (`camp.temp > 45`) même lorsque le navigateur est fermé, le backend Spring Boot doit disposer d'un `@Scheduled` interrogeant Open-Meteo (ex. toutes les 15 min pour `-24.7, 15.3`) et exposant `GET /api/weather/current` en secours.
