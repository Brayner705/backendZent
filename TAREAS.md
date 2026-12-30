# Tareas — ZentDinero

Última actualización: 2026-12-30

Leyenda: `[x]` hecho · `[ ]` pendiente · `[!]` requiere tu acción (no se puede hacer desde el código).

---

## ✅ Fase 1 — Seguridad (hecha)

- [x] Middleware `requireAuth` que valida el JWT y expone `req.userId` (`backend/auth.js`).
- [x] JWT firmado con `sub: user._id`; rutas sin `:user_id` en la URL (se cierra el IDOR).
- [x] Interceptor en Angular que envía `Authorization: Bearer` y maneja el 401 (`src/app/interceptors/auth-interceptor.ts`).
- [x] Logout en Ajustes del dashboard y estado de sesión compartido.
- [x] Helmet, CORS restringido, rate limit en login/registro, límite de body, handlers 404/error global.
- [x] Validación de tipos en login/registro (bloquea NoSQL injection); login unificado a 401.
- [x] Hash de contraseña oculto (`select: false` + `toJSON`).
- [x] Logs que imprimían token/secreto/headers eliminados.
- [x] `JWT_SECRET` rotado en `.env` local + `backend/.env.example`.
- [x] `app.js` separado de `main.js` para testear sin conexión.

## ✅ Fase 2 — Integridad del dinero (hecha y validada)

- [x] Helper `backend/utils/money.js` + tests (`parseAmount`, `round2`, `percentage`, sumas/restas). **9/9 OK.**
- [x] Todos los endpoints validan y normalizan importes (income, spent, debts, loans, goals, history).
- [x] Se acabó la concatenación de strings (`totalMoney += "10.000,50"`).
- [x] El frontend convierte los valores de las máscaras a `number` antes de enviarlos.
- [x] Deudas: se valida el sobrepago **antes** de tocar saldo/historial.
- [x] Deudas: corregido `.select('-interest')` que forzaba siempre la rama de interés.
- [x] Deudas/préstamos: porcentajes 0–100 y redondeo a 2 decimales.
- [x] Préstamos: corregido el doble descuento del endpoint legacy; abonos validados antes de acreditar.
- [x] Metas: porcentaje calculado en servidor y validación de montos.
- [x] Historial: el importe registrado coincide con lo realmente descontado/acreditado.
- [x] `nameDebts`/`nameGoal`: únicos por usuario, no globalmente.
- [x] Índices compuestos en deudas, metas, préstamos e historial.
- [x] **Migración de índices ejecutada en la base real** (`npm run migrate:indexes`): se eliminaron `nameDebts_1` y `nameGoal_1` globales.
- [x] **E2E real contra MongoDB: 29/29 pruebas OK** (ingresos, gastos, metas, deudas, préstamos, sobrepagos, aislamiento entre usuarios e índices compuestos).

## ✅ Fase 4 — Arquitectura (hecha)

- [x] `AuthService` (god service) dividido en `SessionService`, `IncomeService`, `SpentService`, `DebtService`, `LoanService` y `GoalService`.
- [x] Saldo movido a `services/balance.ts`; estado de sesión en `services/session.ts`.
- [x] Respuestas HTTP tipadas (`interfaces/api.ts`, `debts.ts`, `goal.ts`, `loan.ts`, `history.ts`); se eliminaron los `any` de las llamadas.
- [x] Formularios tipados con `NonNullableFormBuilder` y `getRawValue()`.
- [x] Lazy loading de todas las rutas (`loadComponent`). **Bundle inicial: 493 kB → 402 kB.**
- [x] `environment.ts` / `environment.prod.ts` + `fileReplacements`; eliminada la URL hardcodeada (`Enpoints.ts`).
- [x] Eliminado el `inject(App)` residual y el `setInterval` eterno de las tasas; ahora `ExchangeRateService.refresh()` con manejo de errores y sin logs.
- [x] Archivos obsoletos eliminados (`auth.ts`, `api-dolar-price.ts`, `Enpoints.ts`, interfaces viejas).
- [x] Test base de Angular actualizado; **Karma: 1/1 SUCCESS**.
- [x] Smoke test de UI con Chrome headless: home, login, registro, guard y wildcard **7/7 OK**, sin errores de consola.

## ✅ Fase 3 — Proyecto y calidad (hecha)

- [x] `.gitignore` reescrito: ya no ignora el frontend; sí ignora `node_modules`, `dist`, `.angular`, `.env`, PDFs, builds y `android/app/release`.
- [x] PDFs con datos financieros fuera del índice de Git.
- [x] **Proyecto versionado**: 5 commits (`chore` de setup, frontend, backend, artefactos Android y docs). Árbol de trabajo limpio.
- [x] **ESLint** con flat config de `angular-eslint` y **Prettier**; scripts `lint`, `format`, `format:check`. `pnpm lint` pasa sin errores.
- [x] Tests de frontend: app + utilidades de importes y contraste (**7/7**). Backend **17/17**.
- [x] Dependencias actualizadas dentro de rangos: Angular 20.3.36, Capacitor 8.7.1, `@capacitor/assets` 4.0.0. **`pnpm audit --prod`: 0 incidencias** y backend `npm audit`: 0.
- [x] `README.md` reescrito con setup real, variables, scripts, API, cron, despliegue y seguridad.
- [x] Eliminados `test.js`, `backend/logica vieja.ts`, `testCron.js`, el generador de PDFs y los artefactos de release de Android.
- [x] Decisión de gestores: **pnpm en el frontend y npm en el backend** para no romper el build independiente de Vercel.

### Fase 3 — Pendiente

- [ ] **CI (GitHub Actions)**: `pnpm lint`, `pnpm build`, `pnpm test`, `npm test` en cada PR.
- [ ] Automatizar los E2E de dinero/jobs (hoy validados manualmente contra MongoDB local/Atlas) dentro de CI con un replica set de servicio.
- [ ] Ampliar cobertura de tests de componentes y servicios de Angular.
- [ ] Revisar las **29 incidencias de `devDependencies`** del frontend (Angular CLI/MCP y `tar`): no afectan al bundle de producción, pero conviene actualizar cuando salga un parche compatible.

---

## ⚠️ Requiere tu acción (antes de desplegar)

- [!] **Rotar la contraseña de MongoDB en Atlas.** La actual sigue en `.env` desde el inicio y quedó expuesta. Actualiza `MONGO_URL` en local y en Vercel.
- [!] **Revisar la whitelist de Atlas.** La conexión volvió a fallar con “IP not whitelisted” tras el reinicio del entorno. Añade la IP actual (o usa `0.0.0.0/0` solo temporalmente).
- [!] **Configurar en Vercel:** `JWT_SECRET`, `CORS_ORIGINS` y **`CRON_SECRET`** (Vercel Cron lo usa para autenticar `/tasks/daily`).
- [!] **Ejecutar la migración de índices** con la base accesible (incluye `historyarchives`):
  ```bash
  cd backend
  npm run migrate:indexes
  npm run audit:loans
  ```
  El auditor es solo lectura: revisa duplicados de préstamos y montos imposibles antes de decidir si se crea el índice único.
- [!] **Subir los commits al remoto** (`git push`). Los 4 commits están hechos en local.
- [!] Tras desplegar, todos los usuarios deberán iniciar sesión de nuevo (cambia el secreto y el formato del token).

---

## ✅ Fase 2 — Integridad y consistencia (hecha y validada)

- [x] **Transacciones de MongoDB** en ingresos, gastos, abonos de deuda y abonos de préstamo. Todas las escrituras de una operación se confirman o se revierten juntas.
- [x] **Fallback para MongoDB sin replica set:** si el servidor no soporta transacciones (mongod local estándar), la operación se ejecuta sin sesión en vez de fallar. Probado en ambos escenarios.
- [x] **Tasa de cambio del servidor en pagos:** deudas y préstamos ya no aceptan `bcvPrice` del cliente; usan el servicio cacheado del backend. Un `bcvPrice` manipulado se ignora (probado con valor falso 1).
- [x] Frontend actualizado: `DebtUpdateInterface` y `LoanPayment` ya no envían la tasa.
- [x] **Semana del mes en `America/Caracas`** en ingresos y gastos (`getWeekOfMonthCaracas`), sin depender de la zona horaria del servidor.
- [x] **Nombres de préstamo duplicados rechazados** en la API (409) para que los abonos por nombre no sean ambiguos.
- [x] **Auditor de préstamos** (`npm run audit:loans`): reporta nombres duplicados por usuario y montos/porcentajes imposibles sin modificar datos. Probado con datos inconsistentes.
- [x] Validación: **17/17 tests unitarios**, **23/23 E2E con transacciones reales** (incluye rollback forzado), **9/9 fallback sin replica set**, build del frontend OK.

### Fase 2 — Pendiente

- [x] **Unificar el modelo de moneda (decisión de producto).** Resuelto con saldos y totales separados por moneda (`VES`, `USD`, `PEN`); ver Fase 7.
- [ ] **Céntimos enteros o `Decimal128`.** Hoy se mitiga con `round2`; eliminarlo del todo requiere migrar los campos y el contrato de la API.
- [ ] **Índice único de `nameLoand`** una vez ejecutado el auditor y deduplicados los datos históricos. La API ya bloquea duplicados nuevos.
- [ ] Revisar meses con **sexta semana**: el modelo solo tiene `totalWeek1..5` y la sexta cae en la semana 5.
- [ ] Ejecutar `npm run audit:loans` contra la base real cuando Atlas esté accesible.

## 🔜 Fase 4 — Pendiente

- [ ] Sustituir `localStorage` para el token por cookies httpOnly (o documentar el riesgo de XSS).
- [ ] Migrar a zoneless (`provideZonelessChangeDetection`) y quitar `zone.js`.
- [ ] Extraer la lógica de gráficas semanales duplicada entre `income` y `bills`.

## ✅ Fase 5 — UI/UX y accesibilidad (hecha y validada con capturas)

- [x] Sistema de diseño global: tokens de color/espaciado/radio/sombra, tipografía (Public Sans + Roboto Mono para importes), foco visible, `prefers-reduced-motion`, scrollbars y safe areas.
- [x] Shell con `100dvh`, navegación inferior rediseñada (6 ítems, 50px de alto, `aria-current`, foco y labels), skip link y gestión de foco al navegar.
- [x] Toasts propios (`ToastService` + contenedor `aria-live`): confirmaciones auto-dismiss, **errores persistentes hasta cerrarlos**, botón de cierre de 44px.
- [x] `alert()`/`confirm()` eliminados por completo.
- [x] Diálogos accesibles (`ModalDirective`): `role="dialog"`, `aria-modal`, foco inicial en el primer campo, trampa de Tab, cierre con Escape y retorno del foco.
- [x] Botones reales con `aria-label` en todos los iconos (nav, ajustes, cerrar modales, toasts); tarjetas clicables como `<button>` semánticos.
- [x] Formularios con **etiquetas visibles**, `autocomplete`, `inputmode`, errores inline y sin borrar los datos al fallar.
- [x] Estados vacíos consistentes en tablero, ingresos, gastos, deudas, ahorro y préstamos.
- [x] `index.html`: `lang="es"`, descripción, `theme-color`, `viewport-fit=cover`; se eliminó Josefin Sans y se mantienen solo las dos fuentes usadas.
- [x] Contraste del tema configurable validado (mínimo 4,5:1) con aviso persistente si no cumple; se descarta el tema no guardado en vez de usar `confirm()`.
- [x] Textos corregidos: "Deuda pagada", "Iniciar sesión", "Regístrate", "Hola, {{ username }}", "Préstamo", "Gráfica", etc.
- [x] Rediseño de Home, Login/Registro, Dashboard, Ingresos, Gastos, Deudas, Ahorro y Por cobrar con tarjetas, jerarquía tipográfica y layout móvil.
- [x] Gráficas: sin toolbar, labels legibles, sin rotación, animación más corta y `role="img"` con descripción.
- [x] **Tasas BCV/paralelo vía backend** (`GET /exchange-rate`, caché de 10 min): se corrigió el bloqueo CORS de la API externa y el tablero ya muestra las tasas reales.
- [x] Corregido que un enlace directo o recarga en `/income`, `/debts`, etc. redirigiera al tablero.
- [x] Corregido el selector de moneda (estaba asignando sobre un `signal`) y el "total" de deuda (mostraba el pendiente como si fuera el original).
- [x] **Historial completo** (`/history`): filtros por tipo, rango de fechas y búsqueda; paginación (10/20/50); **incluye los movimientos archivados**; exportación **CSV** con BOM y protección contra fórmulas. Accesible desde "Ver historial" en el tablero.
- [x] **Capacitor nativo:** botón atrás de Android (`@capacitor/app`), status bar (`@capacitor/status-bar`), splash (`@capacitor/splash-screen`) y `KeyboardResize.Body` en lugar de `None`. `cap sync android` ejecutado.
- [x] Decisión de navegación: se mantienen **6 pestañas**; el historial se abre desde el tablero para no añadir una séptima.
- [x] Corregido el estado vacío de la meta en el tablero cuando la cuenta aún no tiene ninguna.
- [x] Validación: **13/13** pruebas de API del historial (archivo incluido, filtros, fechas inválidas, CSV), **8/8** comprobaciones visuales del historial, **13/13** smoke previo, sin errores de consola.

### Fase 5 — Pendiente

- [ ] Auditoría automática con **axe/Lighthouse** además de la validación manual.
- [ ] Internacionalización (los textos siguen hardcodeados en español).

## ✅ Fase 6 — Infraestructura (hecha y validada con MongoDB local)

- [x] **Cron jobs migrados a Vercel Cron:** un único `GET/POST /tasks/daily` (protegido con `CRON_SECRET`) ejecuta según la fecha en Venezuela:
  - día 1 → reinicio de acumulados semanales,
  - día 15 y último del mes → intereses,
  - lunes → archivado de historial de más de 7 días.
- [x] `vercel.json` con `crons: [{ path: "/tasks/daily", schedule: "0 5 * * *" }]` (01:00 en Caracas, con margen para el desfase del cron).
- [x] `node-cron` eliminado del proyecto; también el arranque de jobs desde `main.js`.
- [x] **Ya no se borra todo el historial.** Nuevo `HistoryArchive`: inserta el respaldo en Mongo y **solo después** elimina los movimientos antiguos; idempotente y por lotes de 200 (máx. 2000 por ejecución).
- [x] Generador de PDFs y sus dependencias (`puppeteer`, `handlebars`) eliminados del backend; el respaldo ahora es consultable en `historyarchives`.
- [x] `db.js` con reintentos y backoff, sin `process.exit`; en Vercel menos reintentos para no agotar la función.
- [x] `GET /health` (estado del servicio y de Mongo) para monitoreo.
- [x] Log de errores con timestamp, método y ruta.
- [x] `lastInterestAppliedAt` añadido al schema de deudas; `updatePipeline: true` corregido para Mongoose 9.
- [x] **`npm audit`: 0 vulnerabilidades** (antes 12).
- [x] Validación real con MongoDB 8 local: **16/16 pruebas OK** (interés idempotente, reset, archivado íntegro, orquestador, `/health`, `/tasks/daily` 401/200) + arranque real de `main.js`.
- [x] `npm ci` limpio y tests 17/17.

### Fase 6 — Pendiente

- [ ] Monitoreo/alertas externas (Sentry, Better Stack o similar) usando `/health` y los logs 5xx.
- [ ] Exportación descargable (CSV/PDF bajo demanda) del historial archivado.
- [ ] Plan de Vercel: Hobby permite un cron diario y la hora puede variar unos minutos; si se necesita precisión, pasar a Pro o a un worker.
- [ ] Revisar el límite de duración de la función si el archivado acumula más de 2000 movimientos (hoy continúa en la siguiente ejecución).

## ✅ Fase 7 — Multi-moneda, caché local y gestión de tarjetas (hecha y validada)

- [x] **Modelo multi-moneda** (`VES`=Bs, `USD`=$, `PEN`=S/): saldos `balances` y semanas `weeklyIncome`/`weeklySpent` por moneda en usuario y gastos; se conservan `totalMoney`/`totalWeek*` solo para migración.
- [x] Ingresos, gastos, deudas, préstamos, metas e historial guardan su `currency`; los abonos de deuda/préstamo operan en la moneda de la entidad y actualizan el saldo correspondiente (sin conversión por tasa).
- [x] Migración perezosa (`currencyVersion`) + script idempotente `npm run migrate:currency` para datos antiguos.
- [x] **Caché local por usuario** (`CacheService`, TTL 60 s): tablero, ingresos, gastos, deudas, préstamos, metas e historial muestran datos al instante al navegar; se refrescan en segundo plano si caducan y se invalidan al mutar o cambiar de sesión.
- [x] Selector de moneda en formularios y como moneda por defecto en Ajustes; el tablero muestra los saldos por moneda y la meta con su moneda.
- [x] **Deudas, préstamos y metas**: editar y eliminar tarjetas con confirmación accesible; las metas se abren al pulsarlas para agregar ahorro y se eliminó el botón "Agregar ahorro".
- [x] Historial: filtro por moneda, símbolo por movimiento y columna `Moneda` en la exportación CSV.
- [x] Validación: backend **30/30 tests** + integración multi-moneda/edición/eliminación/migración OK; frontend `pnpm lint` OK, `pnpm build` OK y **Karma 13/13**.

## ✅ Fase 8 — Perfil, barra flotante y reinicio de la app (hecha y validada)

- [x] **Sección Perfil** (`/profile`): preferencias de moneda, tema de colores, sesión y restablecimiento; se quitó el botón de ajustes del tablero.
- [x] **Barra inferior flotante y minimalista**: Inicio, Historial, botón central elevado **Registrar (+)**, Deudas (agrupa Deudas y Préstamos con pestañas) y Ahorros.
- [x] **Registrar** abre una hoja accesible para elegir Ingreso o Gasto y lleva al formulario correspondiente ya abierto.
- [x] Hoja de registro con `ModalDirective`: foco atrapado, cierre con Escape, botón de cierre y retorno de foco.
- [x] **Avatar con la inicial del usuario** en el tablero como acceso directo a Perfil.
- [x] Tema centralizado en `ThemeService` y aplicado desde el arranque; el contenido reserva espacio para la barra flotante y los toasts.
- [x] **Restablecer toda la app**: `POST /profile/reset` borra movimientos, deudas, préstamos, metas, historial y saldos del usuario sin borrar la cuenta; el frontend limpia la caché, restaura tema y moneda por defecto. Confirmación destructiva explícita.
- [x] **Balance y saldos en Perfil**: interruptores para activar/desactivar si los abonos de deudas, los préstamos y los ahorros afectan al saldo (por defecto: deudas y préstamos sí, ahorros no). Persistido en `user.balanceSettings`; los ahorros descuentan en la moneda de la meta cuando se activan.
- [x] **Nombres únicos por usuario**: eliminados los índices globales heredados `goals.nameGoal_1` y `debts.nameDebts_1` (se limpian también automáticamente al conectar y en `npm run migrate:indexes`); dos usuarios pueden tener metas/deudas con el mismo nombre y solo se bloquea el duplicado dentro del mismo usuario.
- [x] **Abonos de deuda**: corregido el cálculo del pendiente (antes restaba dos veces lo pagado y rechazaba abonos válidos).
- [x] Validación: integración local de perfil/reset/preferencias/índices OK, backend **33/33**, `pnpm lint` OK, `pnpm build` OK y **Karma 13/13**.

## ✅ Fase 9 — Retiro de ahorros (hecha y validada)

- [x] **Retiro de ahorros** (`POST /goal/:id/withdraw`): permite retirar parte o todo lo ahorrado en una meta, valida el monto disponible, recalcula el porcentaje y devuelve el importe al saldo en la moneda de la meta si la preferencia de ahorros afecta al saldo. Todo en transacción (con fallback sin replica set).
- [x] **UI de Ahorros**: botón de retirar en cada meta con ahorros y selector Agregar/Retirar dentro del modal, con importe disponible y validación en el formulario.
- [x] Validación: integración local del retiro **18/18 OK**, backend **33/33**, `pnpm lint` OK, `pnpm build` OK y **Karma 13/13**.

## ✅ Fase 10 — Reporte de errores por Telegram (hecha y validada)

- [x] **Grupo de errores**: `ERRORS_ID` en `.env` recibe **solo** errores; `CHAT_ID_TELEGRAM` sigue recibiendo el APK y notificaciones normales.
- [x] **Backend**: `backend/services/telegramErrors.js` intercepta `console.error`, excepciones no controladas y 5xx; formatea el error con stack y lo envía a `ERRORS_ID`. Incluye deduplicación (60 s) y límite de 20 reportes/minuto.
- [x] **Frontend/app móvil**: `ErrorReporterService`, `GlobalErrorHandler` e interceptor HTTP reportan errores de Angular, bootstrap, fallos de red y respuestas 5xx a `POST /errors/report` (rate limit 30/min), que el backend reenvía al grupo de errores. El token de Telegram nunca se expone en el cliente.
- [x] **Telegram utils**: `createErrorsBot()` disponible en `telegram/botTelegram.mjs`; `backend/.env.example` documenta `TOKENTELEGRAM` y `ERRORS_ID`.
- [x] Validación: prueba real de `POST /errors/report` (**202**), verificación con stub del hook de backend, deduplicación, destinatarios separados, backend **33/33**, `pnpm lint` OK y `pnpm build` OK.
- [!] **Configurar en Vercel** las variables `TOKENTELEGRAM`, `CHAT_ID_TELEGRAM` y `ERRORS_ID` para que los errores del backend desplegado lleguen al grupo.

## ✅ Fase 11 — Moneda principal consolidada y conversión BCV (hecha y validada)

- [x] **Moneda principal por usuario** (`preferredCurrency`, solo `VES` o `USD`): todo ingreso, gasto, deuda, préstamo, meta e historial se convierte automáticamente con la tasa **BCV del día** y se consolida en la moneda principal. Al registrar en otra moneda convertible se convierte antes de sumar/restar; `PEN` se conserva separado.
- [x] **Cambio de moneda principal**: `PUT /profile/primary-currency` consolida saldos, semanas, metas, deudas, préstamos, historial activo y archivado a la moneda elegida en una transacción; `npm run migrate:primary` y migración perezosa por usuario para datos anteriores.
- [x] **UI**: selector grande **Bs / $** en el tablero con el saldo principal destacado; moneda principal sincronizada en Perfil; las operaciones muestran aviso de conversión automática cuando se registran en la otra moneda.
- [x] **Tablero con ambas monedas**: se muestra el saldo principal en grande según la moneda elegida en Perfil y debajo, más pequeño y atenuado, el equivalente en la otra moneda usando la tasa BCV del día.
- [x] Validación: integración local de conversión/migración **45/45 OK** (ingresos, gastos, metas, deudas, préstamos, cambio VES↔USD, PEN separado y migración legada), backend **37/37**, `pnpm lint` OK, `pnpm build` OK y **Karma 14/14**.

## ✅ Fase 12 — Totales de deudas/préstamos y login con huella (implementada y validada)

- [x] **Totales en Deudas y Préstamos**: tarjeta de resumen por moneda con el pendiente, pagado y monto original de las deudas, y lo prestado, cobrado y por cobrar de los préstamos (`totals-card` en `styles.css`).
- [x] **Login con huella en la pantalla de inicio de sesión**: al activar el bloqueo en Perfil se guarda una credencial opaca del dispositivo (nunca la contraseña); tras validar la huella, Face ID o el PIN con el sistema operativo, la credencial se intercambia por una sesión.
- [x] **Backend** (`POST /auth/biometric/register|login|revoke`): la credencial se guarda solo como hash SHA-256, caduca a los 60 días (índice TTL), se rota en cada uso, se limita a 5 dispositivos por usuario y se revoca al desactivar la huella en Perfil. El login biométrico usa el mismo rate limit que el login normal.
- [x] Validación: integración local del flujo biométrico **11/11 OK** (registro, solo hash en la base, login, rotación, token usado/inventado/caducado rechazado y revocación), backend **44/44 tests**, `pnpm lint` OK y `pnpm build` OK.
- [x] **Falta por pagar/cobrar en cada tarjeta**: las tarjetas de deudas y préstamos muestran el monto restante en su moneda («Falta por pagar / Falta por cobrar») y un aviso cuando ya está saldada.
- [x] **Temas en Perfil**: 8 temas predefinidos (Océano, Esmeralda, Medianoche, Atardecer, Bosque, Grafito, Rosa, Dorado) con contraste AA verificado, selector de colores personalizados con código hex visible e indicador de contraste en vivo.
- [ ] Probar el flujo de huella en un dispositivo Android real.

## ✅ Fase 13 — Temas completos (oscuro/claro) y Perfil rediseñado

- [x] **Tema completo en toda la app**: `ThemeService` genera todos los tokens visuales (fondos, superficies, tarjetas, bordes, textos, botones, barra de navegación, modales, hojas, toasts, gráficas, scrollbar y estados) a partir del color de fondo y el acento; todos los CSS dejaron de usar colores fijos.
- [x] **Versión clara y oscura**: 5 temas oscuros (Océano, Esmeralda, Medianoche, Atardecer, Grafito) y 5 claros (Brisa, Menta, Lavanda, Arena, Nube), todos con contraste AA verificado. El modo se detecta por la luminancia del fondo, así que los colores personalizados también generan una paleta coherente.
- [x] **Colores personalizados**: preview inmediato, indicador de contraste en vivo, guardar o descartar; barra de estado nativa y `color-scheme` sincronizados con el modo.
- [x] **Gráficas temáticas**: ingresos, gastos y distribución de préstamos toman sus colores y etiquetas del tema activo.
- [x] **Perfil/Configuración rediseñado**: índice rápido de secciones (Apariencia, Moneda, Saldo, Seguridad, Cuenta), tarjetas con cabecera e icono, selector visual de temas con miniaturas y acción inmediata, colores personalizados plegables y zona de riesgo agrupada.
- [x] Presupuesto de estilos por componente ampliado (`angular.json`: aviso 12 kB / error 16 kB) por el nuevo selector de temas.
- [x] Validación: `pnpm lint` OK y `pnpm build` OK.
- [ ] Si se quiere más seguridad: mover la credencial biométrica de `localStorage` a un almacén cifrado del dispositivo (Keystore).
