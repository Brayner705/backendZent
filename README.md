# ZentDinero

Aplicación de finanzas personales para organizar ingresos, gastos, deudas, préstamos y metas de
ahorro. Frontend en Angular 20 + Capacitor y API en Node.js/Express con MongoDB.

## Stack

- **Frontend:** Angular 20 (standalone, signals, lazy routes), ngx-mask, ApexCharts, Capacitor 8.
- **Backend:** Node.js, Express 5, Mongoose 9, JWT, bcrypt, Helmet, express-rate-limit.
- **Base de datos:** MongoDB (Atlas en producción; replica set recomendado para transacciones).
- **Jobs:** Vercel Cron → `GET /tasks/daily` (sin `node-cron`).

## Estructura

```
src/                     Frontend Angular
  app/services/          Session, income, spent, debt, loan, goal, exchange rate, toast
  app/pages/             Dashboard, ingresos, gastos, deudas, por cobrar, ahorro, auth
  app/interfaces/        Tipos de entidades y respuestas de la API
  environments/          URLs de API para desarrollo y producción
backend/                 API Express
  routes/                Endpoints
  models/                Esquemas Mongoose
  jobs/                  Tareas diarias, intereses y archivado
  services/              Tasas de cambio con caché
  scripts/               Migración de índices, auditoría y ejecución manual de tareas
TAREAS.md                Backlog y estado de las fases
```

## Requisitos

- Node.js 20+
- pnpm 10+ (frontend) y npm (backend)
- MongoDB 6+ (local o Atlas)

## Configuración local

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Completa `backend/.env`:

```env
PORT=3000
MONGO_URL=mongodb+srv://usuario:password@cluster/base-de-datos
JWT_SECRET=una-cadena-aleatoria-larga
CRON_SECRET=otra-cadena-aleatoria
CORS_ORIGINS=http://localhost:4200,https://localhost,capacitor://localhost
```

```bash
npm run dev
```

Si el puerto 3000 está ocupado, cambia `PORT` y el `apiUrl` de
`src/environments/environment.ts` (por ejemplo a 3001).

### 2. Frontend

```bash
pnpm install
pnpm start
```

Abre `http://localhost:4200/`.

## Scripts

### Frontend

| Comando             | Descripción                      |
| ------------------- | -------------------------------- |
| `pnpm start`        | Servidor de desarrollo           |
| `pnpm build`        | Build de producción              |
| `pnpm test`         | Tests con Karma/ChromeHeadless   |
| `pnpm lint`         | ESLint + reglas de Angular       |
| `pnpm format`       | Prettier sobre el proyecto       |
| `pnpm format:check` | Verifica el formato sin escribir |

### Backend

| Comando                          | Descripción                                                   |
| -------------------------------- | ------------------------------------------------------------- |
| `npm run dev`                    | Servidor con recarga automática                               |
| `npm start`                      | Servidor en producción                                        |
| `npm test`                       | Tests con `node:test`                                         |
| `npm run migrate:indexes`        | Sincroniza índices (incluye `historyarchives`)                |
| `npm run migrate:currency`       | Migra saldos, semanas y registros al modelo multi-moneda      |
| `npm run audit:loans`            | Reporte de préstamos duplicados/inconsistentes (solo lectura) |
| `npm run tasks:daily`            | Ejecuta las tareas diarias manualmente                        |
| `npm run tasks:daily -- --force` | Fuerza todas las tareas (solo desarrollo/pruebas)             |

## API

- Públicas: `POST /auth/user/record`, `POST /auth/user/login`, `POST /auth/user/logout`,
  `GET /exchange-rate`, `GET /health`, `GET /tasks/daily` (protegida por `CRON_SECRET`).
- El login crea una cookie de sesión `zent_session` **httpOnly** (`Secure` y `SameSite=None` en
  producción); el JWT no se devuelve en el JSON ni se guarda en `localStorage`.
- Protegidas con la cookie de sesión: `/income`, `/spent`, `/debts`, `/loand`, `/goal`,
  `/history`, `/profile`, `/auth/dashboard` y `GET /auth/session`. Las peticiones que modifican
  datos exigen además la cabecera `X-Requested-With: ZentApp` como protección CSRF.
- `POST /profile/reset` borra los datos financieros del usuario y conserva su cuenta;
  `PUT /profile/balance-settings` activa o desactiva si deudas, préstamos y ahorros afectan al
  saldo.
- El backend identifica al usuario por el `sub` del JWT; no se acepta `user_id` desde la URL.
- Monedas soportadas: `VES` (Bs), `USD` ($) y `PEN` (S/). Cada usuario tiene saldos y totales
  semanales independientes por moneda; deudas, préstamos, metas y movimientos guardan su moneda.

## Tareas programadas

`vercel.json` programa una única llamada diaria a las **01:00 de Caracas** (`0 5 * * *` UTC):

- día 1 → reinicia acumulados semanales,
- día 15 y último del mes → aplica intereses,
- lunes → archiva en `historyarchives` el historial con más de 7 días (nunca borra sin respaldar).

Vercel envía `Authorization: Bearer $CRON_SECRET` cuando la variable está configurada.

## Tests

```bash
# Backend: importes, fechas/semanas, jobs (integración con MongoDB)
cd backend && npm test

# Frontend
pnpm test
```

Los tests de integración de jobs/transacciones requieren un MongoDB accesible. Para transacciones
reales se necesita un replica set (Atlas lo es); en un mongod local sin replica set la API usa un
fallback sin transacciones.

## Despliegue

### Backend (Vercel)

Variables de entorno: `MONGO_URL`, `JWT_SECRET`, `CRON_SECRET`, `CORS_ORIGINS`.

Tras desplegar:

```bash
# Con la base accesible
npm run migrate:indexes
npm run audit:loans
```

### Frontend

`ng build` usa `src/environments/environment.prod.ts` (URL de la API de producción). Para
Capacitor:

```bash
pnpm build
pnpm exec cap sync android
npx cap open android
```

#### Generar el APK

Requisitos: **JDK 21** (el JBR de Android Studio sirve), Android SDK 36 y conexión para que el
wrapper descargue Gradle 8.14.3. Si `java -version` muestra otra versión, apunta `JAVA_HOME` al
JDK 21 antes de compilar:

```bash
pnpm build
pnpm exec cap sync android
cd android
./gradlew assembleDebug
```

El APK de depuración queda en `android/app/build/outputs/apk/debug/app-debug.apk`. Para distribuir
usa `assembleRelease` con tu propio keystore configurado en `android/app/build.gradle`.

## Seguridad

- `.env` está ignorado por Git; **nunca** subas secretos.
- Rota `MONGO_URL`, `JWT_SECRET` y `CRON_SECRET` si se exponen.
- El login tiene rate limit, contraseñas con bcrypt, Helmet, CORS restringido y validación de
  importes/entradas.
- La sesión vive en una cookie `httpOnly` (no accesible desde JavaScript) con CORS restringido,
  credenciales y protección CSRF por cabecera propia. En desarrollo local la cookie usa
  `SameSite=Lax` sobre HTTP; en producción requiere HTTPS y `CORS_ORIGINS` con los orígenes web
  exactos (los orígenes de Capacitor `https://localhost` y `capacitor://localhost` ya se permiten).

## Estado del proyecto

El backlog detallado (fases completadas y pendientes) está en **[TAREAS.md](./TAREAS.md)**.
