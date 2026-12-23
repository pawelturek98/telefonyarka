import pg from 'pg';
if (!process.env.DATABASE_URL) throw new Error('Brak DATABASE_URL');
export const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:10});
export async function migrate(){
 const c=await pool.connect();
 try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(32013201)');
 await c.query(`CREATE TABLE IF NOT EXISTS schema_versions(version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS users(id serial PRIMARY KEY, username text UNIQUE NOT NULL, name text NOT NULL, role text NOT NULL CHECK(role IN ('owner','employee')), password_hash text NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token text PRIMARY KEY,user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL);
 CREATE TABLE IF NOT EXISTS calls(id uuid PRIMARY KEY,user_id integer NOT NULL REFERENCES users(id),data jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
 CREATE INDEX IF NOT EXISTS calls_user_idx ON calls(user_id);
 CREATE TABLE IF NOT EXISTS login_attempts(username text PRIMARY KEY, attempts integer NOT NULL, window_start timestamptz NOT NULL);
 INSERT INTO schema_versions(version) VALUES(1) ON CONFLICT DO NOTHING;`);
 await c.query('COMMIT');}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
