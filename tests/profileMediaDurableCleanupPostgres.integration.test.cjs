const test = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { join } = require('node:path');

const execFileAsync = promisify(execFile);
const databaseUrl = process.env.DATABASE_URL;
const parsed = databaseUrl ? new URL(databaseUrl) : null;
const isLocal = !!parsed && ['localhost','127.0.0.1','::1'].includes(parsed.hostname);
const fixture = join(__dirname, 'fixtures', 'profile-media-cleanup-postgres.sql');
const migration = join(__dirname, '..', 'supabase_profile_media_durable_cleanup.sql');
const A='30000000-0000-4000-8000-000000000001';
const B='30000000-0000-4000-8000-000000000002';

async function psql(sql, options={}) {
  const args=['-X','-q','-v','ON_ERROR_STOP=1','--dbname',options.db||databaseUrl];
  if(options.file) args.push('-f',options.file); else args.push('-A','-t','-c',sql);
  return execFileAsync('psql',args,{env:process.env,maxBuffer:4*1024*1024});
}
function asUser(id, statement, role='authenticated') {
  return `set role ${role}; select set_config('request.jwt.claim.sub','${id}',false); select set_config('request.jwt.claims','{"role":"${role}","sub":"${id}"}',false); ${statement};`;
}
function asWorker(statement) {
  return `set role service_role; select set_config('request.jwt.claims','{"role":"service_role"}',false); ${statement};`;
}
function lastLine(output) { return String(output?.stdout ?? output ?? '').trim().split(/\r?\n/).filter(Boolean).at(-1); }

test('profile media intents, transactional cleanup queue and worker claims are enforced by PostgreSQL', {
  skip: !isLocal ? 'Requires the isolated local PostgreSQL service configured in CI.' : false,
}, async () => {
  const name='meei_media_recovery_'+process.pid;
  const isolated=new URL(databaseUrl); isolated.pathname='/'+name; const db=isolated.toString();
  await psql('create database '+name,{db:databaseUrl});
  try {
    await psql('',{db,file:fixture});
    await psql('',{db,file:migration});
    await psql(`insert into public.profiles(id) values ('${A}'),('${B}')`,{db});

    await assert.rejects(psql(asUser(A,"select public.create_profile_media_upload_intent('avatar','video/mp4')"),{db}),/Avatar must be an allowed image type|Avatar cannot be a video/i);
    await assert.rejects(psql(asUser(A,"select public.create_profile_media_upload_intent('unknown','image/jpeg')"),{db}),/Unsupported profile media kind/i);
    await assert.rejects(psql(asUser(A,"select public.create_profile_media_upload_intent('cover','image/gif')"),{db}),/Unsupported profile media MIME type/i);
    await assert.rejects(psql(asUser(A,"select public.create_profile_media_upload_intent('cover','image/jpeg')",'anon'),{db}),/permission denied for function/i);

    const first=lastLine(await psql(asUser(A,"select public.create_profile_media_upload_intent('cover','image/jpeg')"),{db}));
    assert.match(first,new RegExp('^'+A+'/cover/[0-9a-f-]{36}\\.jpg$','i'));
    await psql(asUser(A,`insert into public.profile_media(user_id,kind,position,storage_path,media_type) values ('${A}','cover',0,'${first}','image')`),{db});
    const attached=lastLine(await psql(`select state from meei_private.profile_media_upload_intents where storage_path='${first}'`,{db}));
    assert.equal(attached,'attached');

    const crossOwner=lastLine(await psql(asUser(A,"select public.create_profile_media_upload_intent('cover','image/jpeg')"),{db}));
    await assert.rejects(psql(asUser(B,`insert into public.profile_media(user_id,kind,position,storage_path,media_type) values ('${B}','cover',0,'${crossOwner}','image')`),{db}),/valid pending upload intent/i);

    const second=lastLine(await psql(asUser(A,"select public.create_profile_media_upload_intent('cover','image/jpeg')"),{db}));
    await psql(asUser(A,`update public.profile_media set storage_path='${second}', updated_at=now() where user_id='${A}' and kind='cover' and position=0`),{db});
    const queued=lastLine(await psql(`select count(*) from meei_private.profile_media_cleanup_jobs where storage_path='${first}'`,{db}));
    assert.equal(queued,'1');

    const third=lastLine(await psql(asUser(A,"select public.create_profile_media_upload_intent('cover','image/jpeg')"),{db}));
    await psql(`begin; set role authenticated; select set_config('request.jwt.claim.sub','${A}',false); select set_config('request.jwt.claims','{"role":"authenticated","sub":"${A}"}',false); update public.profile_media set storage_path='${third}' where user_id='${A}' and kind='cover' and position=0; rollback;`,{db});
    const thirdState=lastLine(await psql(`select state from meei_private.profile_media_upload_intents where storage_path='${third}'`,{db}));
    assert.equal(thirdState,'pending','rolled-back metadata update must not commit the intent attachment');

    await psql(asUser(A,`delete from public.profile_media where user_id='${A}' and kind='cover'`),{db});
    const secondQueued=lastLine(await psql(`select count(*) from meei_private.profile_media_cleanup_jobs where storage_path='${second}'`,{db}));
    assert.equal(secondQueued,'1');

    await psql(`update meei_private.profile_media_upload_intents set created_at=now()-interval '3 hours' where storage_path='${third}'`,{db});
    const claimed=JSON.parse(lastLine(await psql(asWorker("select public.claim_profile_media_cleanup_batch(25)"),{db})));
    assert.ok(claimed.some(item=>item.work_type==='upload_intent' && item.storage_path===third));
    const deleting=lastLine(await psql(`select state from meei_private.profile_media_upload_intents where storage_path='${third}'`,{db}));
    assert.equal(deleting,'deleting');

    await assert.rejects(psql(asUser(A,`insert into public.profile_media(user_id,kind,position,storage_path,media_type) values ('${A}','cover',0,'${third}','image')`),{db}),/valid pending upload intent/i);
    await assert.rejects(psql(asUser(A,'select * from meei_private.profile_media_cleanup_jobs'),{db}),/permission denied for schema meei_private/i);
    await assert.rejects(psql(asUser(A,'select * from meei_private.profile_media_cleanup_jobs','service_role'),{db}),/permission denied for schema meei_private/i);
  } finally {
    await psql('drop database if exists '+name,{db:databaseUrl});
  }
});
