import { build } from 'esbuild';
import { mkdir, writeFile, copyFile, unlink, readFile, rm, mkdtemp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { readSnapshot, readChannels, openbotHome } from '../src/status.mjs';
import { agentImage, toggleImage, voiceImage, channelImage, folderImage, backImage, syncImage, threadsImage } from '../src/images.mjs';
import sharp from 'sharp';
import { tintRamp } from '@norbert_bodziony/bloub/plush';
import { bloubAvatarProfile } from '../src/avatar-profile.mjs';

const root = '../local_dont_share/com.community.openbot-agents.sdPlugin';
await mkdir(`${root}/bin`, { recursive: true });
await mkdir(`${root}/images`, { recursive: true });
let previousReleaseRepository = '';
try { previousReleaseRepository = JSON.parse(await readFile(`${root}/config.json`, 'utf8')).releaseRepository || ''; }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const agents = await readSnapshot();
const channels = await readChannels();
const assets = 'node_modules/@norbert_bodziony/bloub/dist/package/assets';
const eye = await sharp(`${assets}/fred-oeil0-y.webp`).trim().resize({ height: 96 }).png().toBuffer();
for (const agent of agents) {
  const profile = bloubAvatarProfile(agent.avatarSeed || agent.id, agent.avatarHue ?? null, agent.avatarColor ?? null);
  const {data, info} = await sharp(`${assets}/forme-${profile.shape}.webp`).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const ramp = tintRamp(profile.color);
  for (let i=0; i<data.length; i+=4) {
    const luminance = data[i];
    data[i] = ramp[luminance*3]; data[i+1] = ramp[luminance*3+1]; data[i+2] = ramp[luminance*3+2];
  }
  const body = await sharp(data,{raw:info}).resize(256,256).png().toBuffer();
  agent.bodyImage = `data:image/png;base64,${body.toString('base64')}`;
  agent.eyeImage = `data:image/png;base64,${eye.toString('base64')}`;
}
// Folders mirror the top-level OpenBot sidebar sections. Each one ships as a plugin profile,
// because plugins may only switch to profiles bundled with them.
async function sidebarFolders() {
  let layout;
  try { layout = JSON.parse(await readFile(join(openbotHome, 'openbot-sidebar-layout-v1.json'), 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const order = layout.order || [];
  const rank = id => (order.indexOf(id) + 1) || order.length + 1;
  const assigned = layout.agentAssignments || {};
  const sections = (layout.sections || []).filter(s => s.id !== s.parentId);
  // Builds one folder per section with agents, channels (threads) and subfolders; empty ones are skipped.
  const build = (section, seen) => {
    if (seen.has(section.id)) return null;
    seen = new Set([...seen, section.id]);
    const children = sections.filter(s => s.parentId === section.id).sort((a, b) => rank(a.id) - rank(b.id))
      .map(s => build(s, seen)).filter(Boolean);
    const agentIds = agents.filter(a => assigned[a.id] === section.id).map(a => a.id);
    const channelIds = channels.filter(c => assigned[c.id] === section.id).map(c => c.id);
    if (!children.length && !agentIds.length && !channelIds.length) return null;
    return { id: section.id, name: section.name, profile: `profiles/openbot-${section.id}`, children, agentIds, channelIds,
      // Every agent below this folder, so its activity dots cover subfolders too.
      allAgentIds: [...agentIds, ...children.flatMap(c => c.allAgentIds)] };
  };
  const ids = new Set(sections.map(s => s.id));
  return sections.filter(s => !ids.has(s.parentId)).sort((a, b) => rank(a.id) - rank(b.id))
    .map(s => build(s, new Set())).filter(Boolean);
}
let deviceModel = '20GBA9901'; // Generic 15-key model; the real one is read from the private installation record.
try {
  const installation = JSON.parse(await readFile('../local_dont_share/installation.json', 'utf8'));
  deviceModel = JSON.parse(await readFile(join(installation.profile, 'manifest.json'), 'utf8')).Device?.Model || deviceModel;
} catch (error) { if (error.code !== 'ENOENT') throw error; }
const folders = await sidebarFolders();
const pluginAction = (kind, settings = {}) => ({ Name: settings.name || kind, Settings: { kind, ...settings }, State: 0,
  States: [{ Title: '', TitleShow: 'off' }], UUID: `com.community.openbot-agents.${kind}` });
await rm(`${root}/profiles`, { recursive: true, force: true });
await mkdir(`${root}/profiles`, { recursive: true });
const folderButton = f => pluginAction('folder', { name: f.name, profile: f.profile, agentIds: f.allAgentIds });
const allFolders = list => list.flatMap(f => [f, ...allFolders(f.children)]);
for (const folder of allFolders(folders)) {
  const work = await mkdtemp(join(tmpdir(), 'openbot-deck-'));
  const uuid = createHash('sha256').update(folder.id).digest('hex').toUpperCase().replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*/, '$1-$2-$3-$4-$5');
  const dir = join(work, `${uuid}.sdProfile`);
  await mkdir(dir);
  const actions = { '0,0': pluginAction('back', { name: 'Volver' }) };
  const slots = [...Array(15).keys()].map(i => `${i % 5},${Math.floor(i / 5)}`).slice(1);
  const items = [
    ...folder.children.map(folderButton),
    ...folder.agentIds.map(id => pluginAction('agent', { agentId: id, name: agents.find(a => a.id === id).name })),
    ...folder.channelIds.map(id => pluginAction('channel', { channelId: id, name: channels.find(c => c.id === id).name })),
  ];
  if (items.length > slots.length) console.warn(`La carpeta ${folder.name} tiene más de ${slots.length} elementos; se omiten los últimos.`);
  items.slice(0, slots.length).forEach((item, i) => { actions[slots[i]] = item; });
  await writeFile(join(dir, 'manifest.json'), JSON.stringify({ Actions: actions, DeviceModel: deviceModel,
    InstalledByPluginUUID: 'com.community.openbot-agents', Name: `OpenBot · ${folder.name}`, Version: '1.0' }));
  execFileSync('/usr/bin/zip', ['-qr', join(process.cwd(), `${root}/${folder.profile}.streamDeckProfile`), `${uuid}.sdProfile`], { cwd: work });
  await rm(work, { recursive: true, force: true });
}
await writeFile(`${root}/config.json`, JSON.stringify({ agents: agents.map(({ status, ...a }) => a), channels, folders: folders.map(f => ({ id: f.id, name: f.name, profile: f.profile, agentIds: f.allAgentIds })), releaseRepository: process.env.OPENBOT_DECK_RELEASE_REPOSITORY || previousReleaseRepository }, null, 2));
await build({ entryPoints: ['src/plugin.mjs'], outfile: `${root}/bin/plugin.mjs`, bundle: true, platform: 'node', target: 'node20', format: 'esm', banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" } });
execFileSync('/usr/bin/swiftc', ['-O', '-target', `${process.arch === 'arm64' ? 'arm64' : 'x86_64'}-apple-macosx13.0`, 'src/ui-helper.swift', '-o', `${root}/bin/ui-helper`], { stdio: 'inherit' });
for (const [name, svg] of Object.entries({ agent: agentImage(agents[0], 'ready'), toggle: toggleImage(true), voice: voiceImage(), live: voiceImage('live'), mute: voiceImage('mute'), interrupt: voiceImage('interrupt'), speed: voiceImage('speed'), 'cancel-dictation': voiceImage('cancel-dictation'), updates: voiceImage('updates'), channel: channelImage('Canal'), folder: folderImage(), back: backImage(), sync: syncImage(), threads: threadsImage() })) {
  await unlink(`${root}/images/${name}.svg`).catch(error => { if (error.code !== 'ENOENT') throw error; });
  await sharp(Buffer.from(svg)).resize(144, 144).png().toFile(`${root}/images/${name}.png`);
  await sharp(Buffer.from(svg)).resize(288, 288).png().toFile(`${root}/images/${name}@2x.png`);
}
await copyFile('node_modules/@norbert_bodziony/bloub/LICENSE', `${root}/LICENSE-Bloub.txt`);
await copyFile('node_modules/ws/LICENSE', `${root}/LICENSE-ws.txt`);
const actions = [
  ['agent', 'Agente OpenBot', 'Abre el chat y muestra el estado del agente.'],
  ['toggle', 'Seguimiento ON/OFF', 'Activa o detiene las consultas de estado.'],
  ['channel', 'Canal OpenBot', 'Selecciona este canal en OpenBot.'],
  ['voice', 'Dictado en el chat activo', 'Graba y transcribe al borrador.'],
  ['live', 'Voz en directo', 'Inicia o termina la conversación por voz.'],
  ['mute', 'Micrófono', 'Silencia o activa el micrófono de la llamada.'],
  ['interrupt', 'Interrumpir', 'Interrumpe la respuesta de voz.'],
  ['updates', 'Versiones', 'Consulta las versiones publicadas; no instala cambios.'],
  ['speed', 'Velocidad', 'Cambia la velocidad de reproducción.'],
  ['cancel-dictation', 'Cancelar dictado', 'Descarta la grabación de dictado.'],
  ['folder', 'Carpeta OpenBot', 'Abre la carpeta de una sección; muestra actividad de sus agentes.'],
  ['back', 'Volver', 'Vuelve al perfil anterior.'],
  ['threads', 'Hilos', 'Abre los hilos de tareas del agente activo (o la página de hilos).'],
  ['sync', 'Actualizar', 'Regenera agentes, carpetas e hilos con los cambios de OpenBot.'],
].map(([key, Name, Tooltip]) => ({ UUID: `com.community.openbot-agents.${key}`, Name, Tooltip, Icon: `images/${key}`, PropertyInspectorPath: 'inspector.html', Controllers: ['Keypad'], SupportedInMultiActions: false, States: [{ Image: `images/${key}`, Title: '', ShowTitle: false }] }));
await copyFile('src/inspector.html', `${root}/inspector.html`);
await writeFile(`${root}/manifest.json`, JSON.stringify({
  $schema: 'https://schemas.elgato.com/streamdeck/plugins/manifest.json',
  UUID: 'com.community.openbot-agents', Name: 'OpenBot · Agentes', Author: 'OpenBot Stream Deck contributors', Version: '0.3.2.0',
  Description: 'Agentes, canales y dictado de OpenBot. Seguimiento local con interruptor ON/OFF.',
  Icon: 'images/agent', Category: 'OpenBot · Agentes', CategoryIcon: 'images/agent',
  CodePath: 'bin/plugin.mjs', SDKVersion: 2, Nodejs: { Version: '20' },
  Software: { MinimumVersion: '6.6' }, OS: [{ Platform: 'mac', MinimumVersion: '13' }], Actions: actions,
  Profiles: allFolders(folders).map(f => ({ Name: f.profile, DeviceType: 0, Readonly: false, DontAutoSwitchWhenInstalled: true })),
}, null, 2));
console.log(`Built: ${agents.length} agents, ${folders.length} folders, ${root}`);
