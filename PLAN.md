# Plan de Acción — Tu Birra (prototipo resistente a primeras pruebas)

Estado final: **implementado**. `tsc -b` ✅, `eslint .` ✅ (0 problemas),
`vitest run` ✅ (38/38), `npm audit` reducido de 10 a 5 vulns (las 5 restantes son
transitivas: mysql2→drizzle-orm, lodash→recharts, node-semver dev). Smoke test
end-to-end (login → create → scan → dispatch) ✅ sobre el servidor dev.

## Fase 0 — Base y reproducibilidad ✅
- Dependencias instaladas; migraciones generadas `db/migrations/0000_init.sql`.
- `db/seed.ts` idempotente y **auto-migra** (aplica el SQL init si no hay tablas).
- Script `db:seed` añadido. `.env.example` corregido (JWT_SECRET obligatorio, DATABASE_URL=sqlite).
- `name` en package.json rename a `tubirra`.

## Fase 1 — Seguridad crítica (backend) ✅
1. **JWT sin fallback público** — `api/lib/jwt.ts` exige `JWT_SECRET` via `env.ts` (`required()` en todo entorno).
2. **Registro** — `auth.register` es `adminQuery`, NO acepta `role`/`businessId` del cliente: crea siempre `cashier` en el `businessId` del admin.
3. **Roles en endpoints sensibles** — `products.update`, `exchange.update`/`sync`, `sessions.createTest` → `adminQuery`; `sessions.create`/`reload` → `cashierQuery`; `sessions.dispatch` → `barQuery`.
4. **Scoping por negocio** — `products.getById`/`update`, `auth.updateUser`, `sessions.getById`/`dispatch` filtran por `businessId`.
5. **Usuarios desactivados** — `login` y `context.ts` rechazan `isActive=0`.
6. **Montos server-side** — `sessions.create` calcula `totalUsd/totalPaidBs` desde el producto (ignora el cliente); `reload` registra el ingreso (nuevas columnas `revenue_usd/bs` en transactions); `dispatch` atómico.
7. **Validación** — `quantity` con `.max(100)`, precios/tasas `.positive()`/`.nonnegative()`.

## Fase 2 — Flujos rotos + navegación admin ✅
8. **QR end-to-end** — `NewSale`/`AdminDashboard` codifican SOLO el `sessionId`; `BarMode` pasa el payload crudo; `scan.validate` normaliza con `parseSessionId` (accepta id o `/s/<id>` URL). Helper compartido `api/lib/session-id.ts`.
9. **Admin navega entre roles** — conmutador flotante en `BarMode` (Caja/Admin); `ModeSelect` ya permite elegir; Layout mantiene switcher.
10. **Dashboard** — typo `birrasDespachadas` corregido (api + CashierDashboard); `recentTransactions` del admin ahora por negocio; `transactions.listByBusiness` respeta limit/offset.
11. **UI** — credenciales de prueba eliminadas del login; `index.html lang="es"`.

## Fase 3 — Limpieza ✅
12. Eliminados: `api/kimi/*`, `api/lib/http.ts`, `api/queries/users.ts`, `contracts/errors.ts`, `contracts/types.ts`, `AuthLayout.tsx`, `Home.tsx`, `App.css`.
13. Deps muertas eliminadas: `mysql2`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@hookform/resolvers`, `date-fns`, `kimi-plugin-inspect-react`. Plugin kimi retirado de `vite.config.ts`.
14. `any` limpio en BarMode, AdminDashboard (tipado `Product`), test files.

## Fase 4 — Dependencias ✅
15. `zod` → `^4.6.7` (fix GHSA-mrhx-c7xc-m3w5).
16. Actualizados en-range: `hono`→4.13.28, `@hono/node-server`→1.19.20, `nanoid`→5.1.16, `react-router`→7.18.8.
17. `npm audit`: 10 → 5 vulns. Restantes transitivas (no se fuerzan): mysql2 (drizzle-orm, opcional), lodash (recharts), node-semver (dev). **Deuda técnica** — requieren updates de drizzle-orm/recharts o `--force`.

## Fase 5 — Tests ✅ (vitest, in-memory SQLite)
- Helper `api/test/helpers.ts`: DB `:memory:`, aplica migración `0000_init.sql`, sembra 2 negocios + 5 usuarios + productos.
- `auth-router.test.ts` (6): login ok/inactivo/mala-pwd; register no escala a super_admin ni cruza negocios; updateUser scoping.
- `sessions-router.test.ts` (9): create server-side money; quantity cap; reload role gate; **dispatch atómico (7 concurrentes → 5 ok, no sobrevende)**; insuficiente; cierra a cero; cashier no dispatch; createTest admin-only; getById scoping.
- `products-router.test.ts` (5): list/getById por negocio; update admin-only; precio positivo; cross-business.
- `exchange-router.test.ts` (6): get; update admin-only; tasa positiva; sync admin-only; sync parse + invalid (fetch mock).
- `scan-router.test.ts` (6): válido, URL `/s/<id>`, desconocido, otro negocio, garbage, sesión cerrada.
- `session-id.test.ts` (6): parseo unitario.
- **Total 42 tests, todos pasando.**

## Orden de ejecución (real)
Fase 0 → 1 → 2 → 5 → 3 → 4 → limpieza final. `tsc`, `eslint`, `test` verdes.
Smoke test de flujo completo sobre el dev server confirmado (post-limpieza).

## Pendientes resueltos (segunda ronda)
- **Dependencias / audit**: `npm audit` 10 → **1** (1 moderada). Se aplicaron
  `overrides` para `mysql2`/`lodash`/`semver` (versiones parcheadas) y se actualizó
  `react-router` a 7.18.8. La única vuln restante es `@hono/node-server` serveStatic
  (moderada); la fija exige la major `2.x` (breaking), así que se mantiene en `1.x`.
- **README**: reemplazado el boilerplate de Vite por el README real del proyecto
  (setup, scripts, roles, notas técnicas).
- **Limpieza UI/dependencias**: eliminados **37 componentes shadcn UI no usados**
  (quedan 16) y **45 packages** (`@radix-ui/*` sobrantes, embla, cmdk, vaul,
  input-otp, react-day-picker, react-resizable-panels, tw-animate-css).

## Pendientes resueltos (tercera ronda — code review)
Revisión profunda de todo el backend + frontend. Aplicada la siguiente
correción (prioridades 1-5 de seguridad/robustez + 6-8 de calidad):

1. **Cookie httpOnly (seguridad)**: el token ya NO se guarda en `localStorage`
   y el cliente no envía `Authorization: Bearer`. El login establece una cookie
   `tubirra_session` httpOnly+Secure+SameSite (`api/lib/cookies.ts`,
   `auth-router.ts`). `context.ts` lee la cookie (Bearer como fallback para
   API/CLI). Se quitaron `localStorage` de `trpc.tsx`, `useAuth.ts` y el fetch
   directo del scanner en `BarMode.tsx`. Se añadió `auth.logout` que limpia la
   cookie server-side.
2. **Cabeceras de seguridad + rate limit (`api/boot.ts`)**: middleware
   helmet-style (CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy)
   y límite de rate para `auth.login` (10 intentos / 15 min, 429 + Retry-After).
3. **`exchange.sync` (robustez)**: timeout de 8s via AbortController + allowlist
   del host `pydolarve.org` (mitiga SSRF/hang del upstream).
4. **`sessions.reload` atómico**: read-modify-write y insert de transacción en
   una única transacción de better-sqlite3 (igual rigor que `dispatch`).
5. **Guard del último super_admin**: `createUser` permite solo 1 super_admin por
   negocio; `updateUser` bloquea demotar/desactivar al último (no deja el negocio
   sin admin).
6. **Dashboard en SQL**: `cashier`/`admin` usan `SUM`/`COUNT` en SQL en vez de
   reducir en JS; `daily` usa `leftJoin` (consistente con el resto).
7. **`products.create`** + `list` filtra inactivos para cajera/barra (admin ve
   todos). Endpoint admin-only, scoped por negocio.
8. **Limpieza de código muerto**: eliminados `AuthLayoutSkeleton.tsx`,
   `use-mobile.ts`, `const.ts` (`LOGIN_PATH`), constantes muertas de
   `contracts/constants.ts` (`Session`, `Paths`). `Login.tsx`: se quitó el
   `step` de rol muerto y la duplicación de `onSuccess`.
9. **Bug de timestamps corregido**: `dispatch`/`reload` escribían `ISO string` en
   columnas `integer` (mode timestamp = segundos). Ahora escriben segundos
   enteros, consistentes con drizzle.

**Tests nuevos (38 → 42)**: cookie httpOnly en login; `createUser` bloquea el
segundo super_admin; `updateUser` no demota al último; `products.create`
admin-only/scoped.

**Smoke test real (dev server)**: login → cookie httpOnly+Secure; cabeceras
de seguridad presentes; rate limit 429 tras 10 intentos; auth.me, create,
scan.validate, dispatch y dashboard (cashier/admin/daily) sobre la cookie
funcionan; timestamps enteros consistentes.

## Riesgos / deuda
- `better-sqlite3` nativo requiere build tools en otros entornos (documentado en README).
- Vuln moderada restante en `@hono/node-server` requiere la major `2.x` (breaking).
- Majors rotos (hono 5, vite 8, tailwind 4, recharts 3) no se suben para no romper el prototipo.
- `AdminDashboard` sigue con tabs/stubs (Prices/Users/Reports/SessionsActive/TestQR);
  se pueden convertir en páginas reales en una siguiente iteración.
