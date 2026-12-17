import WebSocket from 'ws';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, mkdir, writeFile, rename, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSnapshot, readChannels, appIsRunning, openbotHome } from './status.mjs';
import { checkRelease, currentVersion } from './updates.mjs';
import { agentImage, toggleImage, voiceImage, channelImage, dataImage, folderImage, backImage, syncImage, threadsImage } from './images.mjs';

const run = promisify(execFile);
const pluginDir = dirname(dirname(fileURLToPath(import.meta.url)));
const dataDir = process.env.OPENBOT_STREAMDECK_DATA_DIR || join(homedir(), 'Library/Application Support/OpenBotStreamDeck');
const config = JSON.parse(await readFile(join(pluginDir, 'config.json'), 'utf8'));
const options = Object.fromEntries(process.argv.slice(2).reduce((pairs, value, i, all) => {
  if (i % 2 === 0) pairs.push([value.replace(/^-+/, ''), all[i + 1]]);
  return pairs;
}, []));
if (!/^\d+$/.test(options.port || '') || !options.pluginUUID || !options.registerEvent) {
  throw new Error('Stream Deck debe iniciar este complemento');
}
await mkdir(dataDir, { recursive: true, mode: 0o700 });
let enabled = true;
try { enabled = JSON.parse(await readFile(join(dataDir, 'settings.json'), 'utf8')).enabled === true; }
catch (error) { if (error.code !== 'ENOENT') enabled = false; }

const contexts = new Map();
let agents = new Map(config.agents.map(agent => [agent.id, agent]));
let health = 'error';
let timer;
let animation;
const animationStart = Date.now();
let generation = 0;
let inFlight = false;
let pollCount = 0;
let uiBusy = false;
let uiRevision = 0;
let stopping = false;
let lastUIError = null;
let activeName = null;
let lastControlEvent = null;
let lastAction = null;
let voiceState = {};
let releaseState = { state: config.releaseRepository ? 'pending' : 'unconfigured', version: currentVersion };
let nextReleaseCheck = 0;
let releaseCheckInFlight = false;
let channels = new Map((config.channels || []).map(c => [c.id, c]));
const voiceKinds = ['voice', 'live', 'mute', 'interrupt', 'speed', 'cancel-dictation'];
const socket = new WebSocket(`ws://127.0.0.1:${options.port}`);

function send(event, context, payload) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ event, context, payload }));
}
let diagnosticsWrite = Promise.resolve();
async function diagnostics(error = null) {
  const payload = JSON.stringify({
    pid: process.pid, enabled, health, pollCount, visibleActions: contexts.size,
    updatedAt: new Date().toISOString(), error, lastUIError, activeName, lastControlEvent, lastAction, voiceState, releaseState,
    agents: [...agents.values()].map(({ id, name, status }) => ({ id, name, status })),
  }, null, 2);
  const write = async () => {
    const path = join(dataDir, 'runtime.json');
    await writeFile(path + '.tmp', payload, { mode: 0o600 });
    await rename(path + '.tmp', path);
  };
  // Serialize callers and publish only complete snapshots; a failed write must not stall later diagnostics.
  diagnosticsWrite = diagnosticsWrite.then(write, write);
  return diagnosticsWrite;
}
function log(message) { send('logMessage', options.pluginUUID, { message }); }
// A folder is "working" when any agent inside it is; tracking must be on and OpenBot readable.
function folderState(settings) {
  if (!enabled || health !== 'ready') return 'ready';
  return (settings.agentIds || []).some(id => agents.get(id)?.status === 'working') ? 'working' : 'ready';
}
function animated(entry) {
  if (entry.settings.kind === 'folder') return folderState(entry.settings) === 'working';
  return ['working', 'waiting'].includes(agents.get(entry.settings.agentId)?.status);
}
function render(context, entry) {
  const { kind } = entry.settings;
  let svg;
  if (kind === 'toggle') svg = toggleImage(enabled, health);
  else if (kind === 'updates') svg = voiceImage('updates', releaseState);
  else if (voiceKinds.includes(kind)) svg = voiceImage(kind, voiceState);
  else if (kind === 'folder') svg = folderImage(entry.settings.name || '', folderState(entry.settings), (Date.now() - animationStart) / 1000,
    enabled && health === 'ready' ? (entry.settings.agentIds || []).reduce((sum, id) => sum + (agents.get(id)?.unread || 0), 0) : 0);
  else if (kind === 'back') svg = backImage();
  else if (kind === 'sync') svg = syncImage();
  else if (kind === 'threads') svg = threadsImage();
  else if (kind === 'channel') svg = channelImage(channels.get(entry.settings.channelId)?.name || entry.settings.name, channels.get(entry.settings.channelId)?.name === entry.settings.name ? entry.settings.lines : undefined, enabled && activeName === (channels.get(entry.settings.channelId)?.name || entry.settings.name));
  else {
    const agent = agents.get(entry.settings.agentId) || config.agents.find(a => a.id === entry.settings.agentId);
    if (!agent) { svg = toggleImage(false); }
    else {
      const state = !enabled ? 'off' : health !== 'ready' ? health : agent.status || 'missing';
      svg = agentImage(agent, state, (Date.now() - animationStart) / 1000, enabled && activeName === agent.name);
    }
  }
  const image = dataImage(svg);
  if (entry.image !== image) {
    entry.image = image;
    send('setTitle', context, { title: '', target: 0 });
    send('setImage', context, { image, target: 0 });
  }
}
function renderAll() { for (const [context, entry] of contexts) render(context, entry); }
function updateAnimation() {
  const needed = enabled && health === 'ready' && [...contexts.values()].some(animated);
  if (needed && !animation) animation = setInterval(() => {
    for (const [context, entry] of contexts) {
      if (animated(entry)) render(context, entry);
    }
  }, 125);
  if (!needed && animation) { clearInterval(animation); animation = undefined; }
}

async function pollRelease() {
  if (!enabled || stopping || !config.releaseRepository || releaseCheckInFlight || Date.now() < nextReleaseCheck) return;
  releaseCheckInFlight = true;
  nextReleaseCheck = Date.now() + 24 * 60 * 60 * 1000;
  const previousGeneration = generation;
  let result;
  try { result = await checkRelease(config.releaseRepository); }
  catch { result = { state: 'error', version: currentVersion }; }
  finally { releaseCheckInFlight = false; }
  if (!enabled || stopping || previousGeneration !== generation) return;
  releaseState = result;
  renderAll();
  await diagnostics().catch(() => {});
}
async function poll() {
  if (!enabled || stopping) return;
  if (inFlight) { timer = setTimeout(poll, 200); return; }
  void pollRelease();
  inFlight = true;
  const currentGeneration = generation;
  const currentUIRevision = uiRevision;
  let observedVoiceState = {};
  let error = null;
  try {
    const running = await appIsRunning();
    const snapshot = running ? await readSnapshot() : null;
    if (running) channels = new Map((await readChannels()).map(c => [c.id, c]));

    let selection = null;
    if (running) {
      try {
        const {stdout} = await run(join(pluginDir,'bin/ui-helper'), ['state', ...[...agents.values()].map(a=>a.name), ...[...channels.values()].map(c=>c.name)], {timeout: 3000, maxBuffer: 4096});
        observedVoiceState = JSON.parse(stdout);
        selection = observedVoiceState.selection || null;
      } catch (error) {
        observedVoiceState = {};
        lastUIError = String(error.stderr || 'No se puede leer el chat seleccionado').trim().slice(0,300);
      }
    }
    if (!enabled || currentGeneration !== generation) return;
    pollCount++;
    if (!uiBusy && currentUIRevision === uiRevision) {
      voiceState = observedVoiceState;
      activeName = selection;
    }
    if (snapshot) {
      agents = new Map(config.agents.map(fallback => [fallback.id,
        { ...fallback, ...(snapshot.find(a => a.id === fallback.id) || { status: 'missing' }) }]));
      health = 'ready';
    } else health = 'offline';
  } catch {
    if (!enabled || currentGeneration !== generation) return;
    health = 'error';
    error = 'No se puede leer el estado local de OpenBot';
    log(error);
  } finally {
    inFlight = false;
    if (currentGeneration === generation && !stopping) {
      renderAll();
      updateAnimation();
      await diagnostics(error).catch(() => log('No se pudo guardar el diagnóstico local'));
      if (enabled) timer = setTimeout(poll, 2000);
    }
  }
}
async function toggle(context) {
  const next = !enabled;
  try {
    const path = join(dataDir, 'settings.json');
    await writeFile(path + '.tmp', JSON.stringify({ enabled: next }), { mode: 0o600 });
    await rename(path + '.tmp', path);
  } catch {
    send('showAlert', context, {});
    log('No se pudo guardar ON/OFF. Se conserva el estado anterior');
    return;
  }
  enabled = next;
  if (!enabled) activeName = null;
  generation++;
  clearTimeout(timer);
  renderAll();
  updateAnimation();
  await diagnostics().catch(() => {});
  if (enabled) {
    // Let an obsolete query finish before starting a new generation.
    timer = setTimeout(poll, inFlight ? 2000 : 0);
  }
}
async function sectionsFor(id) {
  try {
    const layout = JSON.parse(await readFile(join(openbotHome, 'openbot-sidebar-layout-v1.json'), 'utf8'));
    const names = [];
    let sectionId = layout.agentAssignments?.[id];
    const seen = new Set();
    while (sectionId && !seen.has(sectionId)) {
      seen.add(sectionId);
      const section = layout.sections?.find(s => s.id === sectionId);
      if (!section) break;
      names.unshift(section.name);
      sectionId = section.parentId;
    }
    return names;
  } catch { return []; }
}
async function activate(context, settings) {
  if (settings.kind === 'toggle') return toggle(context);
  if (settings.kind === 'sync') {
    // The plugin lives in local_dont_share/, next to the source package that rebuilds it.
    const script = join(dirname(dirname(await realpath(pluginDir))), 'package/setup/sync.py');
    try {
      spawn('/usr/bin/python3', ['-B', script], { detached: true, stdio: 'ignore' }).unref();
      send('showOk', context, {});
    } catch { send('showAlert', context, {}); }
    return;
  }
  if (settings.kind === 'folder' || settings.kind === 'back') {
    const device = contexts.get(context)?.device;
    if (!device || (settings.kind === 'folder' && !settings.profile)) { send('showAlert', context, {}); return; }
    // Without a profile name Stream Deck returns to the previously active profile.
    socket.send(JSON.stringify({ event: 'switchToProfile', context: options.pluginUUID, device,
      payload: settings.kind === 'folder' ? { profile: settings.profile } : {} }));
    return;
  }
  if (uiBusy) return;
  uiBusy = true;
  uiRevision++;
  lastAction = { kind: settings.kind, status: 'running' };
  await diagnostics().catch(() => {});
  try {
    if (settings.kind === 'channel') channels = new Map((await readChannels()).map(c => [c.id, c]));
    const args = settings.kind === 'threads' ? ['threads', activeName || ''] : settings.kind === 'updates' ? ['open-release', config.releaseRepository || ''] : voiceKinds.includes(settings.kind) ? [settings.kind] : [
      'chat', agents.get(settings.agentId)?.name || channels.get(settings.channelId)?.name || settings.name,
      ...await sectionsFor(settings.agentId || settings.channelId),
    ];
    await run(join(pluginDir, 'bin/ui-helper'), args, { timeout: 8000, maxBuffer: 4096 });
    lastUIError = null;
    const { stdout } = await run(join(pluginDir, 'bin/ui-helper'), ['state', ...[...agents.values()].map(a=>a.name), ...[...channels.values()].map(c=>c.name)], { timeout: 5000, maxBuffer: 4096 });
    voiceState = JSON.parse(stdout); activeName = voiceState.selection || null;
    renderAll();
    lastAction = { kind: settings.kind, status: 'completed' };
  } catch (error) {
    lastAction = { kind: settings.kind, status: 'failed' };
    send('showAlert', context, {});
    // The helper prints only its own bounded error, never UI/chat contents.
    lastUIError = String(error.stderr || 'No se pudo abrir el chat o activar el dictado').trim().slice(0, 300);
    log(lastUIError);
  } finally { uiBusy = false; await diagnostics().catch(() => {}); }
}
socket.on('open', () => {
  socket.send(JSON.stringify({ event: options.registerEvent, uuid: options.pluginUUID }));
  if (enabled) void poll();
  else void diagnostics().catch(() => {});
});
socket.on('message', data => {
  try {
    const event = JSON.parse(String(data));
    if (event.event === 'willAppear' || event.event === 'didReceiveSettings') {
      const entry = { settings: event.payload.settings || {}, device: event.device };
      contexts.set(event.context, entry);
      render(event.context, entry);
      updateAnimation();
    } else if (event.event === 'willDisappear') { contexts.delete(event.context); updateAnimation(); }
    else if (event.event === 'keyUp') {
      const settings = contexts.get(event.context)?.settings || event.payload.settings || {};
      void activate(event.context, settings).catch(() => send('showAlert', event.context, {}));
    } else if (event.event === 'sendToPlugin') {
      lastControlEvent = { command: event.payload?.command === 'test' ? 'test' : 'unknown', knownContext: contexts.has(event.context) };
      void diagnostics().catch(() => {});
      if (event.payload?.command === 'test' && contexts.has(event.context)) {
        void activate(event.context, contexts.get(event.context).settings).then(() => {
          socket.send(JSON.stringify({event:'sendToPropertyInspector',action:event.action,context:event.context,payload:{message:lastUIError || 'Acción ejecutada',error:!!lastUIError}}));
        });
      }
    }
  } catch { log('Evento de Stream Deck no reconocido'); }
});
function shutdown() {
  stopping = true;
  clearTimeout(timer);
  clearInterval(animation);
  socket.close();
}
socket.on('close', () => { shutdown(); process.exit(0); });
socket.on('error', () => { shutdown(); process.exit(1); });
process.on('SIGTERM', () => { shutdown(); process.exit(0); });
process.on('SIGINT', () => { shutdown(); process.exit(0); });
