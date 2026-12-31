import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import net from 'node:net';

async function freePort(){return await new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});}
async function startServer(port,dataFile){const child=spawn(process.execPath,['server.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:String(port),TELEPORA_DATA_FILE:dataFile},stdio:'ignore'});const base=`http://127.0.0.1:${port}`;for(let i=0;i<80;i++){try{const r=await fetch(`${base}/api/health`);if(r.ok)return {child,base};}catch{}await new Promise(r=>setTimeout(r,100));}child.kill();throw new Error('Server did not start');}
async function stop(child){child.kill('SIGTERM');await new Promise(resolve=>child.once('exit',resolve));}

test('Core API registers, authenticates, persists and supports social actions', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'telepora-test-'));const dataFile=join(dir,'store.json');const port=await freePort();let running=await startServer(port,dataFile);t.after(async()=>{if(running?.child)await stop(running.child);await rm(dir,{recursive:true,force:true});});
  const {base}=running;
  let response=await fetch(`${base}/api/auth/register`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'builder@example.test',username:'builder_01',displayName:'Builder One',password:'correct-horse-battery'})});
  assert.equal(response.status,201);const cookie=response.headers.get('set-cookie').split(';')[0];const account=(await response.json()).user;assert.equal(account.username,'builder_01');assert.equal('passwordHash' in account,false);
  response=await fetch(`${base}/api/auth/me`,{headers:{cookie}});assert.equal((await response.json()).user.id,account.id);
  response=await fetch(`${base}/api/posts`,{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify({body:'TELEPORA Core is alive.'})});assert.equal(response.status,201);
  response=await fetch(`${base}/api/posts`,{headers:{cookie}});const posts=(await response.json()).posts;assert.equal(posts.length,1);const postId=posts[0].id;
  response=await fetch(`${base}/api/posts/${postId}/reaction`,{method:'POST',headers:{'content-type':'application/json',cookie},body:'{}'});assert.equal((await response.json()).reacted,true);
  response=await fetch(`${base}/api/posts/${postId}/comments`,{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify({body:'First comment.'})});assert.equal(response.status,201);
  await stop(running.child);running=await startServer(port,dataFile);
  response=await fetch(`${running.base}/api/posts`,{headers:{cookie}});const persisted=(await response.json()).posts;assert.equal(persisted.length,1);assert.equal(persisted[0].body,'TELEPORA Core is alive.');
  response=await fetch(`${running.base}/api/auth/logout`,{method:'POST',headers:{'content-type':'application/json',cookie},body:'{}'});assert.equal(response.status,200);
  response=await fetch(`${running.base}/api/auth/me`,{headers:{cookie}});assert.equal((await response.json()).user,null);
});

test('Core rejects weak passwords and cross-origin mutations', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'telepora-test-'));const port=await freePort();const running=await startServer(port,join(dir,'store.json'));t.after(async()=>{await stop(running.child);await rm(dir,{recursive:true,force:true});});
  let response=await fetch(`${running.base}/api/auth/register`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'weak@example.test',username:'weak_user',password:'short',displayName:'Weak'})});assert.equal(response.status,400);
  response=await fetch(`${running.base}/api/auth/register`,{method:'POST',headers:{'content-type':'application/json',origin:'https://attacker.example'},body:JSON.stringify({email:'cross@example.test',username:'cross_user',password:'long-enough-password',displayName:'Cross'})});assert.equal(response.status,403);
});

test('Connect API creates private conversations, sends messages and notifies recipients', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'telepora-connect-'));const port=await freePort();const running=await startServer(port,join(dir,'store.json'));t.after(async()=>{await stop(running.child);await rm(dir,{recursive:true,force:true});});const base=running.base;
  const register=async(email,username)=>{const r=await fetch(`${base}/api/auth/register`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,username,displayName:username,password:'correct-horse-battery'})});assert.equal(r.status,201);return {cookie:r.headers.get('set-cookie').split(';')[0],user:(await r.json()).user};};
  const alice=await register('alice@example.test','alice_01');const bob=await register('bob@example.test','bob_01');
  let r=await fetch(`${base}/api/conversations`,{method:'POST',headers:{'content-type':'application/json',cookie:alice.cookie},body:JSON.stringify({username:'bob_01'})});assert.equal(r.status,201);const conversation=(await r.json()).conversation;assert.equal(conversation.participant.username,'bob_01');
  r=await fetch(`${base}/api/conversations/${conversation.id}/messages`,{method:'POST',headers:{'content-type':'application/json',cookie:alice.cookie},body:JSON.stringify({body:'Hello from TELEPORA Connect.'})});assert.equal(r.status,201);
  r=await fetch(`${base}/api/conversations/${conversation.id}/messages`,{headers:{cookie:bob.cookie}});assert.equal(r.status,200);assert.equal((await r.json()).messages[0].body,'Hello from TELEPORA Connect.');
  r=await fetch(`${base}/api/notifications`,{headers:{cookie:bob.cookie}});const notifications=(await r.json()).notifications;assert.equal(notifications.length,1);assert.equal(notifications[0].type,'message');
  r=await fetch(`${base}/api/notifications/read`,{method:'POST',headers:{'content-type':'application/json',cookie:bob.cookie},body:'{}'});assert.equal((await r.json()).updated,1);
  r=await fetch(`${base}/api/conversations/${conversation.id}/messages`,{headers:{cookie:'telepora_session=invalid'}});assert.equal(r.status,401);
});

test('Profile editor updates display name and bio for the authenticated account', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'telepora-profile-'));const port=await freePort();const running=await startServer(port,join(dir,'store.json'));t.after(async()=>{await stop(running.child);await rm(dir,{recursive:true,force:true});});
  const response=await fetch(`${running.base}/api/auth/register`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'profile@example.test',username:'profile_user',displayName:'Profile User',password:'correct-horse-battery'})});
  assert.equal(response.status,201);const cookie=response.headers.get('set-cookie').split(';')[0];
  const updated=await fetch(`${running.base}/api/profile`,{method:'PATCH',headers:{'content-type':'application/json',cookie},body:JSON.stringify({displayName:'Profile Builder',bio:'Building a connected digital universe.'})});
  assert.equal(updated.status,200);const user=(await updated.json()).user;assert.equal(user.displayName,'Profile Builder');assert.equal(user.bio,'Building a connected digital universe.');assert.equal('passwordHash' in user,false);
  const invalid=await fetch(`${running.base}/api/profile`,{method:'PATCH',headers:{'content-type':'application/json',cookie},body:JSON.stringify({bio:'x'.repeat(281)})});
  assert.equal(invalid.status,400);
});
