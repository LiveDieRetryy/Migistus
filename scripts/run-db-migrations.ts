import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { sql } from '@vercel/postgres';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

const migrationsDir = path.join(process.cwd(), 'db', 'migrations');

function splitStatements(contents: string): string[] {
  return contents
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function main() {
  const baseSchema = fs.readFileSync(path.join(process.cwd(), 'db', 'schema.sql'), 'utf8');
  console.log('Applying base schema');
  for (const statement of splitStatements(baseSchema)) {
    await sql.query(statement);
  }

  await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;

  const applied = await sql`SELECT filename FROM schema_migrations`;
  const appliedNames = new Set(applied.rows.map((row) => String(row.filename)));
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const file of files) {
    if (appliedNames.has(file)) continue;

    const migration = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const statements = splitStatements(migration);

    console.log(`Applying ${file} (${statements.length} statements)`);
    for (const statement of statements) {
      await sql.query(statement);
    }

    await sql`INSERT INTO schema_migrations (filename) VALUES (${file})`;
  }
}

main().catch((error) => {
  console.error('Database migration failed:', error);
  process.exitCode = 1;
});
