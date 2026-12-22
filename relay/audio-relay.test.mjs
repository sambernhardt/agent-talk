import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {EventEmitter} from 'node:events';
import { LIVE_MODEL } from './session-context.mjs';
import { failureDetails } from './diagnostics.mjs';
import { voicePaceInstruction } from './voice-pace.mjs';
const server=await readFile(new URL('./server.mjs',import.meta.url),'utf8');
// Exercise the real browser-message handler, with network/queue boundaries stubbed.
const begin=server.indexOf("  ws.on('message', async raw => {")+"  ws.on('message', async raw => {".length;
const end=server.indexOf("\n  });\n  ws.on('close'",begin);
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const handler=new AsyncFunction('raw','c','send','WebSocket','ws','process','ready','rpc','recentTurns','ReplyWatcher','LIVE_MODEL','failureDetails','voicePaceInstruction',server.slice(begin,end));

async function startVoice(pace) {
 const sent=[];
 const errors=[];
 const c={fail(message){errors.push(message)},trace(){}};
 const env={AI_GATEWAY_API_KEY:'test-key'};
 if(pace!==undefined)env.AGENT_TALK_VOICE_PACE=pace;
 await handler(JSON.stringify({type:'start',threadId:'chat'}),c,(target,event)=>sent.push({target,event}),
  EventEmitter,{close(){}},{env},Promise.resolve(),
  async()=>({thread:{id:'chat'}}),async()=>[],class {},LIVE_MODEL,failureDetails,voicePaceInstruction);
 c.live?.emit('open');
 const startup=sent.filter(({target})=>target===c.live).map(({event})=>event);
 return {startup,errors};
}

test('voice startup requests GPT-Live 1.2 with client delegation',async()=>{
 const {startup,errors}=await startVoice();
 assert.deepEqual(errors,[]);
 assert.equal(startup.length,1);
 assert.equal(startup[0].type,'session.start');
 assert.equal(startup[0].session.model,'openai/gpt-live-1.2');
 assert.deepEqual(startup[0].session.delegation,{type:'client'});
 assert.deepEqual(startup[0].session.audio.format,{type:'audio/pcm',rate:24000});
});

for(const [pace,pattern] of [['slow',/speak slowly/i],['fast',/speak quickly/i]]) {
 test(`${pace} pace changes the voice instructions, not reply timing`,async()=>{
  const {startup,errors}=await startVoice(pace);
  assert.deepEqual(errors,[]);
  assert.match(startup[0].session.instructions,pattern);
  assert.match(startup[0].session.instructions,/CLIENT DELEGATION now/);
  assert.equal(startup[0].session.speech_eagerness,undefined);
 });
}

test('normal pace keeps the default instructions',async()=>{
 const {startup,errors}=await startVoice('normal');
 assert.deepEqual(errors,[]);
 assert.deepEqual(startup,(await startVoice()).startup);
});

test('invalid pace is rejected before Gateway startup',async()=>{
 const {startup,errors}=await startVoice('1.5x');
 assert.deepEqual(startup,[]);
 assert.deepEqual(errors,['AGENT_TALK_VOICE_PACE must be slow, normal, or fast.']);
});
test('speech followed by quiet microphone frames all reaches Gateway so it can detect a turn ending',async()=>{
 const forwarded=[];
 const c={closing:false,live:{readyState:1},fail(message){throw Error(message)}};
 const ws={close(){}};
 for(const speechAt of [123,null,null,null])await handler(JSON.stringify({type:'audio',speechAt,audio:'AAAA'}),c,(_,e)=>forwarded.push(e),{OPEN:1},ws);
 assert.equal(forwarded.length,4,'Quiet frames must reach Gateway, not be discarded before end-of-turn detection');
 assert.ok(forwarded.every(e=>e.type==='session.input_audio.append'));
});
