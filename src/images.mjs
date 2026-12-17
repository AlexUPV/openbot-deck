// One OpenBot blue for every key; darker tones use the same hue.
export const blue = '#63b4ff';
// One line weight for every icon (the key frame has its own).
const stroke = 5;
import { BotEngine, SHAPE_BY_ID, EXPRESSION_BY_ID } from '@norbert_bodziony/bloub';
import { bloubAvatarProfile } from './avatar-profile.mjs';

export const stateStyles = {
  ready: ['LISTO', '#54dca0'], working: ['EN CURSO', blue],
  waiting: ['TE ESPERA', '#ffcc66'], queued: ['EN COLA', '#c4a0ff'],
  offline: ['SIN OPENBOT', '#8c96a8'], off: ['PAUSADO', '#8c96a8'],
  error: ['SIN DATOS', '#ff8686'], missing: ['NO EXISTE', '#ff8686'],
};
export const xml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));

function svg(content, accent = blue, active = false) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
  <defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#202b3d"/><stop offset="1" stop-color="#10151f"/></linearGradient><radialGradient id="ball" cx=".35" cy=".25" r=".75"><stop stop-color="#dcf3ff"/><stop offset=".4" stop-color="${accent}"/><stop offset="1" stop-color="${accent}" stop-opacity=".6"/></radialGradient></defs>
  <rect x="4" y="4" width="136" height="136" rx="20" fill="url(#bg)" stroke="${active ? '#c1f0ff' : '#344256'}" stroke-width="${active ? 7 : 2}"/>
  <g font-family="Arial, sans-serif" text-anchor="middle">${content}</g></svg>`;
}
function nameLine(name, y = 110) {
  const text = [...name].slice(0, 19).join('');
  const size = text.length > 13 ? 12 : text.length > 9 ? 14 : 16;
  return `<text x="72" y="${y}" fill="#f3f6fc" font-size="${size}" font-weight="700">${xml(text)}</text>`;
}
export function workingBalls(seconds, y = 128) {
  return [0,1,2].map(i => `<circle cx="${60+i*12}" cy="${(y-Math.max(0,Math.sin(seconds*5-i*.8))*8).toFixed(2)}" r="3.5" fill="url(#ball)"/>`).join('');
}
export function folderImage(name = '', state = 'ready', seconds = 0, unread = 0) {
  const accent = blue;
  const count = unread > 99 ? '99+' : String(unread);
  const badge = unread > 0 ? `<circle cx="108" cy="32" r="15" fill="#ff5a5f"/><text x="108" y="38" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${count.length > 2 ? 12 : 16}" font-weight="700" fill="#fff">${count}</text>` : '';
  return svg(`<path d="M40 30h22l7 8h35a5 5 0 0 1 5 5v31a5 5 0 0 1-5 5H40a5 5 0 0 1-5-5V35a5 5 0 0 1 5-5z" fill="${accent}" fill-opacity=".22" stroke="${accent}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M35 46h74" stroke="${accent}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>
  ${name ? nameLine(name, 104) : ''}${state === 'working' ? workingBalls(seconds, 126) : ''}${badge}`, accent);
}
export function backImage() {
  return svg(`<path d="M86 42L56 72l30 30" fill="none" stroke="${blue}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`, blue);
}
export function agentImage(agent, state = agent.status, seconds = 0, active = false) {
  const [, accent] = stateStyles[state] || stateStyles.error;
  const profile = bloubAvatarProfile(agent.avatarSeed || agent.id, agent.avatarHue ?? null, agent.avatarColor ?? null);
  const moving = seconds > 0 && (state === 'working' || state === 'waiting');
  const engine = new BotEngine(100, 'idle', SHAPE_BY_ID.get(profile.shape).radii, EXPRESSION_BY_ID.get(profile.expression));
  if (moving) engine.setLook({ yaw: Math.sin(seconds * .8) * (state === 'working' ? 22 : 8), pitch: Math.cos(seconds * .6) * 8, mix: 1, spin: 0, wander: 0, blink: 0 }, 0, .001);
  const frame = engine.sample(moving ? seconds : 0);
  const phase = seconds % (state === 'waiting' ? 4 : 6);
  const lid = moving && phase < .4 ? Math.max(.12, Math.abs(phase - .2) / .2) : 1;
  const head = agent.bodyImage ? `<image href="${agent.bodyImage}" x="-158" y="-158" width="316" height="316"/>` : `<path d="${frame.bodyPath}" fill="${profile.color}"/>`;
  const eyes = frame.eyes.map(eye => agent.eyeImage
    ? `<g transform="${eye.matrix} scale(1 ${lid.toFixed(2)})"><image href="${agent.eyeImage}" x="${-eye.w*.6}" y="${-eye.h*.58}" width="${eye.w*1.2}" height="${eye.h*1.16}" preserveAspectRatio="none"/></g>`
    : `<path d="${eye.d}" transform="${eye.matrix} scale(1 ${lid.toFixed(2)})" fill="#141c29"/>`).join('');
  const body = `<g transform="translate(72 57) scale(.39)">${head}${eyes}</g>`;
  const working = state === 'working' ? workingBalls(seconds) : '';
  // Top line only when it tells something the rest of the key does not (waiting, queued, errors).
  const line = ['waiting', 'queued', 'error', 'missing'].includes(state) ? `<rect x="22" y="12" width="100" height="3" rx="1.5" fill="${accent}"/>` : '';
  const warning = ['error','missing','offline'].includes(state) ? `<text x="72" y="129" fill="${accent}" font-size="11">!</text>` : state === 'off' ? `<path d="M68 120v9M76 120v9" stroke="${accent}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  return svg(`${body}${nameLine(agent.name)}${working}${warning}${line}`, accent, active);
}
const controlsPalette = { bright: blue, dim: '#3a6d9e', disabled: '#657383', warning: '#d8b576' };
export function toggleImage(enabled, health = 'ready') {
  const accent = health === 'error' && enabled ? controlsPalette.warning : enabled ? controlsPalette.bright : controlsPalette.disabled;
  return svg(`<rect x="27" y="48" width="90" height="48" rx="24" fill="${enabled ? '#244466' : '#303b4a'}"/>
    <circle cx="${enabled ? 91 : 53}" cy="72" r="18" fill="${accent}"/>
    ${health === 'error' && enabled ? '<path d="M72 110v8m0 5v2" stroke="#d8b576" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>' : ''}`, accent);
}
export function channelImage(name, lines = [name], active = false) {
  return svg(`<path d="M43 32h58v39H74L60 82V71H43z" fill="none" stroke="${blue}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M56 45h32M56 57h22" stroke="${blue}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>
  ${lines.slice(0, 3).map((text, i) => nameLine(text, 101 + i * 16)).join('')}`, blue, active);
}
export function voiceImage(kind = 'voice', state = {}) {
  const live = state.live === true;
  const muted = state.muted === true;
  const recording = state.dictation === 'recording';
  const busy = state.dictation === 'busy';
  const available = kind === 'voice' ? ['idle', 'recording', 'busy'].includes(state.dictation)
    : kind === 'live' ? state.liveAvailable === true || live
    : !['mute', 'interrupt', 'speed'].includes(kind) || live;
  const active = (kind === 'live' && live) || (kind === 'voice' && recording) || (kind === 'updates' && state.state === 'available');
  const disabled = !available || (kind === 'mute' && muted) || (kind === 'cancel-dictation' && !recording && !busy) || (kind === 'updates' && ['unconfigured','error'].includes(state.state));
  const accent = disabled ? controlsPalette.disabled : active ? controlsPalette.bright : controlsPalette.dim;
  const speed = Number((state.speed?.match(/\d+(?:[.,]\d+)?/)?.[0] || '1').replace(',', '.'));
  const icon = kind === 'updates' ? '<path d="M99 48a35 35 0 1 0 7 31M99 31v21H78"/>'
    : kind === 'live' ? '<path d="M39 59v26m16-43v60m17-72v84m17-72v60m16-43v26"/>'
    : kind === 'interrupt' ? '<rect x="46" y="46" width="52" height="52" rx="8"/>'
    : kind === 'cancel-dictation' ? '<path d="M48 48l48 48M96 48L48 96"/>'
    : kind === 'speed' ? `<path d="M35 49l31 23-31 23zm39 0l31 23-31 23z"/>${live ? `<path d="M47 111h${Math.min(70, Math.max(12, speed * 26))}"/>` : ''}`
    : kind === 'voice' ? '<rect x="42" y="32" width="20" height="43" rx="10"/><path d="M31 63v7a21 21 0 0 0 42 0v-7M52 91v15m-12 0h24M85 51h23v50H85M91 64h10m-10 12h10m-10 12h10"/>'
    : `<rect x="61" y="34" width="22" height="43" rx="11"/><path d="M49 66v8a23 23 0 0 0 46 0v-8M72 97v13M59 110h26"/>${muted ? '<path d="M39 36l66 73"/>' : ''}`;
  return svg(`<g fill="none" stroke="${accent}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${icon}</g>`, accent, active);
}
export const dataImage = image => `data:image/svg+xml;base64,${Buffer.from(image).toString('base64')}`;

export function syncImage() {
  // Two arrows chasing each other around a ring: the usual "refresh" sign.
  return svg(`<g fill="none" stroke="${blue}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">
  <path d="M87.3 49.1a20 20 0 0 0-35.3 12.9l-7-7m7 7l7-7"/>
  <path d="M56.7 74.9a20 20 0 0 0 35.3-12.9l7 7m-7-7l-7 7"/></g>
  ${nameLine('Actualizar', 126)}`, blue);
}

export function threadsImage() {
  return svg(`<g fill="none" stroke="${blue}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">
  <path d="M38 34h54a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8H62l-14 12V76H38a8 8 0 0 1-8-8V42a8 8 0 0 1 8-8z"/><path d="M46 50h38M46 62h24"/></g>
  ${nameLine('Hilos', 120)}`, blue);
}
