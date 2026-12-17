import { build } from 'esbuild';
import { mkdir, writeFile, copyFile, unlink, readFile, rm, mkdtemp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { readSnapshot, readChannels, openbotHome } from '../src/status.mjs';
import { agentImage, toggleImage, voiceImage, channelImage, folderImage, backImage } from '../src/images.mjs';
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
  const sections = new Map((layout.sections || []).map(s => [s.id, s]));
  const top = id => { const seen = new Set(); while (sections.get(id)?.parentId && !seen.has(id)) { seen.add(id); id = sections.get(id).parentId; } return sections.has(id) ? id : null; };
  const groups = new Map();
  for (const agent of agents) {
    const id = top(layout.agentAssignments?.[agent.id]);
    if (id) groups.set(id, [...(groups.get(id) || []), agent.id]);
  }
  const order = layout.order || [];
  const rank = id => (order.indexOf(id) + 1) || order.length + 1;
  return [...groups].sort(([a], [b]) => rank(a) - rank(b)).map(([id, agentIds]) => ({
    id, name: sections.get(id).name, agentIds: agentIds.slice(0, 14), profile: `profiles/openbot-${id}`,
  }));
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
for (const folder of folders) {
  const work = await mkdtemp(join(tmpdir(), 'openbot-deck-'));
  const uuid = createHash('sha256').update(folder.id).digest('hex').toUpperCase().replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*/, '$1-$2-$3-$4-$5');
  const dir = join(work, `${uuid}.sdProfile`);
  await mkdir(dir);
  const actions = { '0,0': pluginAction('back', { name: 'Volver' }) };
  const slots = [...Array(15).keys()].map(i => `${i % 5},${Math.floor(i / 5)}`).slice(1);
  folder.agentIds.forEach((id, i) => { actions[slots[i]] = pluginAction('agent', { agentId: id, name: agents.find(a => a.id === id).name }); });
  await writeFile(join(dir, 'manifest.json'), JSON.stringify({ Actions: actions, DeviceModel: deviceModel,
    InstalledByPluginUUID: 'com.community.openbot-agents', Name: `OpenBot · ${folder.name}`, Version: '1.0' }));
  execFileSync('/usr/bin/zip', ['-qr', join(process.cwd(), `${root}/${folder.profile}.streamDeckProfile`), `${uuid}.sdProfile`], { cwd: work });
  await rm(work, { recursive: true, force: true });
}
await writeFile(`${root}/config.json`, JSON.stringify({ agents: agents.map(({ status, ...a }) => a), channels, folders, releaseRepository: process.env.OPENBOT_DECK_RELEASE_REPOSITORY || previousReleaseRepository }, null, 2));
await build({ entryPoints: ['src/plugin.mjs'], outfile: `${root}/bin/plugin.mjs`, bundle: true, platform: 'node', target: 'node20', format: 'esm', banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" } });
execFileSync('/usr/bin/swiftc', ['-O', '-target', `${process.arch === 'arm64' ? 'arm64' : 'x86_64'}-apple-macosx13.0`, 'src/ui-helper.swift', '-o', `${root}/bin/ui-helper`], { stdio: 'inherit' });
for (const [name, svg] of Object.entries({ agent: agentImage(agents[0], 'ready'), toggle: toggleImage(true), voice: voiceImage(), live: voiceImage('live'), mute: voiceImage('mute'), interrupt: voiceImage('interrupt'), speed: voiceImage('speed'), 'cancel-dictation': voiceImage('cancel-dictation'), updates: voiceImage('updates'), channel: channelImage('Canal'), folder: folderImage(), back: backImage() })) {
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
].map(([key, Name, Tooltip]) => ({ UUID: `com.community.openbot-agents.${key}`, Name, Tooltip, Icon: `images/${key}`, PropertyInspectorPath: 'inspector.html', Controllers: ['Keypad'], SupportedInMultiActions: false, States: [{ Image: `images/${key}`, Title: '', ShowTitle: false }] }));
await copyFile('src/inspector.html', `${root}/inspector.html`);
await writeFile(`${root}/manifest.json`, JSON.stringify({
  $schema: 'https://schemas.elgato.com/streamdeck/plugins/manifest.json',
  UUID: 'com.community.openbot-agents', Name: 'OpenBot · Agentes', Author: 'OpenBot Stream Deck contributors', Version: '0.2.0.0',
  Description: 'Agentes, canales y dictado de OpenBot. Seguimiento local con interruptor ON/OFF.',
  Icon: 'images/agent', Category: 'OpenBot · Agentes', CategoryIcon: 'images/agent',
  CodePath: 'bin/plugin.mjs', SDKVersion: 2, Nodejs: { Version: '20' },
  Software: { MinimumVersion: '6.6' }, OS: [{ Platform: 'mac', MinimumVersion: '13' }], Actions: actions,
  Profiles: folders.map(f => ({ Name: f.profile, DeviceType: 0, Readonly: false, DontAutoSwitchWhenInstalled: true })),
}, null, 2));
console.log(`Built: ${agents.length} agents, ${folders.length} folders, ${root}`);
