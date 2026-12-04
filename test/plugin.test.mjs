import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { build } from 'esbuild';
import { WebSocketServer } from 'ws';

test('WebSocket registration, private fixture voice controls and persistent monitoring lifecycle', async () => {
  const dir = await mkdtemp(join(tmpdir(),'openbot-deck-ws-'));
  const pluginDir = join(dir, 'fixture-plugin');
  await mkdir(join(pluginDir, 'bin'), { recursive: true });
  await writeFile(join(pluginDir, 'config.json'), JSON.stringify({ agents: [], channels: [{id:'fixture-channel',name:'Example channel'}] }));
  await build({ entryPoints:['src/plugin.mjs'], outfile:join(pluginDir,'bin/plugin.mjs'), bundle:true, platform:'node', target:'node20', format:'esm',
    banner:{js:"import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);"},
    plugins:[{name:'fictional-status',setup(builder){builder.onLoad({filter:/[/\\]status\.mjs$/},()=>({contents:`
      export const openbotHome = ${JSON.stringify(dir)};
      export async function appIsRunning(){return false;}
      export async function readSnapshot(){return [];}
      export async function readChannels(){return [{id:'fixture-channel',name:'Renamed example channel'}];}
    `,loader:'js'}));}}],
  });
  await writeFile(join(pluginDir,'bin/ui-helper'), `#!/usr/bin/env node
    const fs=require('node:fs');const path=require('node:path');
    const file=path.join(__dirname,'fixture-state.json');
    let state={dictation:'idle',live:false,muted:false};try{state=JSON.parse(fs.readFileSync(file));}catch{}
    const [command,name]=process.argv.slice(2);
    if(command==='voice')state.dictation=state.dictation==='idle'?'recording':'idle';
    if(command==='cancel-dictation')state.dictation='idle';
    if(command==='live')state.live=!state.live;
    if(command==='mute')state.muted=!state.muted;
    if(command==='chat')state.selection=name;
    fs.writeFileSync(file,JSON.stringify(state));
    console.log(JSON.stringify(state));
  `, {mode:0o700});
  const server = new WebSocketServer({port:0});
  await new Promise(resolve => server.once('listening',resolve));
  const messages=[];
  let child;
  let sampling = false;
  let samplingTask;
  let samplingError;
  async function waitFor(predicate) {
    for(let i=0;i<80;i++) { if(await predicate()) return; await sleep(100); }
    throw new Error('No llegó el evento esperado');
  }
  function start() {
    return spawn(process.execPath,[join(pluginDir,'bin/plugin.mjs'),'-port',String(server.address().port),'-pluginUUID','test-plugin','-registerEvent','registerPlugin'], {
      env:{...process.env,OPENBOT_STREAMDECK_DATA_DIR:dir},stdio:['ignore','pipe','pipe'],
    });
  }
  const state=async()=>JSON.parse(await readFile(join(dir,'runtime.json'),'utf8'));
  let socket;
  server.on('connection',ws=>{socket=ws;ws.on('message',d=>messages.push(JSON.parse(String(d))));});
  try {
    child=start();
    await waitFor(()=>messages.some(m=>m.event==='registerPlugin'));
    assert.equal(messages[0].uuid,'test-plugin');
    socket.send(JSON.stringify({event:'willAppear',context:'toggle',payload:{settings:{kind:'toggle'}}}));
    await waitFor(()=>messages.some(m=>m.event==='setImage'));
    assert.match(messages.find(m=>m.event==='setImage').payload.image,/^data:image\/svg\+xml;base64,/);
    await waitFor(async () => { try { await state(); return true; } catch (error) { if (error.code === 'ENOENT') return false; throw error; } });
    sampling = true;
    samplingTask = (async () => { while (sampling) { await state(); await sleep(1); } })().catch(error => { samplingError = error; });
    for (const kind of ['voice','live','mute','cancel-dictation','channel']) {
      socket.send(JSON.stringify({event:'willAppear',context:kind,payload:{settings:{kind,channelId:'fixture-channel',name:'Old channel'}}}));
    }
    socket.send(JSON.stringify({event:'keyUp',context:'voice',payload:{}}));
    await waitFor(async ()=>(await state()).voiceState.dictation==='recording');
    socket.send(JSON.stringify({event:'keyUp',context:'cancel-dictation',payload:{}}));
    await waitFor(async ()=>(await state()).voiceState.dictation==='idle');
    socket.send(JSON.stringify({event:'keyUp',context:'live',payload:{}}));
    await waitFor(async ()=>(await state()).voiceState.live===true);
    socket.send(JSON.stringify({event:'keyUp',context:'mute',payload:{}}));
    await waitFor(async ()=>(await state()).voiceState.muted===true);
    socket.send(JSON.stringify({event:'keyUp',context:'channel',payload:{}}));
    await waitFor(async ()=>(await state()).activeName==='Renamed example channel');
    assert.equal(messages.some(m=>m.event==='showAlert'),false);
    socket.send(JSON.stringify({event:'keyUp',context:'toggle',payload:{}}));
    await sleep(300);
    const paused=await state();
    assert.equal(paused.enabled,false);
    await sleep(2400);
    assert.equal((await state()).pollCount,paused.pollCount);
    child.kill('SIGTERM');
    await new Promise(resolve=>child.once('exit',resolve));
    messages.length=0;child=start();
    await waitFor(()=>messages.some(m=>m.event==='registerPlugin'));
    await sleep(300);
    assert.equal((await state()).enabled,false);
    assert.equal((await state()).pollCount,0);
    socket.send(JSON.stringify({event:'willAppear',context:'toggle2',payload:{settings:{kind:'toggle'}}}));
    socket.send(JSON.stringify({event:'keyUp',context:'toggle2',payload:{}}));
    await sleep(700);
    assert.equal((await state()).enabled,true);
    assert.ok((await state()).pollCount>0);
    sampling = false;
    await samplingTask;
    assert.ifError(samplingError);
  } finally {
    sampling = false;
    if (samplingTask) await samplingTask;
    if(child && child.exitCode===null) {child.kill('SIGTERM');await new Promise(resolve=>child.once('exit',resolve));}
    for(const ws of server.clients)ws.terminate();
    await new Promise(resolve=>server.close(resolve));
    await rm(dir,{recursive:true,force:true});
  }
});
