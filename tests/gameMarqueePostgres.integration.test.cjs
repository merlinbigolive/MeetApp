const test = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { join } = require('node:path');

const execFileAsync = promisify(execFile);
const databaseUrl = process.env.DATABASE_URL;
const fixturePath = join(__dirname, 'fixtures', 'game-matchmaking-postgres.sql');
const schemaPath = join(__dirname, '..', 'supabase_games_marquee_draft.sql');

const BIRTHDAY_USER = '30000000-0000-4000-8000-000000000001';
const OPT_OUT_USER = '30000000-0000-4000-8000-000000000002';
const ADMIN_USER = '30000000-0000-4000-8000-000000000003';
const NORMAL_USER = '30000000-0000-4000-8000-000000000004';

async function psql(sql, options = {}) {
  const args = ['-X', '-v', 'ON_ERROR_STOP=1', '--dbname', databaseUrl];
  if (options.file) args.push('-f', options.file);
  else args.push('-A', '-t', '-c', sql);
  return execFileAsync('psql', args, { env: process.env, maxBuffer: 4 * 1024 * 1024 });
}

function asService(statement) {
  return `set role service_role;
    select set_config('request.jwt.claim.role', 'service_role', false);
    ${statement}`;
}

test('Games birthday and admin marquee data obey privacy and server-side authorization', {
  skip: !databaseUrl ? 'DATABASE_URL is not configured; isolated PostgreSQL integration suite runs in CI.' : false,
}, async (t) => {
  await psql('', { file: fixturePath });
  await psql('', { file: schemaPath });
  await psql(`
    insert into auth.users(id, raw_app_meta_data) values
      ('${BIRTHDAY_USER}', '{}'::jsonb),
      ('${OPT_OUT_USER}', '{}'::jsonb),
      ('${ADMIN_USER}', '{"meei_role":"admin"}'::jsonb),
      ('${NORMAL_USER}', '{}'::jsonb)
    on conflict (id) do update set raw_app_meta_data = excluded.raw_app_meta_data;

    insert into public.profiles(id, username, display_name, country_code) values
      ('${BIRTHDAY_USER}', 'birthday_member', 'Birthday Member', 'IN'),
      ('${OPT_OUT_USER}', 'private_birthday', 'Private Birthday', 'US'),
      ('${ADMIN_USER}', 'marquee_admin', 'Marquee Admin', 'IN'),
      ('${NORMAL_USER}', 'ordinary_member', 'Ordinary Member', 'GB')
    on conflict (id) do update
      set username = excluded.username, display_name = excluded.display_name, country_code = excluded.country_code;
  `);

  await t.test('only opted-in birthday username and country code enter the feed; birth year is not stored', async () => {
    await psql(`
      delete from private.games_birthday_profiles
      where user_id in ('${BIRTHDAY_USER}', '${OPT_OUT_USER}');
    `);
    await psql(asService(`
      select public.games_marquee_set_my_birthday(
        '${BIRTHDAY_USER}',
        extract(month from (now() at time zone 'Asia/Kolkata')::date)::smallint,\n        extract(day from (now() at time zone 'Asia/Kolkata')::date)::smallint,
        true,
        'Asia/Kolkata'
      );
      select public.games_marquee_set_my_birthday(
        '${OPT_OUT_USER}',
        extract(month from current_date)::smallint,\n        extract(day from current_date)::smallint,
        false,
        'America/New_York'
      );
    `));

    const feed = await psql(asService(`
      select item_type || ':' || coalesce(username, '') || ':' || coalesce(country_code, '') || ':' || coalesce(message, '')
      from public.games_marquee_get_feed('ludo')
      where item_id in ('birthday:${BIRTHDAY_USER}', 'birthday:${OPT_OUT_USER}')
      order by item_type;
    `));
    const lines = feed.stdout.trim().split(/\r?\n/).filter((line) => line.startsWith('birthday:'));
    assert.equal(lines.length, 1);
    assert.equal(lines[0], 'birthday:birthday_member:IN:');
    assert.doesNotMatch(feed.stdout, /private_birthday|2000-/);

    const privateDate = await psql(`
      select birthday_month::text || '-' || birthday_day::text || ':' || opted_in::text
      from private.games_birthday_profiles
      where user_id = '${BIRTHDAY_USER}';
    `);
    assert.match(privateDate.stdout.trim(), /^\d{1,2}-\d{1,2}:true$/);
  });

  await t.test('authorized admin can publish, list, pause and delete announcements with audit records', async () => {
    const created = await psql(asService(`
      select public.games_marquee_admin_upsert(
        '${ADMIN_USER}', null, 'both', 'Welcome to MEEi Games!', true, now(), null
      );
    `));
    const announcementId = created.stdout.trim().split(/\r?\n/).at(-1);
    assert.match(announcementId, /^[0-9a-f-]{36}$/i);

    const feed = await psql(asService(`
      select item_type || ':' || message
      from public.games_marquee_get_feed('chess')
      where item_type = 'admin';
    `));
    assert.equal(feed.stdout.trim().split(/\r?\n/).at(-1), 'admin:Welcome to MEEi Games!');

    const listed = await psql(asService(`
      select count(*) from public.games_marquee_admin_list('${ADMIN_USER}');
    `));
    assert.equal(listed.stdout.trim().split(/\r?\n/).at(-1), '1');

    await psql(asService(`
      select public.games_marquee_admin_upsert(
        '${ADMIN_USER}', '${announcementId}', 'ludo', 'Welcome to Ludo!', false, now(), null
      );
    `));
    const paused = await psql(asService(`
      select count(*) from public.games_marquee_get_feed('ludo') where item_type = 'admin';
    `));
    assert.equal(paused.stdout.trim().split(/\r?\n/).at(-1), '0');

    await psql(asService(`
      select public.games_marquee_admin_delete('${ADMIN_USER}', '${announcementId}');
    `));
    const audit = await psql(`
      select count(*) from private.games_marquee_audit where announcement_id = '${announcementId}';
    `);
    assert.equal(audit.stdout.trim(), '3');
  });

  await t.test('non-admin cannot use admin RPCs and authenticated clients cannot call service-only RPCs', async () => {
    await assert.rejects(
      psql(asService(`select * from public.games_marquee_admin_list('${NORMAL_USER}');`)),
      /Admin access required/i,
    );
    await assert.rejects(
      psql(`set role authenticated; select set_config('request.jwt.claim.role','authenticated',false); select * from public.games_marquee_get_feed('ludo');`),
      /permission denied/i,
    );
  });
});
