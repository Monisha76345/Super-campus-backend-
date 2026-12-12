# Environment configuration

Ticketor-style approach: validate env at boot (Zod), keep secrets on the backend, public vars only on the mobile app.

## Frontend (`supercampus_frontend/.env`)

| Key | Required | Notes |
|-----|----------|--------|
| `EXPO_PUBLIC_API_URL` | Yes | Absolute URL including `/api/v1` |
| `EXPO_PUBLIC_TENANT_ID` | Yes | Must match backend `DEFAULT_TENANT_ID` |
| `EXPO_PUBLIC_EMAIL_DOMAIN` | Yes | Must match `{TENANT}_EMAIL_DOMAIN` |
| `EXPO_PUBLIC_CAMPUS_DISPLAY_NAME` | No | UI fallback label |

Validated in `src/lib/config/public-env.ts`. Never put JWT, DB, SMTP, or ChangePay secrets here.

## Backend (`supercampus_backend/.env`)

Validated on Nest boot via `src/config/env.validation.ts` (`ConfigModule.forRoot({ validate })`).

Typed helper: inject `EnvService` from `src/config/env.service.ts`.

### Align with the app

| Frontend | Backend |
|----------|---------|
| `EXPO_PUBLIC_API_URL` ends with `/api/v1` | `API_PREFIX=api/v1` |
| `EXPO_PUBLIC_TENANT_ID` | `DEFAULT_TENANT_ID` |
| `EXPO_PUBLIC_EMAIL_DOMAIN` | `NMIT_EMAIL_DOMAIN` (or `{TENANT}_EMAIL_DOMAIN`) |

### ChangePay

Set all four together, or leave all empty:

- `CHANGEPAY_BASE_URL`
- `CHANGEPAY_THIRD_PARTY_ID`
- `CHANGEPAY_EXTERNAL_TOKEN`
- `CHANGEPAY_CLUSTER_ID`

### Production gates (enforced when `NODE_ENV=production`)

- `DB_SYNCHRONIZE` must be `false`
- JWT secrets must be strong (min 24 chars, not `change-me*`)

See `.env.example` for the full key list.
