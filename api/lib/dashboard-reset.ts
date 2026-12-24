import fs from "fs";
import type Database from "better-sqlite3";

const DATA_DIR = "/data";
const MARKER_PATH = `${DATA_DIR}/dashboard-reset-20261224.done`;
const BACKUP_PATH = `${DATA_DIR}/tubirra-antes-reinicio-20261224.db`;

function snapshot(db: Database.Database) {
  const q = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
  return {
    transactions: q("SELECT COUNT(*) AS n FROM transactions"),
    cards: q(`
      SELECT COUNT(*) AS n FROM beer_sessions
      WHERE id GLOB 'BIR-[0-9][0-9][0-9][0-9]'
        AND CAST(substr(id, 5) AS INTEGER) BETWEEN 1 AND 100
    `),
    remaining: q("SELECT COALESCE(SUM(remaining_birras), 0) AS n FROM beer_sessions"),
    paidBs: q("SELECT COALESCE(SUM(total_paid_bs), 0) AS n FROM beer_sessions"),
    users: q("SELECT COUNT(*) AS n FROM users"),
  };
}

function backupDatabase(db: Database.Database) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(BACKUP_PATH) && fs.statSync(BACKUP_PATH).size > 0) {
    return BACKUP_PATH;
  }
  db.pragma("wal_checkpoint(TRUNCATE)");
  db.exec(`VACUUM INTO '${BACKUP_PATH.replace(/'/g, "''")}'`);
  if (!fs.existsSync(BACKUP_PATH) || fs.statSync(BACKUP_PATH).size <= 0) {
    throw new Error("el archivo de backup quedo vacio");
  }
  return BACKUP_PATH;
}

function runReset(db: Database.Database) {
  const reset = db.transaction(() => {
    db.prepare("DELETE FROM transactions").run();
    db.prepare(`
      DELETE FROM beer_sessions
      WHERE NOT (
        id GLOB 'BIR-[0-9][0-9][0-9][0-9]'
        AND CAST(substr(id, 5) AS INTEGER) BETWEEN 1 AND 100
      )
    `).run();
    db.prepare(`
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
        AND CAST(substr(id, 5) AS INTEGER) BETWEEN 1 AND 100
    `).run();
    db.prepare(`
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
      WHERE printf('BIR-%04d', i) NOT IN (SELECT id FROM beer_sessions)
    `).run();
  });
  reset();
}

export function maybeResetDashboardOnce(db: Database.Database) {
  if (fs.existsSync(MARKER_PATH)) {
    console.log(`[reset] Marcador presente (${MARKER_PATH}); no se borra nada.`);
    return;
  }

  try {
    const backup = backupDatabase(db);
    console.log(`[reset] Backup creado en ${backup}`);
  } catch (e) {
    console.error("[reset] Backup fallido; no se borra nada:", (e as Error).message);
    return;
  }

  try {
    runReset(db);
    const after = snapshot(db);
    if (after.transactions !== 0 || after.cards !== 100 || after.remaining !== 0 || after.paidBs !== 0) {
      throw new Error(
        `comprobacion fallida: transacciones=${after.transactions} tarjetas=${after.cards} saldo=${after.remaining} cobrado=${after.paidBs}`
      );
    }
    fs.writeFileSync(MARKER_PATH, JSON.stringify({ at: new Date().toISOString(), ...after }, null, 2) + "\n");
    console.log(
      `[reset] Dashboard reiniciado: transacciones=${after.transactions} tarjetas=${after.cards} saldo=${after.remaining} cobrado_bs=${after.paidBs} usuarios=${after.users}`
    );
  } catch (e) {
    console.error("[reset] Reinicio fallido; no se escribe el marcador:", (e as Error).message);
  }
}
