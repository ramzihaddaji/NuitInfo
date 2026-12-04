# 04 — Règles métier à porter côté serveur

> Toutes les formules, seuils, validateurs et machines d'états ci-dessous sont extraits directement du code Angular.

---

## 1. Formules exactes

### 1.1 Paquetage d'eau (Sorties)
**FAIT** — `src/app/core/services/mock/mock-outings.service.ts:7-17` et `simulation.store.ts:86-90` :
```ts
coeff = difficulty === 'EASY' ? 1 : difficulty === 'MODERATE' ? 1.25 : 1.5;
hotBonus = expectedTempC > 40 ? 0.25 : 0; // configurable via WaterFormulaConfig
eauL = Number((durationHours * (0.5 + hotBonus) * coeff).toFixed(2));
```
- Rations alimentaires (`mock-outings.service.ts:40`) : `Math.max(1, Math.ceil(durationHours / 2))` portions.
- Contrôle batterie requis (`outings.page.ts:199`) : autonomie ≥ `durationHours * 1.5`.

### 1.2 Autonomie des ressources
**FAIT** — `src/app/core/services/mock/mock-resources.service.ts:6-15` et `simulation.store.ts:117-122` :
- En heures (pour `WATER`) : `quantity / (dailyConsumption / 24)` (arrondi à 1 décimale). Retourne `null` (ou `99` dans `SimulationStore`) si `dailyConsumption <= 0`.
- En jours (autres catégories) : `quantity / dailyConsumption` (arrondi à 1 décimale).

### 1.3 Indice de risque chaleur (indicatif)
**FAIT** — `src/app/core/services/weather.service.ts:39-48` :
```ts
index = Number((tempC + 0.1 * humidityPct).toFixed(1));
level = (index >= 45 || tempC >= 45) ? 'CRITICAL'
      : (index >= 38 || tempC >= 38) ? 'WARNING'
      : 'OK';
```
- Orage imminent (`weather.service.ts:138`) : `stormRiskIn3h = maxGust3h > 60` (km/h).

### 1.4 Vigilance (poids, référence personnelle, données périmées)
- **FAIT** — Poids par défaut (`simulation.store.ts:74-80`) : `{ reaction: 35, activity: 25, gait: 15, alertResponsiveness: 15, physiology: 10 }`. Validation (`mock-vigilance.service.ts:15-18`) : `Math.abs(sum - 100) < 0.001`.
- **FAIT** — Référence personnelle (`simulation.store.ts:73`) : `76` (moyenne simulée des 3 premiers jours).
- **RECOMMANDATION** : Côté serveur, calculer la référence personnelle comme la moyenne SQL des `vigilance_scores` des 3 premiers jours de l'expédition.

### 1.5 Tâches planifiées (`EN_RETARD` & taux de réalisation)
**FAIT** — `src/app/core/services/mock/mock-tasks.service.ts:7-16, 30-35` :
```ts
computeTaskStatus(task, nowMs):
  if (task.status === 'FAIT' || task.completedAt) return 'FAIT';
  return nowMs > new Date(task.dueAt).getTime() ? 'EN_RETARD' : 'A_FAIRE';
```
- Taux de réalisation : `all.length === 0 ? 100 : Math.round((doneCount / all.length) * 100)`.

### 1.6 Statut global de l'expédition
**FAIT** — `src/app/core/services/mock/mock-expedition.service.ts:20-27` :
Dérivé de la pire alerte `ACTIVE` : `CRITICAL` > `WARNING` > `INFO` > `OK` (si aucune alerte active).

---

## 2. Seuils et valeurs par défaut

| Paramètre | Valeur par défaut | Source (`fichier:ligne`) |
| :--- | :--- | :--- |
| Anti-répétition des alertes | `10` minutes | `mock-alerts.service.ts:22`, `alert-rule-engine.service.ts:27` |
| Score vigilance périmé | `5` minutes | `simulation.store.ts:81` |
| Position GPS perdue / périmée | `15` minutes | `simulation.store.ts:61`, `alert-rules.json:102` |
| Seuil FC max | `135` bpm | `simulation.store.ts:66` |
| Seuil température corporelle max | `38.5` °C | `simulation.store.ts:67`, `alert-rules.json:9` |
| Seuil hydratation min | `55` % | `simulation.store.ts:68` |
| Seuils ressources initiaux | Eau `8 L`, Nourriture `4 j`, Énergie `25 %`, Batterie `20 %`, Médical `40 %`, Équipement `50 %` | `simulation.store.ts:435-515` |
| Blocage départ sortie (chaleur) | `expectedTempC >= 45` °C | `outings.page.ts:363` |

---

## 3. Machines d'états (Schémas Mermaid)

### 3.1 SOS (`EmergencyEvent.sosState` — `mock-emergency.service.ts:27,59-92`)
```mermaid
stateDiagram-v2
    [*] --> LOCAL_ACTIVATED: "Confirmation 2 temps (EXPLORER)"
    LOCAL_ACTIVATED --> QUEUED_OFFLINE: "Si hors ligne"
    LOCAL_ACTIVATED --> TRANSMITTED: "Si en ligne"
    QUEUED_OFFLINE --> TRANSMITTED: "Reprise réseau / sync"
    TRANSMITTED --> ACKNOWLEDGED: "Acquittement QG (REMOTE_OPERATOR / ADMIN)"
```
- **Transition interdite** : passer directement à `TRANSMITTED` sans transmission réseau réelle (`alerts.page.ts:40`).

### 3.2 Alertes (`Alert.status` — `mock-alerts.service.ts:99-125`)
```mermaid
stateDiagram-v2
    [*] --> ACTIVE: "Règle ou SOS"
    ACTIVE --> ACKNOWLEDGED: "Bouton Acquitter / J'AI VU (Tous)"
    ACTIVE --> RESOLVED: "Bouton Résoudre"
    ACKNOWLEDGED --> RESOLVED: "Bouton Résoudre"
```

### 3.3 Sorties (`Outing.status` — `outings.page.ts:230-245`, `operations.model.ts:24`)
```mermaid
stateDiagram-v2
    [*] --> PLANNED
    PLANNED --> IN_PROGRESS: "Démarrer (si 0 problème bloquant et temp < 45°C)"
    PLANNED --> POSTPONED: "Reporter"
    IN_PROGRESS --> COMPLETED: "Clôture sortie"
```

### 3.4 Tâches (`PlannedTask.status` — `mock-tasks.service.ts:7-16`)
```mermaid
stateDiagram-v2
    [*] --> A_FAIRE
    A_FAIRE --> EN_RETARD: "now > dueAt (calculé)"
    A_FAIRE --> FAIT: "Toutes cases cochées ou Marquer FAIT"
    EN_RETARD --> FAIT: "Toutes cases cochées ou Marquer FAIT"
```

### 3.5 Messages QG & Assistance `QrX16`
- **Messages** (`mock-assistance.service.ts:22`) : `SENT_LOCAL` → `QUEUED` (si hors ligne) → `DELIVERED` (si en ligne / après sync).
- **Commande `QrX16`** (`mock-robots.service.ts:14-24`) : `IDLE` → `SENT_LOCAL` → `PENDING` (hors ligne) ou `ACCEPTED` (retour robot). **Règle « jamais »** : jamais lancée automatiquement lors d'une alerte d'immobilité (`vigilance.page.ts:75`).

---

## 4. Validations de formulaires (à reproduire en Bean Validation)

| Formulaire | Champ & Règle Angular | Annotation Bean Validation proposée | Source |
| :--- | :--- | :--- | :--- |
| Login | `email`: `required, email` ; `password`: `required, minLength(4)` | `@NotBlank @Email` ; `@NotBlank @Size(min=4)` | `login.page.ts:136-137` |
| Rapport santé | `fatigueLevel`: `required, min(1), max(5)` | `@NotNull @Min(1) @Max(5)` | `health.page.ts:212` |
| Seuils santé | `maxHeartRateBpm` (90..200), `maxBodyTempC` (37..41), `minHydrationPct` (20..90) | `@Min` / `@Max` correspondants | `health.page.ts:218-220` |
| Consommation | `resourceId` (`required`), `amount` (`min(0.1)` et `<= target.quantity`) | `@Positive`, contrôle stock en service (`409 Conflict` si dépassé) | `resources.page.ts:138-152` |
| Nouvelle tâche | `title`: `required, minLength(3)` ; `category`, `recurrence`: `required` | `@NotBlank @Size(min=3)` ; `@NotNull` | `outings.page.ts:392-395` |
| Poids vigilance | 5 poids `0..100` + somme exacte `=== 100` | `@Min(0) @Max(100)` + contrainte classe `@ValidVigilanceWeights` | `vigilance.page.ts:207-213` |
| Réglages | `antiRepeatMinutes`: `1..120` | `@Min(1) @Max(120)` | `settings.page.ts:105-107` |

---

## 5. Moteur de règles d'alerte (`src/assets/alert-rules.json`)

**FAIT** — Schéma JSON (`alert.model.ts:29-50`, `alert-rule-engine.service.ts:54-113`) :
- Combinateurs récursifs : `all` (ET logique) / `any` (OU logique).
- Feuilles : `{ field: string, op: '>' | '>=' | '<' | '<=' | '==' | '!=', value: number | string | boolean }`.
- **Interdiction absolue** : aucun `eval()`, `new Function()`, ni **SpEL** Spring sur du texte utilisateur. Utiliser un évaluateur AST typé identique à `AlertRuleEngineService`.

**Contexte exact produit par `SimulationStore.buildRuleContext()` (`simulation.store.ts:165-200`)** :
`physio.bodyTemp`, `physio.heartRate`, `camp.temp`, `robots.qrx16.battery`, `robots.ch2019.battery`, `robots.ch2019.snakeDetected`, `weather.gust3h`, `resources.waterHoursLeft`, `mobile.vigilanceScore`, `mobile.gpsLostMinutes`, `tasks.overdueCount`.

**Les 8 règles de `src/assets/alert-rules.json:1-108`** :
1. `heatstroke` (`CRITICAL`, `HEALTH_ALERT`) : `physio.bodyTemp > 38.5` AND `camp.temp > 45`
2. `snake_detected` (`CRITICAL`, `ROBOT_ALERT`) : `robots.ch2019.snakeDetected == true`
3. `storm` (`WARNING`, `TEMPERATURE_ALERT`) : `weather.gust3h > 60`
4. `dehydration` (`WARNING`, `WATER_ALERT`) : `resources.waterHoursLeft < 6`
5. `low_battery_robot` (`WARNING`, `BATTERY_ALERT`) : `robots.qrx16.battery < 20` OR `robots.ch2019.battery < 20`
6. `low_vigilance` (`WARNING`, `HEALTH_ALERT`) : `mobile.vigilanceScore < 40`
7. `task_overdue` (`WARNING`, `ROBOT_ALERT`) : `tasks.overdueCount > 0`
8. `gps_lost` (`CRITICAL`, `GPS_ALERT`) : `mobile.gpsLostMinutes > 15`

**RECOMMANDATION** : Évaluer ces règles **côté serveur** lors de l'ingestion des données (mobile/robots/tâches) pour persister l'alerte et la pousser en WebSocket au QG, tout en conservant l'évaluateur client en mode hors ligne.
