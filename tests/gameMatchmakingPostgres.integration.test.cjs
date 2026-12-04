const test = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { join } = require('node:path');

const execFileAsync = promisify(execFile);
const databaseUrl = process.env.DATABASE_URL;
const fixturePath = join(__dirname, 'fixtures', 'game-matchmaking-postgres.sql');
const schemaPath = join(__dirname, '..', 'supabase_games_multiplayer_draft.sql');

const M1 = '20000000-0000-4000-8000-000000000001';
const M2 = '20000000-0000-4000-8000-000000000002';
const F1 = '20000000-0000-4000-8000-000000000003';
const F2 = '20000000-0000-4000-8000-000000000004';
const M3 = '20000000-0000-4000-8000-000000000005';
const M4 = '20000000-0000-4000-8000-000000000006';
const U1 = '20000000-0000-4000-8000-000000000007';
const RATE_LIMIT_USER = '20000000-0000-4000-8000-000000000008';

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

test('game matchmaking queue and match creation are private and transaction-safe in PostgreSQL', {
  skip: !databaseUrl ? 'DATABASE_URL is not configured; isolated PostgreSQL integration suite runs in CI.' : false,
}, async (t) => {
  let ludoRoomId;
  await psql('', { file: fixturePath });
  await psql('', { file: schemaPath });
  await psql(`
    insert into auth.users(id) values
      ('${M1}'), ('${M2}'), ('${F1}'), ('${F2}'), ('${M3}'), ('${M4}'), ('${U1}'), ('${RATE_LIMIT_USER}')
    on conflict (id) do nothing;
    insert into public.profiles(id, username, display_name) values
      ('${M1}', 'male_one', 'Male One'), ('${M2}', 'male_two', 'Male Two'),
      ('${F1}', 'female_one', 'Female One'), ('${F2}', 'female_two', 'Female Two'),
      ('${M3}', 'male_three', 'Male Three'), ('${M4}', 'male_four', 'Male Four'), ('${U1}', 'unknown_one', 'Unknown One')
    on conflict (id) do update set username = excluded.username, display_name = excluded.display_name;
  `);

  await t.test('Ludo queue creates exactly four seats and six pair-history records', async () => {
    await psql(asService(`
      select public.games_set_matchmaking_profile('${M1}', 'male', true);
      select public.games_set_matchmaking_profile('${M2}', 'male', true);
      select public.games_set_matchmaking_profile('${F1}', 'female', true);
      select public.games_set_matchmaking_profile('${F2}', 'female', true);
      select public.games_queue_join('${M1}', 'ludo');
      select public.games_queue_join('${M2}', 'ludo');
      select public.games_queue_join('${F1}', 'ludo');
      select public.games_queue_join('${F2}', 'ludo');
    `));

    const candidates = await psql(asService(`
      select count(*) || ':' ||
        count(*) filter (where matching_gender = 'male') || ':' ||
        count(*) filter (where matching_gender = 'female')
      from public.games_matchmaking_candidates('ludo', 16, '20000000-0000-4000-8000-000000000001');
    `));
    assert.equal(candidates.stdout.trim().split(/\r?\n/).at(-1), '4:2:2');

    const room = await psql(asService(`
      select public.games_create_match_from_queue('ludo',
        array['${M1}'::uuid, '${M2}'::uuid, '${F1}'::uuid, '${F2}'::uuid]);
    `));
    const roomId = room.stdout.trim().split(/\r?\n/).at(-1);
    assert.match(roomId, /^[0-9a-f-]{36}$/i);
    ludoRoomId = roomId;

    const state = await psql(`
      select
        (select count(*) from private.game_room_players where room_id = '${roomId}') || ':' ||
        (select count(*) from private.game_match_history where game_type='ludo' and
          ((user_id in ('${M1}','${M2}','${F1}','${F2}')) and
           (opponent_user_id in ('${M1}','${M2}','${F1}','${F2}')))) || ':' ||
        (select count(*) from private.game_matchmaking_queue where game_type='ludo' and status='matched' and matched_room_id='${roomId}');
    `);
    assert.equal(state.stdout.trim(), '4:6:4');

    const activeRoom = await psql(asService(`select public.games_get_my_active_room('${M1}', 'ludo');`));
    assert.equal(activeRoom.stdout.trim().split(/\r?\n/).at(-1), roomId);
    await assert.rejects(
      psql(asService(`select public.games_create_match_from_queue('ludo', array['${M1}'::uuid,'${M2}'::uuid,'${F1}'::uuid,'${F2}'::uuid]);`)),
      /no longer waiting|already in an active game/i,
    );


  });

  await t.test('game chat is text-only, member-only, and uses the canonical profile username', async () => {
    const roomId = ludoRoomId;
    assert.match(roomId, /^[0-9a-f-]{36}$/i);
    const sent = await psql(asService(`
      select message_id || ':' || sender_username || ':' || message_body
      from public.games_send_chat_message('${M1}', '${roomId}'::uuid, 'Hello team');
    `));
    assert.match(sent.stdout.trim().split(/\r?\n/).at(-1), /^[0-9]+:male_one:Hello team$/);

    const listed = await psql(asService(`
      select sender_username || ':' || message_body
      from public.games_list_chat_messages('${M2}', '${roomId}'::uuid, null, 50);
    `));
    assert.match(listed.stdout.trim().split(/\r?\n/).at(-1), /male_one:Hello team/);

    await assert.rejects(
      psql(asService(`select * from public.games_send_chat_message('${U1}', '${roomId}'::uuid, 'Not a member');`)),
      /Only active room members/i,
    );
    await assert.rejects(
      psql(asService(`select * from public.games_list_chat_messages('${U1}', '${roomId}'::uuid, null, 50);`)),
      /Only room members/i,
    );
    await assert.rejects(
      psql(asService(`select * from public.games_send_chat_message('${M1}', '${roomId}'::uuid, repeat('x', 301));`)),
      /1 to 300 characters/i,
    );
  });

  await t.test('concurrent chat sends enforce the five-message per-user window', async () => {
    const roomId = ludoRoomId;
    const sends = Array.from({ length: 6 }, (_, index) => psql(asService(
      `select * from public.games_send_chat_message('${F1}', '${roomId}'::uuid, 'Concurrent message ${index + 1}');`
    )));
    const results = await Promise.allSettled(sends);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 5);
    const rejected = results.filter(result => result.status === 'rejected');
    assert.equal(rejected.length, 1);
    assert.match(String(rejected[0].reason), /rate limit exceeded/i);
  });

  await t.test('rejects wrong player counts and duplicate player IDs', async () => {
    await assert.rejects(
      psql(asService(`select public.games_create_match_from_queue('chess', array['${M3}'::uuid]);`)),
      /Incorrect or duplicate player set/i,
    );
    await assert.rejects(
      psql(asService(`select public.games_create_match_from_queue('ludo', array['${M3}'::uuid,'${M3}'::uuid,'${M4}'::uuid,'${M2}'::uuid]);`)),
      /Incorrect or duplicate player set/i,
    );
  });

  await t.test('concurrent match claims cannot assign the same Chess tickets twice', async () => {
    await psql(asService(`
      select public.games_queue_join('${M3}', 'chess');
      select public.games_queue_join('${M4}', 'chess');
    `));
    const statement = asService(`
      select public.games_create_match_from_queue('chess', array['${M3}'::uuid,'${M4}'::uuid]);
    `);
    const results = await Promise.allSettled([psql(statement), psql(statement)]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(results.filter(result => result.status === 'rejected').length, 1);
    const count = await psql(`
      select count(distinct r.id) || ':' || count(p.user_id) from private.game_rooms r
      join private.game_room_players p on p.room_id = r.id
      where r.game_type='chess' and p.user_id in ('${M3}','${M4}');
    `);
    assert.equal(count.stdout.trim(), '1:2');
  });

  await t.test('authenticated clients cannot invoke matchmaking RPCs or read private queue data', async () => {
    await assert.rejects(
      psql(`set role authenticated; select set_config('request.jwt.claim.role','authenticated',false); select public.games_queue_join('${M1}','chess');`),
      /permission denied/i,
    );
    await assert.rejects(
      psql(`set role authenticated; select set_config('request.jwt.claim.role','authenticated',false); select public.games_set_matchmaking_profile('${M1}', 'male', true);`),
      /permission denied/i,
    );
    await assert.rejects(
      psql(`set role authenticated; select set_config('request.jwt.claim.role','authenticated',false); select * from public.games_get_my_matchmaking_profile('${M1}');`),
      /permission denied/i,
    );
    await assert.rejects(
      psql(`set role authenticated; select count(*) from private.game_matchmaking_queue;`),
      /permission denied/i,
    );
  });



  await t.test('server-side queue join rate limit blocks rapid retry abuse', async () => {
    const repeatedJoins = Array.from({ length: 15 }, () =>
      `select public.games_queue_join('${RATE_LIMIT_USER}', 'chess');`
    ).join("\n");
    await psql(asService(repeatedJoins));
    await assert.rejects(
      psql(asService(`select public.games_queue_join('${RATE_LIMIT_USER}', 'chess');`)),
      /Game request rate limit exceeded/i,
    );
    const left = await psql(asService(`select public.games_queue_leave('${RATE_LIMIT_USER}', 'chess');`));
    assert.equal(left.stdout.trim().split(/\r?\n/).at(-1), 't');
  });

  await t.test('a player already seated in an active Ludo room cannot enter the Chess queue', async () => {
    await assert.rejects(
      psql(asService(`select public.games_queue_join('${M1}', 'chess');`)),
      /already in an active game/i,
    );
  });

  await t.test('leaving the queue cancels only a waiting ticket', async () => {
    const joined = await psql(asService(`select public.games_queue_join('${U1}', 'chess');`));
    assert.match(joined.stdout.trim().split(/\r?\n/).at(-1), /^[0-9a-f-]{36}$/i);
    const left = await psql(asService(`select public.games_queue_leave('${U1}', 'chess');`));
    assert.equal(left.stdout.trim().split(/\r?\n/).at(-1), 't');
    const secondLeave = await psql(asService(`select public.games_queue_leave('${U1}', 'chess');`));
    assert.equal(secondLeave.stdout.trim().split(/\r?\n/).at(-1), 'f');
  });
});
