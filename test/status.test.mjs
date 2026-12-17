import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { readSnapshot, appIsRunning } from '../src/status.mjs';
import { agentImage } from '../src/images.mjs';

test('Per-agent task/queue/prompt state and read-only database queries', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'openbot-deck-test-'));
  const db = join(dir, 'fixture.db');
  try {
    execFileSync('/usr/bin/sqlite3', [db], { input: `
      CREATE TABLE projection_agents(agent_id TEXT,agent_json TEXT,sort_order INTEGER);
      CREATE TABLE projection_threads(thread_id TEXT,agent_id TEXT);
      CREATE TABLE projection_agent_threads(thread_id TEXT,agent_id TEXT);
      CREATE TABLE projection_turns(turn_id TEXT,thread_id TEXT,status TEXT,started_at TEXT);
      CREATE TABLE projection_deliveries(recipient_agent_id TEXT,status TEXT);
      CREATE TABLE projection_thread_activities(thread_id TEXT,turn_id TEXT,activity_type TEXT,payload_json TEXT);
      CREATE TABLE projection_thread_messages(thread_id TEXT,message_id TEXT,turn_id TEXT,author TEXT,item_type TEXT,created_at TEXT);
      CREATE TABLE projection_thread_reads(thread_id TEXT,member_id TEXT,through_message_id TEXT);
      INSERT INTO projection_thread_messages VALUES('main-a','m1','t1','assistant','final_answer','2026-01-01'),
        ('main-a','m2','t2','assistant','commentary','2026-01-02'),('main-a','m3','t2','assistant','final_answer','2026-01-03'),
        ('main-a','m4','t3','assistant','final_answer','2026-01-04'),('main-b','n1','u1','assistant','final_answer','2026-01-01');
      INSERT INTO projection_thread_reads VALUES('main-a','member','m1');
      INSERT INTO projection_agents VALUES
        ('a','{"name":"Uno <&>","avatarSeed":"seed","threadId":"main-a"}',0),('b','{"name":"Dos"}',1),('c','{"name":"Tres"}',2);
      INSERT INTO projection_threads VALUES('main-a','a');
      INSERT INTO projection_agent_threads VALUES('task-a','a');
      INSERT INTO projection_turns VALUES('turn-a','task-a','running','2026-01-01');
      INSERT INTO projection_deliveries VALUES('b','queued'),('c','completed'),('c','failed');
    ` });
    let rows = await readSnapshot(db);
    assert.deepEqual(rows.map(a => a.status), ['working','queued','ready']);
    assert.deepEqual(rows.map(a => a.unread), [2, 0, 0]);
    execFileSync('/usr/bin/sqlite3', [db], { input: `INSERT INTO projection_thread_activities VALUES('task-a','turn-a','prompt.requested','{"requestId":"req"}');` });
    rows = await readSnapshot(db);
    assert.equal(rows[0].status, 'waiting');
    execFileSync('/usr/bin/sqlite3', [db], { input: `INSERT INTO projection_thread_activities VALUES('task-a','turn-a','prompt.resolved','{"requestId":"req"}');` });
    assert.equal((await readSnapshot(db))[0].status, 'working');
    execFileSync('/usr/bin/sqlite3', [db], { input: `UPDATE projection_turns SET status='completed';` });
    assert.equal((await readSnapshot(db))[0].status, 'ready');
    assert.equal(execFileSync('/usr/bin/sqlite3',[db,'PRAGMA integrity_check;'],{encoding:'utf8'}).trim(),'ok');
    assert.match(agentImage(rows[0]), /Uno &lt;&amp;&gt;/);
    assert.notEqual(agentImage(rows[0], 'working', 1), agentImage(rows[0], 'working', 2));
    assert.equal(agentImage(rows[0], 'off', 1), agentImage(rows[0], 'off', 2));
    assert.doesNotMatch(agentImage(rows[0], 'working', 2), /NaN|Infinity/);
    assert.equal(await appIsRunning(dir), false);
    await assert.rejects(readSnapshot(join(dir,'missing.db')));
  } finally { await rm(dir, { recursive:true, force:true }); }
});
