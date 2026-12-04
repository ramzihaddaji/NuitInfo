# Contrat de Données & API REST — Explorer Assistant (Namib)

Ce document définit le contrat partagé entre :
- l'**application web Angular** (cockpit de camp & QG « Star Command »)
- l'**application mobile** (capteurs explorateur, GPS, vigilance, SOS)
- le futur **backend Spring Boot**

---

## 1. Champs communs (`BaseEntity`)

Toutes les entités échangées héritent de ces champs obligatoires :

| Champ | Type | Format / Valeurs | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | UUID v4 | Identifiant unique |
| `createdAt` | `string` | ISO 8601 UTC (`2026-12-03T18:00:00.000Z`) | Date de création |
| `updatedAt` | `string` | ISO 8601 UTC | Date de dernière modification |
| `source` | `EntitySource` | `WEB` \| `MOBILE` \| `ROBOT` \| `SIMULATED` | Origine de la donnée |
| `syncState` | `SyncState` | `LOCAL` \| `PENDING` \| `SYNCED` | État de synchronisation hors ligne |

### Constantes robots
- `ROBOT_4X4_NAME = 'QrX16'` (robot 4x4 de transport)
- `ROBOT_SENSOR_NAME = 'CH2019'` (petit robot à capteurs)

---

## 2. Entités partagées

### `Alert` & `AlertRule`
| Champ | Type | Description |
| :--- | :--- | :--- |
| `ruleId` | `string?` | Identifiant de la règle déclenchante (`heatstroke`, `snake_detected`, etc.) |
| `type` | `AlertType` | `HEALTH_ALERT`, `TEMPERATURE_ALERT`, `WATER_ALERT`, `BATTERY_ALERT`, `ROBOT_ALERT`, `GPS_ALERT`, `EMERGENCY_SOS` |
| `severity` | `AlertSeverity` | `INFO`, `WARNING`, `CRITICAL` |
| `status` | `AlertWorkflowStatus` | `ACTIVE`, `ACKNOWLEDGED`, `RESOLVED` |
| `title` | `string` | Titre court |
| `message` | `string` | Message en termes de **risque** et **conseil** (jamais de diagnostic médical) |
| `recommendedAction` | `string?` | Action immédiate recommandée |
| `sourceLabel` | `string` | Libellé lisible de la source |
| `acknowledgedAt` / `resolvedAt` | `string?` | Horodatages ISO 8601 UTC |

### `GeoPosition`
| Champ | Type | Description |
| :--- | :--- | :--- |
| `entityId` | `string` | Identifiant de l'entité suivie |
| `entityType` | `string` | `EXPLORER` \| `BASE_CAMP` \| `ROBOT_4X4` \| `ROBOT_SENSOR` |
| `label` | `string` | Nom affiché |
| `latitude` / `longitude` | `number` | Coordonnées WGS84 (Namib défaut : `-24.7, 15.3`) |
| `altitudeM` / `accuracyM` / `speedKmh` / `headingDeg` | `number?` | Métriques optionnelles |
| `recordedAt` | `string` | ISO 8601 UTC |

### `WeatherSnapshot`
| Champ | Type | Description |
| :--- | :--- | :--- |
| `origin` | `string` | `LIVE_API` \| `CACHE_STALE` \| `SIMULATED` |
| `fetchedAt` | `string` | ISO 8601 UTC |
| `currentTempC`, `humidityPct`, `windKmh`, `gustKmh`, `uvIndex` | `number` | Mesures actuelles |
| `stormRiskIn3h` | `boolean` | Rafales prévues > 60 km/h dans les 3h |
| `heatRiskIndex` / `heatRiskLevel` | `number` / `StatusLevel` | Indice de risque chaleur **indicatif** |
| `hourlyForecast24h` / `dailyForecast7d` | `WeatherForecastPoint[]` | Prévisions (`time`, `tempC`, `windKmh`, `gustKmh`, `humidityPct?`, `uvIndex?`, `weatherCode?`, `precipitationProbPct?`) |

### `HealthMeasurement`
| Champ | Type | Description |
| :--- | :--- | :--- |
| `heartRateBpm` | `number` | Fréquence cardiaque |
| `bodyTempC` | `number?` | Température corporelle si capteur présent |
| `activityLevel` | `string` | `REST` \| `MODERATE` \| `HIGH` |
| `hydrationEstimatePct` | `number?` | Estimation informative |
| `fatigueLevel` | `1 \| 2 \| 3 \| 4 \| 5?` | Auto-évaluation |
| `symptoms` / `notes` | `string[]?` / `string?` | Rapport manuel |
| `recordedAt` | `string` | ISO 8601 UTC |

### `VigilanceScore` (calculé par le mobile, affiché par le web)
| Champ | Type | Description |
| :--- | :--- | :--- |
| `score` | `number` | Score global `/100` |
| `components` | `VigilanceComponents` | `{ reaction, activity, gait, alertResponsiveness, physiology }` (0-100) |
| `timestamp` | `string` | ISO 8601 UTC |
| `immobilityDetected` | `boolean` | Alerte d'immobilité prolongée |
| `immobilityMinutes` | `number?` | Durée d'immobilité |
| `sourceLabel` | `string` | Ex. `Source : application mobile (simulée)` |

### `ResourceItem`
| Champ | Type | Description |
| :--- | :--- | :--- |
| `name` | `string` | Nom de la ressource |
| `category` | `ResourceCategory` | `WATER`, `FOOD`, `ENERGY`, `BATTERY`, `MEDICAL`, `EQUIPMENT` |
| `quantity` / `maxQuantity` / `minThreshold` | `number` | Niveaux et seuils |
| `unit` | `string` | `L`, `kcal`, `%`, `unités`, etc. |
| `dailyConsumption` | `number` | Hypothèse de consommation journalière |
| `assumptionNote` | `string` | Hypothèse affichée à l'utilisateur |

### `Outing` & `OutingItem`
| Champ | Type | Description |
| :--- | :--- | :--- |
| `title` | `string` | Nom de la sortie |
| `durationHours` | `number` | Durée prévue |
| `difficulty` | `string` | `EASY` \| `MODERATE` \| `EXTREME` |
| `mode` | `string` | `ON_FOOT` \| `WITH_QRX16` |
| `expectedTempC` | `number` | Température prévue |
| `status` | `string` | `PLANNED` \| `IN_PROGRESS` \| `COMPLETED` \| `POSTPONED` |
| `packItems` | `OutingItem[]` | Paquetage calculé (`{ id, label, category, recommendedQuantity, unit, checked, indicativeNote? }`) |
| `equipmentReady` / `blockingIssues` | `boolean` / `string[]` | Contrôle matériel |

### `PlannedTask`
| Champ | Type | Description |
| :--- | :--- | :--- |
| `title` | `string` | Titre de la tâche |
| `category` | `string` | `ENERGIE`, `SANTE`, `SURVIE`, `CAMP`, `ROBOTS` |
| `recurrence` | `string` | `DAILY` \| `WEEKLY` \| `ONCE` |
| `dueAt` | `string` | Échéance ISO 8601 UTC |
| `status` | `string` | `FAIT` \| `A_FAIRE` \| `EN_RETARD` |
| `steps` | `TaskChecklistStep[]` | Protocole en cases à cocher |
| `proofNote` | `string?` | Preuve optionnelle |

### `RobotStatus` & `RobotTelemetry`
| Champ | Type | Description |
| :--- | :--- | :--- |
| `robotName` | `'QrX16' \| 'CH2019'` | Identifiant robot |
| `batteryPct` | `number` | Niveau batterie (0-100) |
| `operationalStatus` | `string` | `NOMINAL` \| `WARNING` \| `CRITICAL` \| `OFFLINE` |
| `availableSensors` | `string[]` | Capteurs réellement installés |
| `snakeAlertDetected` | `boolean?` | Détection serpent (dépend des capteurs installés sur CH2019) |

### `EmergencyEvent` (SOS)
| Champ | Type | Description |
| :--- | :--- | :--- |
| `sosState` | `SosState` | `LOCAL_ACTIVATED` → `QUEUED_OFFLINE` → `TRANSMITTED` → `ACKNOWLEDGED` |
| `latitude` / `longitude` | `number` | Position au déclenchement |
| `reason` | `string` | Motif |
| `activatedAt` / `transmittedAt` / `acknowledgedAt` | `string?` | Horodatages ISO 8601 UTC |

### `AssistanceMessage`
| Champ | Type | Description |
| :--- | :--- | :--- |
| `senderRole` | `'EXPLORER' \| 'REMOTE_OPERATOR'` | Rôle émetteur |
| `content` | `string` | Contenu du message |
| `deliveryState` | `'SENT_LOCAL' \| 'QUEUED' \| 'DELIVERED'` | État d'acheminement |
| `sentAt` | `string` | ISO 8601 UTC |

---

## 3. Endpoints REST prévus (Spring Boot)

| Domaine | Méthode | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Alertes** | `GET` | `/api/alerts` | Liste paginée/filtrable des alertes |
| | `POST` | `/api/alerts` | Créer / remonter une alerte |
| | `PATCH` | `/api/alerts/{id}/acknowledge` | Acquitter une alerte |
| | `PATCH` | `/api/alerts/{id}/resolve` | Résoudre une alerte |
| **Géolocalisation** | `GET` | `/api/locations` | Dernières positions (explorateur, camp, QrX16, CH2019) |
| | `POST` | `/api/locations` | Envoyer un point GPS (mobile / robot) |
| | `GET` | `/api/locations/history` | Historique des traces GPS |
| **Météo** | `GET` | `/api/weather/current` | Snapshot météo (cache serveur ou Open-Meteo) |
| **Santé** | `GET` / `POST` | `/api/health/measurements` | Mesures physiologiques & rapports manuels |
| **Vigilance** | `GET` | `/api/vigilance` | Historique des scores de vigilance |
| | `POST` | `/api/vigilance` | Réception d'un score calculé par le mobile |
| **Ressources** | `GET` | `/api/resources` | Inventaire et autonomie |
| | `POST` | `/api/resources/{id}/consume` | Enregistrer une consommation |
| **Sorties** | `GET` / `POST` | `/api/outings` | Préparation et suivi des sorties |
| **Tâches** | `GET` / `POST` | `/api/tasks` | Liste des tâches planifiées |
| | `PATCH` | `/api/tasks/{id}` | Mise à jour statut / étapes / preuve |
| **Robots** | `GET` | `/api/robots` | Statut QrX16 et CH2019 |
| | `GET` / `POST` | `/api/robots/{name}/telemetry` | Flux télémétrie robot |
| **Urgences SOS** | `POST` | `/api/emergencies/sos` | Déclencher un SOS |
| | `PATCH` | `/api/emergencies/sos/{id}/acknowledge` | Acquittement par le QG |
| **Assistance QG** | `GET` / `POST` | `/api/assistance/messages` | Messagerie bidirectionnelle Explorateur ↔ QG |
| **Authentification** | `POST` | `/api/auth/login` | Connexion (`email`, `password`) → `{ token, user: UserProfile }` |
| | `POST` | `/api/auth/register` | Inscription publique (`{ email, password, displayName }`, rôle forcé `EXPLORER`) → `{ token, user: UserProfile }` (`201`) |
| | `GET` | `/api/auth/me` | Profil utilisateur courant (`UserProfile`) |
| **Expédition** | `GET` | `/api/expedition/current` | Résumé de l'expédition (`ExpeditionSummary`) |
| **Règles d'alerte** | `GET` | `/api/alerts/rules` | Liste des règles structurées (`AlertRule[]`) |
| **Synchronisation** | `POST` | `/api/sync` | Lot d'éléments hors ligne (`SyncQueueItem[]`) → `{ syncedIds: string[] }` |

### Structure de `SyncQueueItem` (`POST /api/sync`)
```json
{
  "items": [
    {
      "id": "sync-1733256000000-1234",
      "entityType": "HEALTH_REPORT | OUTING | TASK | RESOURCE | SOS | MESSAGE | ALERT",
      "entityId": "uuid",
      "action": "CREATE | UPDATE | CONSUME",
      "payload": {},
      "createdAt": "2026-12-03T19:00:00.000Z"
    }
  ]
}
```
