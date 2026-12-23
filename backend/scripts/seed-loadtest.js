import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { hashPassword } from '../src/modules/auth/service/passwords.js';
import { createPool } from '../src/shared/db.js';

/** @param {import('pg').Pool} pool @param {Record<string,string|undefined>} env */
export async function seedLoadtest(pool, env) {
  const count = Number(env.LOADTEST_COUNT || 80);
  const domain = env.LOADTEST_EMAIL_DOMAIN || 'leetkob.dev';
  const password = env.LOADTEST_PASSWORD;
  const labId =
    env.LOADTEST_LAB_ID || env.LOADTEST_LAB_SLUG || 'loadtest-sorting';
  if (!Number.isInteger(count) || count < 1 || count > 1000)
    throw new Error('LOADTEST_COUNT must be 1..1000');
  if (!password) throw new Error('LOADTEST_PASSWORD is required');
  if (!/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(domain))
    throw new Error('Invalid LOADTEST_EMAIL_DOMAIN');
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(labId))
    throw new Error('Invalid load-test lab ID/slug');
  const classId = `loadtest-${createHash('sha256').update(labId).digest('hex').slice(0, 24)}`;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [labId]);
    await client.query(
      'INSERT INTO classes(id,name) VALUES($1,$2) ON CONFLICT(id) DO NOTHING',
      [classId, 'Load Test Class'],
    );
    const existing = await client.query(
      'SELECT class_id FROM labs WHERE id=$1 FOR UPDATE',
      [labId],
    );
    if (existing.rows.length && existing.rows[0].class_id !== classId)
      throw new Error('Refusing to overwrite a non-load-test lab');
    const published = await client.query(
      'SELECT 1 FROM lab_publications WHERE lab_id=$1',
      [labId],
    );
    if (published.rows.length)
      throw new Error(
        'Load-test lab is published; choose a fresh LOADTEST_LAB_ID',
      );
    const tests = [
      { input: '5\n3 1 4 1 2\n', expectedOutput: '1 1 2 3 4\n' },
      { input: '0\n', expectedOutput: '\n' },
    ];
    const constraints = [
      { id: 'c1', text: 'Do not use std::sort', deduction: 1 },
      {
        id: 'c2',
        text: 'Must implement merge sort using recursion',
        deduction: 1,
      },
    ];
    await client.query(
      `INSERT INTO labs(id,class_id,title,statement,tests,constraints,deadline)
      VALUES($1,$2,'Load Test Sorting','Read n integers and print them sorted. Implement recursive merge sort; do not call std::sort.',$3,$4,NOW()+INTERVAL '7 days')
      ON CONFLICT(id) DO UPDATE SET deadline=GREATEST(labs.deadline,NOW()+INTERVAL '7 days'), updated_at=NOW()`,
      [labId, classId, JSON.stringify(tests), JSON.stringify(constraints)],
    );
    const accounts = [];
    for (let i = 1; i <= count; i++) {
      const suffix = String(i).padStart(2, '0');
      const email = `loadtest${suffix}@${domain}`;
      const code = `LT${String(i).padStart(3, '0')}`;
      const id = `${code}-${createHash('sha256').update(email).digest('hex').slice(0, 20)}`;
      const result = await client.query(
        `INSERT INTO users(id,email,password_hash,role) VALUES($1,$2,$3,'student')
        ON CONFLICT(email) DO UPDATE SET password_hash=EXCLUDED.password_hash,updated_at=NOW()
        WHERE users.role='student' RETURNING id`,
        [id, email, await hashPassword(password)],
      );
      if (!result.rows.length)
        throw new Error('Refusing to alter a non-student account');
      await client.query(
        'INSERT INTO class_enrollments(class_id,student_id) VALUES($1,$2) ON CONFLICT(class_id,student_id) DO NOTHING',
        [classId, result.rows[0].id],
      );
      accounts.push({ email, name: `Load Test Student ${suffix}`, code });
    }
    await client.query('COMMIT');
    return {
      labId,
      accountCount: count,
      language: 'cpp',
      fixture: 'load/fixtures/sort.cpp',
      accounts,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const pool = createPool();
  seedLoadtest(pool, process.env)
    .then((result) => console.log(JSON.stringify(result, null, 2)))
    .catch(() => {
      console.error(
        'Load-test seed failed; check configuration, lab ownership/publication and database availability.',
      );
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
