# 05 — Authentification, Autorisations & Sécurité

> **Règle de sécurité** : aucun mot de passe ni jeton réel n'est copié dans ce document.

---

## 1. Flux d'authentification tel que codé

**FAIT** :
1. **Redirection initiale** : toutes les routes sous `ShellComponent` sont protégées par `authGuard` (`src/app/app.routes.ts:14`, `src/app/core/guards/auth.guard.ts:6-13`). Si `AUTH_API.isAuthenticated()` est faux, redirection vers `/login`.
2. **Connexion** : `LoginPage` appelle `authApi.login(email, password)` (`login.page.ts:144`) ou `authApi.loginAsDemo(role)` (`login.page.ts:151`).
3. **Stockage du jeton** : `MockAuthService` stocke le profil utilisateur (`explorer_sim_user`) et un jeton factice (`explorer_sim_token`) dans `sessionStorage` et en signal mémoire (`mock-auth.service.ts:5-6, 57-63`).
4. **Intercepteur HTTP** : `authInterceptor` (`src/app/core/interceptors/auth.interceptor.ts:11-32`) :
   - Ajoute `Authorization: Bearer <token>` sur toute requête sauf `https://api.open-meteo.com` (`auth.interceptor.ts:15, 19-20`).
   - Sur erreur HTTP `401` (hors Open-Meteo), appelle `auth.logout()` et redirige vers `/login` (`auth.interceptor.ts:25-27`).
5. **Refresh token** : **NON TROUVÉ** dans `AuthApi` (`api-tokens.ts:22-30`).
6. **Expiration de session** : **NON TROUVÉ** côté client ; gérée uniquement par réponse `401` du serveur.

---

## 2. Matrice Rôle × Route & Rôle × Action

### 2.1 Accès aux routes (`app.routes.ts` & `shell.component.ts`)
**FAIT** :
- `/login`, `/404` : public (`app.routes.ts:7, 88`).
- `/dashboard`, `/map`, `/weather`, `/health`, `/vigilance`, `/alerts`, `/resources`, `/outings`, `/robots`, `/settings` : tous les rôles authentifiés (`authGuard`).
- `/remote` (QG Star Command) : `roleGuard(['REMOTE_OPERATOR', 'ADMIN'])` (`app.routes.ts:72`). *Note* : dans `ShellComponent` (`shell.component.ts:58`), le lien `QG` n'est affiché dans la sidebar que pour `REMOTE_OPERATOR` (pas `ADMIN`), bien que `roleGuard` autorise `ADMIN`.
- `/demo` : `roleGuard(['ADMIN'])` (`app.routes.ts:78`), lien affiché uniquement pour `ADMIN` (`shell.component.ts:59`).

### 2.2 Matrice Rôle × Action (à imposer côté serveur avec `@PreAuthorize`)
**DÉDUIT / RECOMMANDATION** — Tout ce qui est ci-dessous n'est actuellement protégé **QUE** par des guards Angular (ou la visibilité UI) :

| Ressource / Action | `EXPLORER` | `REMOTE_OPERATOR` | `ADMIN` |
| :--- | :--- | :--- | :--- |
| Lire cockpit, carte, météo, alertes, ressources, sorties, robots | Oui | Oui | Oui |
| Lire mesures santé (`GET /api/health/measurements`) | Oui | Oui (**LECTURE SEULE** — `remote.page.ts:81`) | Oui |
| Créer rapport santé / seuils (`POST /api/health/measurements`) | Oui | **NON (403)** | Oui |
| Enregistrer consommation ressource / sorties / tâches | Oui | **NON (403)** | Oui |
| Déclencher SOS (`POST /api/emergencies/sos`) | Oui | Non (ou urgence QG) | Oui |
| Acquitter SOS (`PATCH /api/emergencies/sos/{id}/acknowledge`) | **NON (403)** | Oui (`remote.page.ts:44`) | Oui |
| Acquitter / Résoudre alerte normale | Oui | Oui | Oui |
| Envoyer message assistance (`POST /api/assistance/messages`) | Oui | Oui | Oui |
| Gérer règles / scénarios démo | Non | Non | Oui |

---

## 3. Comptes de démo existants

**FAIT** — Trois comptes de démo sont définis dans `src/app/core/services/mock/mock-auth.service.ts:8-33` et sélectionnables sur `src/app/features/login/login.page.ts:95-123` :
- Un compte rôle `EXPLORER`
- Un compte rôle `REMOTE_OPERATOR`
- Un compte rôle `ADMIN`

**RECOMMANDATION** : En production, supprimer l'accès rapide démo du build prod (via `environment.prod.ts`) ou le désactiver côté Spring Boot (`@Profile("dev")`).

---

## 4. Données sensibles, Audit Log & Risques Frontend

- **Données sensibles** :
  - `HealthMeasurement` (données physiologiques, symptômes, fatigue) et `GeoPosition` (localisation temps réel).
  - **FAIT** : `RemotePage` affiche la santé explicitement en **LECTURE SEULE** (`remote.page.ts:81-83`).
- **Éléments d'audit log suggérés côté serveur (DÉDUIT)** :
  - Connexions / échecs `401` (`POST /api/auth/login`)
  - Déclenchement et acquittement SOS (`EmergencyEvent`)
  - Acquittement / résolution d'alertes `CRITICAL` (`Alert`)
  - Rapports manuels de santé et changements de seuils
  - Demandes d'assistance `QrX16`
- **CORS, Proxy dev & Variables d'environnement** :
  - `proxy.conf.json` : **NON TROUVÉ** (vérifié à la racine du projet).
  - `src/environments/` : **NON TROUVÉ**.
  - **RECOMMANDATION** : Configurer CORS sur Spring Boot pour `http://localhost:4200` (dev) et l'origine de prod, avec `Authorization` et `Content-Type` autorisés. Créer `proxy.conf.json` (`/api` → `http://localhost:8080`) lors du branchement HTTP.
- **Risques frontend identifiés** :
  1. `sessionStorage` est vulnérable au XSS si une faille d'injection apparaissait (actuellement aucun `innerHTML` non maîtrisé n'est utilisé).
  2. Le sélecteur de rôle dans le menu utilisateur (`shell.component.ts:103`) permet de changer de rôle localement sans ré-authentification : à supprimer dès le branchement JWT réel.
  3. Les comptes de démo sont inclus dans le bundle frontend (`mock-auth.service.ts:8-33`).
