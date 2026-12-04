const test = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { join } = require('node:path');

const execFileAsync = promisify(execFile);
const databaseUrl = process.env.DATABASE_URL;
const fixturePath = join(__dirname, 'fixtures', 'game-matchmaking-postgres.sql');
const baseSchemaPath = join(__dirname, '..', 'supabase_games_multiplayer_draft.sql');
const runtimeSchemaPath = join(__dirname, '..', 'supabase_games_multiplayer_runtime_draft.sql');

const P1 = '40000000-0000-4000-8000-000000000001';
const P2 = '40000000-0000-4000-8000-000000000002';
const P3 = '40000000-0000-4000-8000-000000000003';
const P4 = '40000000-0000-4000-8000-000000000004';
const OUTSIDER = '40000000-0000-4000-8000-000000000005';
const P6 = '40000000-0000-4000-8000-000000000006';
const P7 = '40000000-0000-4000-8000-000000000007';
const LUDO_ROOM = '40000000-0000-4000-8000-000000000011';
const CHESS_ROOM = '40000000-0000-4000-8000-000000000012';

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
function lastLine(result) {
  return result.stdout.trim().split(/\r?\n/).at(-1);
}

test('game runtime RPCs initialize rooms, serialize moves, and protect private Realtime notifications', {
  skip: !databaseUrl ? 'DATABASE_URL is not configured; isolated PostgreSQL runtime suite runs in CI.' : false,
}, async (t) => {
  await psql('', { file: fixturePath });
  await psql('', { file: baseSchemaPath });
  await psql('', { file: runtimeSchemaPath });
  await psql(`
    insert into auth.users(id) values
      ('${P1}'), ('${P2}'), ('${P3}'), ('${P4}'), ('${OUTSIDER}'), ('${P6}'), ('${P7}')
    on conflict (id) do nothing;
    insert into public.profiles(id, username, display_name) values
      ('${P1}', 'runtime_one', 'Runtime One'),
      ('${P2}', 'runtime_two', 'Runtime Two'),
      ('${P3}', 'runtime_three', 'Runtime Three'),
      ('${P4}', 'runtime_four', 'Runtime Four'),
      ('${OUTSIDER}', 'runtime_outsider', 'Runtime Outsider'),
      ('${P6}', 'runtime_six', 'Runtime Six'),
      ('${P7}', 'runtime_seven', 'Runtime Seven')
    on conflict (id) do update set username = excluded.username;
    insert into private.game_rooms(id, game_type, status, max_players, host_user_id, state)
    values
      ('${LUDO_ROOM}', 'ludo', 'active', 4, '${P1}', '{}'::jsonb),
      ('${CHESS_ROOM}', 'chess', 'active', 2, '${P6}', '{}'::jsonb);
    insert into private.game_room_players(room_id, user_id, seat) values
      ('${LUDO_ROOM}', '${P1}', 1), ('${LUDO_ROOM}', '${P2}', 2),
      ('${LUDO_ROOM}', '${P3}', 3), ('${LUDO_ROOM}', '${P4}', 4),
      ('${CHESS_ROOM}', '${P6}', 1), ('${CHESS_ROOM}', '${P7}', 2);
  `);

  await t.test('Ludo initialization creates exactly four canonical seats and snapshot requires membership', async () => {
    const initialized = await psql(asService(`select public.games_initialize_room('${P6}', '${CHESS_ROOM}');`));
    const room = JSON.parse(lastLine(initialized));
    assert.equal(room.game_type, 'ludo');
    assert.equal(room.state_version, 1);
    assert.equal(room.state.players.length, 4);
    assert.deepEqual(room.state.players.map(player => player.tokens), [
      [-1,-1,-1,-1], [-1,-1,-1,-1], [-1,-1,-1,-1], [-1,-1,-1,-1],
    ]);
    assert.deepEqual(room.state.players.map(player => player.username), [
      'runtime_one', 'runtime_two', 'runtime_three', 'runtime_four',
    ]);

    await assert.rejects(
      psql(asService(`select public.games_get_room_snapshot('${OUTSIDER}', '${CHESS_ROOM}');`)),
      /Only room members can access this game/i,
    );
  });

  await t.test('Chess initialization assigns two players and canonical starting FEN', async () => {
    const initialized = await psql(asService(`select public.games_initialize_room('${P6}', '${CHESS_ROOM}');`));
    const room = JSON.parse(lastLine(initialized));
    assert.equal(room.game_type, 'chess');
    assert.equal(room.state.players.length, 2);
    assert.equal(room.state.players[0].color, 'white');
    assert.equal(room.state.players[1].color, 'black');
    assert.match(room.state.fen, /^rnbqkbnr\/pppppppp\/8\/8\/8\/8\/PPPPPPPP\/RNBQKBNR w/);
  });

  await t.test('expected state version prevents stale moves and every accepted action is appended', async () => {
    const snapshot = JSON.parse(lastLine(await psql(asService(`select public.games_get_room_snapshot('${P6}', '${CHESS_ROOM}');`))));
    const nextState = { ...snapshot.state, dice: 6 };
    const nextJson = JSON.stringify(nextState).replace(/'/g, "''");
    const accepted = await psql(asService(`
      select public.games_apply_action(
        '${P6}', '${CHESS_ROOM}', ${snapshot.state_version},
        '{"type":"roll"}'::jsonb,
        '${nextJson}'::jsonb
      );
    `));
    const applied = JSON.parse(lastLine(accepted));
    assert.equal(applied.state_version, snapshot.state_version + 1);
    const count = await psql(`
      select (select state_version from private.game_rooms where id = '${CHESS_ROOM}') || ':' ||
             (select count(*) from private.game_moves where room_id = '${CHESS_ROOM}');
    `);
    assert.equal(lastLine(count), '2:1');

    await assert.rejects(
      psql(asService(`
        select public.games_apply_action(
          '${P6}', '${CHESS_ROOM}', ${snapshot.state_version},
          '{"type":"roll"}'::jsonb,
          '${nextJson}'::jsonb
        );
      `)),
      /Game state changed/i,
    );
    await assert.rejects(
      psql(asService(`
        select public.games_apply_action(
          '${OUTSIDER}', '${CHESS_ROOM}', 2,
          '{"type":"roll"}'::jsonb,
          '${nextJson}'::jsonb
        );
      `)),
      /Only room members can act/i,
    );
  });


  await t.test('server-side game action rate limit blocks rapid action spam', async () => {
    await psql(asService(`
      do $rate_limit_test$
      declare
        v_version bigint;
        v_state jsonb;
      begin
        for i in 1..30 loop
          select state_version, state into v_version, v_state
          from private.game_rooms where id = '${CHESS_ROOM}';
          v_state := v_state || jsonb_build_object('dice', (i % 6) + 1);
          perform public.games_apply_action(
            '${P6}', '${CHESS_ROOM}', v_version,
            jsonb_build_object('type', 'move'), v_state
          );
        end loop;
      end
      $rate_limit_test$;
    `));
    const snapshot = JSON.parse(lastLine(await psql(asService(
      `select public.games_get_room_snapshot('${P6}', '${CHESS_ROOM}');`
    ))));
    const nextState = JSON.stringify({ ...snapshot.state, fen: snapshot.state.fen }).replace(/'/g, "''");
    await assert.rejects(
      psql(asService(`
        select public.games_apply_action(
          '${P6}', '${CHESS_ROOM}', ${snapshot.state_version},
          '{"type":"roll"}'::jsonb, '${nextState}'::jsonb
        );
      `)),
      /Game request rate limit exceeded/i,
    );
  });

  await t.test('private Realtime broadcasts are visible to room members only', async () => {
    await psql(`insert into realtime.messages(extension) values ('broadcast');`);
    const member = await psql(`
      set role authenticated;
      select set_config('request.jwt.claim.sub', '${P1}', false);
      select set_config('realtime.topic', 'game-room:${LUDO_ROOM}', false);
      select count(*) from realtime.messages;
    `);
    assert.equal(lastLine(member), '1');

    const outsider = await psql(`
      set role authenticated;
      select set_config('request.jwt.claim.sub', '${OUTSIDER}', false);
      select set_config('realtime.topic', 'game-room:${LUDO_ROOM}', false);
      select count(*) from realtime.messages;
    `);
    assert.equal(lastLine(outsider), '0');

    await assert.rejects(
      psql(`set role authenticated; select count(*) from private.game_rooms;`),
      /permission denied/i,
    );
  });
});
