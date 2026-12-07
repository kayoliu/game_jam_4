// GODOT_BIN and CHROMIUM_BIN point to installed executables. Run from the repo root.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';

const { GODOT_BIN, CHROMIUM_BIN } = process.env;
if (!GODOT_BIN || !CHROMIUM_BIN) throw Error('Set GODOT_BIN and CHROMIUM_BIN');
const probe = createServer().listen(0, '127.0.0.1');
await once(probe, 'listening');
const port = probe.address().port;
await new Promise(done => probe.close(done));
const url = 'http://127.0.0.1:' + port;
const profile = await mkdtemp(join(tmpdir(), 'too-much-interop-'));
const children = [];
function launch(binary, args, options = {}) {
  const child = spawn(binary, args, { windowsHide: true, ...options });
  children.push(child);
  return child;
}
async function until(read, label) {
  const end = Date.now() + 45000;
  while (Date.now() < end) {
    if (await read()) return;
    await delay(100);
  }
  throw Error('Timed out: ' + label);
}

try {
  const server = launch(process.execPath, ['server/server.mjs'], {env: {...process.env, PORT: String(port)}});
  server.stderr.pipe(process.stderr);
  let serverLog = '';
  server.stdout.setEncoding('utf8').on('data',chunk => { serverLog += chunk; });
  await until(() => fetch(url+'/3d.html').then(r => r.ok).catch(() => false), 'server');
  const browser = launch(CHROMIUM_BIN, ['--headless=new','--disable-extensions','--no-first-run','--no-default-browser-check','--remote-debugging-pipe','--user-data-dir='+profile,'about:blank'], {stdio:['ignore','ignore','ignore','pipe','pipe']});
  let id = 0, buffer = '';
  const pending = new Map();
  browser.stdio[4].setEncoding('utf8').on('data', chunk => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\0')) !== -1) {
      const msg = JSON.parse(buffer.slice(0,end));
      buffer = buffer.slice(end+1);
      const handler = pending.get(msg.id);
      if (!handler) continue;
      pending.delete(msg.id);
      if (msg.error) handler.reject(Error(msg.error.message));
      else handler.resolve(msg.result);
    }
  });
  function cdp(method,params={},sessionId) {
    const key = ++id;
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => {pending.delete(key); reject(Error('CDP timeout '+method));},15000);
      pending.set(key,{resolve: v=>{clearTimeout(timer); resolve(v);}, reject: e=>{clearTimeout(timer); reject(e);}});
      browser.stdio[3].write(JSON.stringify({id:key,method,params,sessionId})+'\0');
    });
  }
  const {targetId} = await cdp('Target.createTarget',{url:'about:blank'});
  const {sessionId} = await cdp('Target.attachToTarget',{targetId,flatten:true});
  async function evaluate(expression) {
    const r = await cdp('Runtime.evaluate',{expression,returnByValue:true},sessionId);
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  const godotHosts = process.argv.includes('--godot-host');
  function startGodot() {
    const engine = launch(GODOT_BIN,['--headless','--path','Game jam 4','--script',resolve('tests/godot/room_peer.gd')], {env:{...process.env,OFFICE_WS:'ws://127.0.0.1:'+port+'/ws'}});
    engine.stdout.pipe(process.stdout);
    engine.stderr.pipe(process.stderr);
    return once(engine,'exit');
  }
  let finished;
  if (godotHosts) {
    finished = startGodot();
    await until(()=>serverLog.includes('Godot QA 加入'),'Godot host');
  }
  await cdp('Page.navigate',{url:url+'/3d.html?room=interop&name=Web%20QA'},sessionId);
  await until(()=>evaluate('!!window.__view?.net?.me'), 'web lobby');
  if (godotHosts) await evaluate("document.querySelector('[data-act=lobbyReady]').click()");
  else {
    finished = startGodot();
    await until(()=>evaluate('window.__view.net.others.some(p=>p.lobby)'), 'Godot guest ready');
    await evaluate("document.querySelector('[data-act=enter]').click()");
  }
  await until(()=>evaluate('__view.net.entered'), 'office entry');
  await evaluate('__view.onSpace()');
  await until(()=>evaluate('__game.mode === "daySlot" && __view.slotDone'), 'daily slot');
  await evaluate('__view.onSpace()');
  await until(()=>evaluate('__game.mode === "play" && __game.tasks.some(t => t.fromName === "Godot QA" && t.type === "email" && t.locked)'), 'Godot to web');
  await evaluate(`(() => {
    const g = window.__game;
    const seat = g.coworkers.find(c => c.remote?.name === "Godot QA");
    g.buff.pass = 0;
    g.boss.state = "inside";
    g.passTask(seat,g.addTask("filing",{urgency:1}));
  })()`);
  await until(()=>evaluate('__game.tasks.some(t=>t.type==="filing" && t.fromName==="Godot QA")'), 'timed bounce back to web');
  await until(()=>evaluate('__game.passCool<=0'), 'pass cooldown');
  await evaluate(`(() => {
    const g = window.__game;
    const seat = g.coworkers.find(c => c.remote?.name === "Godot QA");
    g.buff.pass = 1;
    g.passTask(seat,g.addTask("client",{urgency:1}));
  })()`);
  const [code] = await finished;
  if (code !== 0) throw Error('Godot exited '+code);
  await until(()=>evaluate('__view.net.others.length === 0'),'seat released');
  await cdp('Browser.close');
  console.log('PASS: shared shift, desk pass, timed bounce, ticket delivery, seat released.');
} finally {
  for (const child of children.reverse()) {
    if (child.exitCode !== null || child.signalCode !== null) continue;
    const stopped = once(child,'exit');
    child.kill();
    await Promise.race([stopped,delay(1500)]);
  }
  await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
