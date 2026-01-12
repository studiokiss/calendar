# calendar

Sondage de disponibilités auto-hébergé. On crée un événement avec des dates et un créneau horaire, on partage un lien, les participants cochent leurs dispos, et on voit le chevauchement.

## Installation

Node.js >= 20 requis.

```sh
git clone https://github.com/studiokiss/calendar.git
cd calendar
npm ci
cp .env.example .env  # remplir les secrets
npm run create-admin
npm run build
npm start
```

## Utilisation

### Docker

Remplir les variables dans `.env`, puis :

```sh
docker compose up -d
```

L'app tourne sur `http://localhost:3000`.

Formulaire de vote public : `GET /e/:shareToken`

### Sans Docker

```sh
NODE_ENV=production npm run start:prod
```

Port par défaut : `4400` en dev, `3000` dans l'image Docker.

## Configuration

Tout passe par des variables d'environnement. Les variables marquées "prod" sont obligatoires quand `NODE_ENV=production` (des valeurs de dev sont utilisées sinon).

| Variable | Requis | Défaut | Description |
|---|---|---|---|
| `SESSION_SECRET` | prod | — | Secret de signature des cookies |
| `JWT_SECRET` | prod | — | Secret de signature des tokens API |
| `ADMIN_USERNAME` | non | `admin` | Nom d'utilisateur admin |
| `ADMIN_PASSWORD_HASH` | non | `""` | Hash Argon2 du mot de passe admin. Sans cette valeur, le login admin est désactivé. |
| `DATABASE_PATH` | non | `./data/calendar.db` | Chemin du fichier SQLite |
| `PORT` | non | `4400` | Port HTTP |
| `APP_URL` | non | `http://localhost:4400` | URL publique de l'app |
| `LOG_LEVEL` | non | `info` | Niveau de log Pino |
| `RATE_LIMIT_WINDOW_MS` | non | `60000` | Fenêtre de rate limiting (ms) |
| `RATE_LIMIT_MAX_REQUESTS` | non | `60` | Requêtes par fenêtre |
| `WEBHOOK_SECRET` | prod | — | Secret HMAC-SHA256 pour signer les webhooks sortants |
| `WEBHOOK_TIMEOUT_MS` | non | `5000` | Timeout des webhooks (ms) |
| `WEBHOOK_MAX_RETRIES` | non | `3` | Nombre de tentatives webhook |
| `TRUST_PROXY` | non | — | Mettre à `1` derrière un reverse proxy |
| `BACKUP_DIR` | non | `./backups` | Dossier des sauvegardes (`npm run db:backup`) |
| `BACKUP_MAX_COUNT` | non | `7` | Nombre de sauvegardes conservées |

### Compte admin

Créer ou réinitialiser le compte admin :

```sh
npm run create-admin
```

La commande affiche une clé API. À conserver, elle n'est affichée qu'une fois.

### Webhooks

Les événements émettent `event.created`, `event.updated`, `event.deleted`, `participant.created`, `participant.updated`, `participant.deleted`. Les payloads sont signés en HMAC-SHA256 avec `WEBHOOK_SECRET`. Les webhooks Discord sont aussi supportés par événement.

### Migrations

```sh
npm run db:generate   # générer une migration depuis le schéma
npm run db:migrate    # appliquer les migrations
npm run db:studio     # ouvrir Drizzle Studio
```

## Développement

```sh
npm run dev           # tsx watch, port 4400
npm test              # vitest
npm run test:coverage
npm run lint
npm run typecheck
```

Les tests sont dans `tests/` (unitaires, intégration, sécurité). Vitest + supertest pour les tests HTTP.

## Routes

| Zone | Chemin | Auth |
|---|---|---|
| Vote public | `GET /e/:token` | aucune |
| Soumission participant | `POST /e/:token/participants` | aucune |
| Interface admin | `/admin/*` | cookie session |
| API REST | `/api/v1/*` | Bearer token |
| Health check | `GET /health` | aucune |

## Licence

[MIT](LICENSE)
