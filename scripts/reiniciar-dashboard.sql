-- Reinicio del dashboard de Tu Birra.
-- Conserva: usuarios, negocio, precio de la cerveza, tasa de cambio
-- y las 100 tarjetas QR impresas BIR-0001 a BIR-0100 (quedan en saldo 0).
-- Borra ventas, recargas, despachos y cualquier QR de prueba.
--
-- Ejecutar sobre la base de produccion, por ejemplo:
--   sqlite3 /data/tubirra.db < scripts/reiniciar-dashboard.sql
--
-- Antes, conviene mirar el estado:
--   SELECT COUNT(*) FROM users;
--   SELECT id, unit_price_bs FROM products;
--   SELECT rate_usd_to_bs, source FROM exchange_rates ORDER BY fetched_at DESC, id DESC LIMIT 1;
--   SELECT COUNT(*) FROM beer_sessions;
--   SELECT COUNT(*) FROM transactions;

PRAGMA foreign_keys = OFF;
BEGIN;

DELETE FROM transactions;

DELETE FROM beer_sessions
WHERE NOT (
  id GLOB 'BIR-[0-9][0-9][0-9][0-9]'
  AND CAST(substr(id, 5) AS INTEGER) BETWEEN 1 AND 100
);

UPDATE beer_sessions
SET
  customer_name = NULL,
  total_birras = 0,
  remaining_birras = 0,
  payment_method = 'cash_bs',
  total_paid_usd = 0,
  total_paid_bs = 0,
  status = 'active',
  closed_at = NULL,
  updated_at = unixepoch()
WHERE id GLOB 'BIR-[0-9][0-9][0-9][0-9]'
  AND CAST(substr(id, 5) AS INTEGER) BETWEEN 1 AND 100;

WITH RECURSIVE n(i) AS (
  SELECT 1
  UNION ALL
  SELECT i + 1 FROM n WHERE i < 100
)
INSERT INTO beer_sessions (
  id, business_id, cashier_id, customer_name,
  total_birras, remaining_birras, payment_method,
  total_paid_usd, total_paid_bs, status
)
SELECT
  printf('BIR-%04d', i),
  1,
  COALESCE((SELECT id FROM users WHERE role = 'super_admin' ORDER BY id LIMIT 1), 1),
  NULL,
  0, 0, 'cash_bs',
  0, 0, 'active'
FROM n
WHERE printf('BIR-%04d', i) NOT IN (SELECT id FROM beer_sessions);

COMMIT;

-- Comprobacion: debe devolver 0 transacciones, 100 tarjetas y saldo total 0.
SELECT 'transactions' AS tabla, COUNT(*) AS n FROM transactions
UNION ALL
SELECT 'beer_sessions', COUNT(*) FROM beer_sessions
UNION ALL
SELECT 'tarjetas_bir_0001_0100', COUNT(*) FROM beer_sessions
  WHERE id GLOB 'BIR-[0-9][0-9][0-9][0-9]'
    AND CAST(substr(id, 5) AS INTEGER) BETWEEN 1 AND 100
UNION ALL
SELECT 'saldo_restante', COALESCE(SUM(remaining_birras), 0) FROM beer_sessions
UNION ALL
SELECT 'cobrado_bs', COALESCE(SUM(total_paid_bs), 0) FROM beer_sessions
UNION ALL
SELECT 'usuarios', COUNT(*) FROM users;
