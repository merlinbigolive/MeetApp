const test = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { join } = require('node:path');

const execFileAsync = promisify(execFile);
const databaseUrl = process.env.DATABASE_URL;
const parsedDatabaseUrl = databaseUrl ? new URL(databaseUrl) : null;
const isLocalPostgres = !!parsedDatabaseUrl
  && ['localhost', '127.0.0.1', '::1'].includes(parsedDatabaseUrl.hostname);
const fixturePath = join(__dirname, 'fixtures', 'public-user-id-postgres.sql');
const setupPath = join(__dirname, '..', 'supabase_meei_public_user_id_setup.sql');

const A = '20000000-0000-4000-8000-000000000001';
const B = '20000000-0000-4000-8000-000000000002';
const C = '20000000-0000-4000-8000-000000000003';
const D = '20000000-0000-4000-8000-000000000004';
const E = '20000000-0000-4000-8000-000000000005';

async function psql(sql, options = {}) {
  const args = ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '--dbname', options.db || databaseUrl];
  if (options.file) args.push('-f', options.file);
  else args.push('-A', '-t', '-c', sql);
  return execFileAsync('psql', args, { env: process.env, maxBuffer: 4 * 1024 * 1024 });
}

function asUser(userId, statement, role = 'authenticated') {
  return `set role ${role}; select set_config('request.jwt.claim.sub', '${userId}', false); ${statement};`;
}

async function createProfile(db, id, username) {
  const result = await psql(asUser(id, `insert into public.profiles(id, username, display_name) values ('${id}', '${username}', '${username}') returning public_user_id`), { db });
  return result.stdout.trim().split(/\r?\n/).filter(Boolean).at(-1);
}

async function nextAvailableId(db) {
  const result = await psql(`
    select lpad(candidate::text, 6, '0')
    from generate_series(100000, 999999) candidate
    where candidate <> 123456
      and not exists (
        select 1 from private.public_user_id_registry r
        where r.public_user_id = candidate::char(6)
      )
    order by candidate
    limit 1;
  `, { db });
  return result.stdout.trim();
}

test('Public User ID assignment and free changes are enforced atomically by PostgreSQL', {
  skip: !isLocalPostgres ? 'Requires the isolated local PostgreSQL service configured in CI.' : false,
}, async () => {
  const databaseName = 'meei_public_id_' + process.pid;
  const isolatedUrl = new URL(databaseUrl);
  isolatedUrl.pathname = '/' + databaseName;
  const db = isolatedUrl.toString();

  await psql('create database ' + databaseName, { db: databaseUrl });
  try {
    await psql('', { db, file: fixturePath });
    await psql('', { db, file: setupPath });

    // Anonymous clients must not be able to invoke the owner-only ID-change RPC.
    await assert.rejects(
      psql(asUser(A, "select public.change_public_user_id('654321')", 'anon'), { db }),
      /permission denied for function change_public_user_id/i,
    );

    const originalA = await createProfile(db, A, 'public_id_a');
    const originalB = await createProfile(db, B, 'public_id_b');
    assert.match(originalA, /^[0-9]{6}$/);
    assert.notEqual(originalA, '123456');
    assert.match(originalB, /^[0-9]{6}$/);
    assert.notEqual(originalB, originalA);

    await assert.rejects(
      psql(asUser(E, `insert into public.profiles(id, username, display_name, public_user_id) values ('${E}', 'public_id_spoof', 'Spoof', '123456')`), { db }),
      /cannot be supplied by clients/i,
    );

    const targetA = await nextAvailableId(db);
    const changed = await psql(asUser(A, `select public.change_public_user_id('${targetA}')`), { db });
    assert.equal(changed.stdout.trim().split(/\r?\n/).filter(Boolean).at(-1), targetA);

    const secondFreeChangeId = await nextAvailableId(db);
    await assert.rejects(
      psql(asUser(A, `select public.change_public_user_id('${secondFreeChangeId}')`), { db }),
      /once every six months/i,
    );
    await assert.rejects(
      psql(asUser(A, `select public.change_public_user_id('123456')`), { db }),
      /permanently reserved/i,
    );
    await assert.rejects(
      psql(asUser(A, `select public.change_public_user_id('abc')`), { db }),
      /exactly six digits/i,
    );
    await assert.rejects(
      psql(asUser(A, `select public.change_public_user_id('ab-cd')`), { db }),
      /exactly six digits/i,
    );
    // Check collisions while B is still eligible for its first free change,
    // so the registry's "unavailable" result is not masked by the cooldown.
    await assert.rejects(
      psql(asUser(B, `select public.change_public_user_id('${targetA}')`), { db }),
      /unavailable/i,
    );
    await assert.rejects(
      psql(asUser(B, `select public.change_public_user_id('${originalA}')`), { db }),
      /unavailable/i,
    );
    await assert.rejects(
      psql(asUser(B, `select public.change_public_user_id('12345')`), { db }),
      /exactly six digits/i,
    );
    await assert.rejects(
      psql(asUser(B, `select public.change_public_user_id('ab12')`), { db }),
      /exactly six digits/i,
    );
    const numericFreeChange = await nextAvailableId(db);
    const changedB = await psql(asUser(B, `select public.change_public_user_id('${numericFreeChange}')`), { db });
    assert.equal(changedB.stdout.trim().split(/\r?\n/).filter(Boolean).at(-1), numericFreeChange);

    await assert.rejects(
      psql(asUser(A, `update public.profiles set public_user_id = '123456' where id = '${A}'`), { db }),
      /permission denied/i,
    );
    await assert.rejects(
      psql(asUser(A, `update public.profiles set public_user_id = '123456' where id = '${A}'`, 'service_role'), { db }),
      /approved MEEi database action/i,
    );

    await psql(`delete from public.profiles where id = '${A}'`, { db });
    const retainedOriginalReservation = await psql(`
      select count(*) from private.public_user_id_registry
      where owner_user_id = '${A}' and public_user_id = '${originalA}'
    `, { db });
    assert.equal(retainedOriginalReservation.stdout.trim(), '1', 'the original numeric ID remains reserved to its original owner');

    // Recreating the same profile UUID must restore its current replacement ID,
    // not incorrectly assign the original ID that was retired by the free change.
    const recoveredA = await createProfile(db, A, 'public_id_a_recreated');
    assert.equal(recoveredA, targetA.toLowerCase());
    const recoveredCurrentCount = await psql(`
      select count(*) from private.public_user_id_registry
      where owner_user_id = '${A}' and is_current = true and public_user_id = '${targetA.toLowerCase()}'
    `, { db });
    assert.equal(recoveredCurrentCount.stdout.trim(), '1');
    const recoveredOriginalCurrentCount = await psql(`
      select count(*) from private.public_user_id_registry
      where owner_user_id = '${A}' and is_current = true and public_user_id = '${originalA}'
    `, { db });
    assert.equal(recoveredOriginalCurrentCount.stdout.trim(), '0');

    await createProfile(db, C, 'public_id_c');
    await createProfile(db, D, 'public_id_d');
    const sharedTarget = await nextAvailableId(db);
    const race = await Promise.allSettled([
      psql(asUser(C, `select public.change_public_user_id('${sharedTarget}')`), { db }),
      psql(asUser(D, `select public.change_public_user_id('${sharedTarget}')`), { db }),
    ]);
    assert.equal(race.filter(item => item.status === 'fulfilled').length, 1, 'exactly one concurrent account may reserve a new ID');
    assert.equal(race.filter(item => item.status === 'rejected').length, 1, 'the competing reservation must fail');

    const reservationCount = await psql(`select count(*) from private.public_user_id_registry where public_user_id = '${sharedTarget}'`, { db });
    assert.equal(reservationCount.stdout.trim(), '1');
    const activeCount = await psql(`select count(*) from public.profiles where public_user_id = '${sharedTarget}'`, { db });
    assert.equal(activeCount.stdout.trim(), '1');
  } finally {
    await psql('drop database if exists ' + databaseName, { db: databaseUrl });
  }
});
