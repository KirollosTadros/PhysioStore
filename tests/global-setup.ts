// Remove everything a test run created, so the local database stays usable for demos
// and screenshots. Only rows created after the run started are touched.
import { Client } from "pg";

const URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export default async function setup() {
  const pg = new Client({ connectionString: URL });
  await pg.connect();
  const {
    rows: [{ now: start }],
  } = await pg.query("select now()");
  await pg.end();

  return async function teardown() {
    const db = new Client({ connectionString: URL });
    await db.connect();
    try {
      await db.query("begin");
      // Test users are created as t<run>-<n>-<role>@physio-store.test (see tests/helpers.ts).
      const users = await db.query(
        "select id from auth.users where created_at >= $1 and email ~ '^t[0-9a-f]{8}-[0-9]+-[a-z]+@physio-store\\.test$'",
        [start],
      );
      const ids = users.rows.map((r) => r.id);
      await db.query("delete from public.orders where created_at >= $1 and (user_id = any($2::uuid[]) or user_id is null)", [start, ids]);
      await db.query("delete from public.email_outbox where created_at >= $1", [start]);
      await db.query("delete from public.products where created_at >= $1", [start]);
      await db.query("delete from public.providers where created_at >= $1 and name like 'Test Supplier %'", [start]);
      await db.query("delete from public.audit_log where created_at >= $1 and (actor_id = any($2::uuid[]) or actor_id is null)", [start, ids]);
      await db.query("delete from auth.users where id = any($1::uuid[])", [ids]);
      await db.query("commit");
    } catch (e) {
      await db.query("rollback");
      console.error("Test cleanup failed:", e);
    } finally {
      await db.end();
    }
  };
}
