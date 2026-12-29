# Tu Birra

Sistema de pulseras (QR) para venta y despacho de birras en una licorería.
Backend en **Hono + tRPC + Drizzle/SQLite**, frontend en **React 19 + Vite + Tailwind**.

## Requisitos

- Node.js 20+ (se prueba con Node 22)
- Compilador nativo para `better-sqlite3` (build tools: `python3`, `make`, `g++`)
  — si usas una imagen con binarios prebuilt, no hace falta.

## Configuración

1. **Dependencias**

   ```bash
   npm install
   ```

   Si `better-sqlite3` falla al compilar por descarga de headers, instala con los
   headers locales:

   ```bash
   NODE_TLS_REJECT_UNAUTHORIZED=0 npm install --nodedir=/usr/local
   ```

2. **Variables de entorno**

   Copia `.env.example` a `.env` y completa los valores **requeridos**:

   ```bash
   cp .env.example .env
   ```

   - `JWT_SECRET` → **obligatorio** (clave para firmar tokens; no hay relleno por defecto).
   - `DATABASE_URL` → ruta del SQLite (p.ej. `./db/dev.db`).

3. **Base de datos**

   Conectarse y sembrar datos de prueba (idempotente, aplica migraciones si hace falta):

   ```bash
   npm run db:seed
   ```

   Credenciales de prueba (console, no en la UI):

   - Admin: `admin@tubirra.ve / admin123`
   - Cajera: `cajera@tubirra.ve / cajera123`
   - Barra: `barra@tubirra.ve / barra123`

   Pour migrar manualmente: `npm run db:migrate`.

## Scripts

| Script | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo (frontend + API en `:3000`) |
| `npm run build` | Build de producción (frontend + bundle del API) |
| `npm start` | Ejecutar el build de producción |
| `npm run test` | Tests (vitest) |
| `npm run lint` | ESLint |
| `npm run check` | TypeScript (`tsc -b`) |
| `npm run db:seed` | Sembrar / migrar base de datos |
| `npm run db:generate` | Generar migración a partir del esquema |

## Estructura

- `api/` — routers tRPC, middleware de roles, contexto, helpers.
- `db/` — schema (Drizzle), migraciones, seed.
- `src/` — frontend (React + Vite), hooks, proveedores, páginas.
- `contracts/` — constantes compartidas.

## Roles

- **super_admin** — gestión (precios, usuarios, tasa, QR de prueba) y puede navegar
  entre los modos Caja / Barra / Admin.
- **cashier** — crea ventas (sesiones) y recarga pulseras.
- **bartender** — escanea QR y despacha birras.

## Notas técnicas / deuda

- Las migraciones SQL están versionadas en `db/migrations/`.
- `npm audit`: la única vuln restante es **moderada** en `@hono/node-server`
  (`serveStatic`); la fija exige la major `2.x` (breaking), así que se mantiene en
  rango `1.x` para el prototipo. Las dependencias transitivas (`mysql2`, `lodash`,
  `semver`) están forzadas a versiones parcheadas vía `overrides` en `package.json`.
- Los componentes `src/components/ui/*` incluyen boilerplate shadcn no usado; se
  ignoran en ESLint sus reglas de fast-refresh/purity.

## Plan de acción

El plan detallado de seguridad, flujos, tests y dependencias está en
[`PLAN.md`](./PLAN.md).
