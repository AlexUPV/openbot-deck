import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const run = promisify(execFile);
export const openbotHome = join(homedir(), 'Library/Application Support/OpenBot');

// Select metadata only. Never read messages, credentials, or write to OpenBot.
export const snapshotSQL = `
WITH thread_owners AS (
  SELECT thread_id, agent_id FROM projection_threads
  UNION SELECT thread_id, agent_id FROM projection_agent_threads
), active AS (
  SELECT t.turn_id, t.thread_id, o.agent_id, t.started_at
  FROM projection_turns t JOIN thread_owners o USING(thread_id)
  WHERE t.status = 'running'
), pending AS (
  SELECT DISTINCT a.agent_id FROM active a
  JOIN projection_thread_activities p
    ON p.thread_id = a.thread_id AND p.turn_id = a.turn_id
  WHERE p.activity_type = 'prompt.requested'
    AND NOT EXISTS (
      SELECT 1 FROM projection_thread_activities r
      WHERE r.thread_id = p.thread_id AND r.turn_id = p.turn_id
        AND r.activity_type = 'prompt.resolved'
        AND json_extract(r.payload_json, '$.requestId') = json_extract(p.payload_json, '$.requestId')
    )
), delivery_state AS (
  SELECT recipient_agent_id AS agent_id,
    SUM(status = 'queued') AS queued,
    SUM(status IN ('starting', 'running')) AS working
  FROM projection_deliveries
  WHERE status IN ('queued', 'starting', 'running') GROUP BY recipient_agent_id
)
SELECT a.agent_id AS id,
  json_extract(a.agent_json, '$.name') AS name,
  json_extract(a.agent_json, '$.avatarSeed') AS avatarSeed,
  json_extract(a.agent_json, '$.avatarHue') AS avatarHue,
  json_extract(a.agent_json, '$.avatarColor') AS avatarColor,
  json_extract(a.agent_json, '$.avatarUrl') AS avatarUrl,
  CASE WHEN p.agent_id IS NOT NULL THEN 'waiting'
    WHEN EXISTS(SELECT 1 FROM active x WHERE x.agent_id = a.agent_id) OR COALESCE(d.working,0) > 0 THEN 'working'
    WHEN COALESCE(d.queued,0) > 0 THEN 'queued' ELSE 'ready' END AS status
FROM projection_agents a
LEFT JOIN delivery_state d ON d.agent_id = a.agent_id
LEFT JOIN pending p ON p.agent_id = a.agent_id
ORDER BY a.sort_order, a.agent_id;
`;

export async function readSnapshot(db = join(openbotHome, 'openbot.db')) {
  const { stdout } = await run('/usr/bin/sqlite3', ['-readonly', '-json', '-cmd', '.timeout 1000', db, snapshotSQL], {
    timeout: 4000, maxBuffer: 1024 * 1024,
  });
  const agents = JSON.parse(stdout || '[]');
  if (!Array.isArray(agents) || agents.some(a => typeof a.id !== 'string' || typeof a.name !== 'string')) {
    throw new Error('Formato de agentes incompatible');
  }
  return agents;
}

export async function appIsRunning(root = openbotHome) {
  try {
    const lock = await readlink(join(root, 'SingletonLock'));
    const pid = Number(lock.match(/-(\d+)$/)?.[1]);
    if (!Number.isSafeInteger(pid) || pid <= 0) return false;
    const { stdout } = await run('/bin/ps', ['-p', String(pid), '-o', 'comm='], { timeout: 1500 });
    return /\/OpenBot\.app\/Contents\/MacOS\/OpenBot\s*$/.test(stdout);
  } catch { return false; }
}

export async function readChannels(db = join(openbotHome, 'openbot.db')) {
  const { stdout } = await run('/usr/bin/sqlite3', ['-readonly', '-json', '-cmd', '.timeout 1000', db,
    "SELECT channel_id AS id, json_extract(channel_json,'$.name') AS name FROM projection_channels WHERE json_extract(channel_json,'$.archivedAt') IS NULL;"], { timeout: 4000, maxBuffer: 262144 });
  const channels = JSON.parse(stdout || '[]');
  if (!Array.isArray(channels) || channels.some(c => typeof c.id !== 'string' || typeof c.name !== 'string')) throw new Error('Unsupported channel metadata');
  return channels;
}
