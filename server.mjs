import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { FileStore, PostgresStore } from './lib/store.mjs';

const scrypt = promisify(scryptCb);
const root = fileURLToPath(new URL('.', import.meta.url));
// Load a local .env file without overriding variables injected by the runtime.
try {
  const envText = await readFile(join(root, '.env'), 'utf8');
  for (const line of envText.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (match && process.env[match[1]] === undefined) {
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      process.env[match[1]] = value;
    }
  }
} catch (error) { if (error.code !== 'ENOENT') throw error; }

const port = Number(process.env.PORT || 4173);
const dataFile = process.env.TELEPORA_DATA_FILE || join(root, 'data', 'telepora.local.json');
const sessionDays = 14;
const cookieName = 'telepora_session';
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.png':'image/png', '.md':'text/markdown; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml' };
const rate = new Map();

async function createStore() {
  if (process.env.DATABASE_URL) {
    const { Pool } = await import('pg');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: process.env.PGSSL_STRICT !== 'false' } });
    return new PostgresStore(pool).init();
  }
  return new FileStore(dataFile).init();
}
const store = await createStore();
const hash = value => createHash('sha256').update(value).digest('hex');
const safeUser = u => u && ({ id:u.id, username:u.username, displayName:u.displayName, bio:u.bio || '', avatarUrl:u.avatarUrl || null, createdAt:u.createdAt });
function cookies(req) { return Object.fromEntries((req.headers.cookie || '').split(';').map(x=>x.trim()).filter(Boolean).map(x=>{const i=x.indexOf('=');return [x.slice(0,i),decodeURIComponent(x.slice(i+1))]})); }
function setCookie(res, token, maxAge) { const secure=process.env.NODE_ENV==='production'?' Secure;':''; res.setHeader('Set-Cookie', `${cookieName}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge};${secure}`); }
function send(res,status,data,headers={}) { res.writeHead(status, { 'content-type':'application/json; charset=utf-8', 'cache-control':'no-store', 'x-content-type-options':'nosniff', 'referrer-policy':'same-origin', ...headers }); res.end(JSON.stringify(data)); }
function fail(res,status,error) { send(res,status,{error}); }
async function body(req) { let raw=''; for await (const chunk of req) { raw+=chunk; if(raw.length>32768) throw Object.assign(new Error('Request body too large'),{status:413}); } try{return raw?JSON.parse(raw):{}}catch{throw Object.assign(new Error('Invalid JSON body'),{status:400})} }
function validOrigin(req) { if(!req.headers.origin)return true; try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; } }
function limited(req,res) { const key=`${req.socket.remoteAddress}:${req.url}`; const now=Date.now(); const x=rate.get(key); if(x&&x.until>now&&x.count>=12){fail(res,429,'Too many attempts. Please wait and try again.');return true} if(!x||x.until<now)rate.set(key,{count:1,until:now+60000});else x.count++; return false; }
async function currentUser(req) { const token=cookies(req)[cookieName]; if(!token)return null; const result=await store.getSession(hash(token)); return result?.user || null; }
async function requireUser(req,res) { const user=await currentUser(req); if(!user){fail(res,401,'Sign in to continue.');return null} return user; }
async function passwordHash(password) { const salt=randomBytes(16).toString('hex'); const derived=await scrypt(password,salt,64); return `scrypt$${salt}$${Buffer.from(derived).toString('hex')}`; }
async function verifyPassword(password,encoded) { const [kind,salt,digest]=String(encoded||'').split('$'); if(kind!=='scrypt'||!salt||!digest)return false; const actual=Buffer.from(await scrypt(password,salt,64)); const expected=Buffer.from(digest,'hex'); return actual.length===expected.length&&timingSafeEqual(actual,expected); }
async function issueSession(res,userId) { const token=randomBytes(32).toString('base64url'); await store.createSession(userId,hash(token),new Date(Date.now()+sessionDays*86400000).toISOString()); setCookie(res,token,sessionDays*86400); }

async function api(req,res,url) {
  const path=url.pathname;
  if(req.method==='GET'&&path==='/api/health')return send(res,200,{status:'ok',service:'telepora-core',storage:process.env.DATABASE_URL?'postgresql':'local-file',version:'0.3.0'});
  if(['POST','PUT','PATCH','DELETE'].includes(req.method)&&!validOrigin(req))return fail(res,403,'Cross-origin request rejected.');
  if(req.method==='POST'&&['/api/auth/register','/api/auth/login'].includes(path)&&limited(req,res))return;
  if(req.method==='POST'&&path==='/api/auth/register'){
    const input=await body(req); const email=String(input.email||'').trim().toLowerCase(); const username=String(input.username||'').trim().toLowerCase(); const displayName=String(input.displayName||username).trim(); const password=String(input.password||'');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return fail(res,400,'Enter a valid email address.');
    if(!/^[a-z0-9_]{3,24}$/.test(username))return fail(res,400,'Username must be 3–24 characters using letters, numbers or underscores.');
    if(password.length<10||password.length>128)return fail(res,400,'Password must be 10–128 characters.');
    if(displayName.length<1||displayName.length>60)return fail(res,400,'Display name must be 1–60 characters.');
    if(await store.findUserByEmail(email)||await store.findUserByUsername(username))return fail(res,409,'Email or username is already registered.');
    let user; try{user=await store.createUser({email,username,passwordHash:await passwordHash(password),displayName})}catch(e){if(e.code==='23505')return fail(res,409,'Email or username is already registered.');throw e}
    if(!user)return fail(res,409,'Email or username is already registered.'); await issueSession(res,user.id); return send(res,201,{user:safeUser(user)});
  }
  if(req.method==='POST'&&path==='/api/auth/login'){
    const input=await body(req); const email=String(input.email||'').trim().toLowerCase(); const user=await store.findUserByEmail(email);
    if(!user||!(await verifyPassword(String(input.password||''),user.passwordHash)))return fail(res,401,'Email or password is incorrect.');
    await issueSession(res,user.id); return send(res,200,{user:safeUser(user)});
  }
  if(req.method==='POST'&&path==='/api/auth/logout') { const token=cookies(req)[cookieName]; if(token)await store.deleteSession(hash(token)); setCookie(res,'',0); return send(res,200,{ok:true}); }
  if(req.method==='GET'&&path==='/api/auth/me') { const user=await currentUser(req); return send(res,200,{user:safeUser(user)}); }
  if(req.method==='GET'&&path==='/api/posts') { const user=await currentUser(req); return send(res,200,{posts:await store.listPosts(user?.id||null,30)}); }
  if(req.method==='POST'&&path==='/api/posts') { const user=await requireUser(req,res); if(!user)return; const input=await body(req); const text=String(input.body||'').trim(); const visibility=input.visibility||'public'; if(!text||text.length>5000)return fail(res,400,'Post must contain 1–5,000 characters.'); if(!['public','followers','private'].includes(visibility))return fail(res,400,'Invalid visibility setting.'); const post=await store.createPost(user.id,text,visibility); return send(res,201,{post}); }
  const reaction=path.match(/^\/api\/posts\/([0-9a-f-]+)\/reaction$/i); if(req.method==='POST'&&reaction){const user=await requireUser(req,res);if(!user)return;const result=await store.toggleReaction(user.id,reaction[1]);return result?send(res,200,result):fail(res,404,'Post not found.');}
  const comment=path.match(/^\/api\/posts\/([0-9a-f-]+)\/comments$/i); if(req.method==='POST'&&comment){const user=await requireUser(req,res);if(!user)return;const input=await body(req);const text=String(input.body||'').trim();if(!text||text.length>2000)return fail(res,400,'Comment must contain 1–2,000 characters.');const result=await store.addComment(user.id,comment[1],text);return result?send(res,201,{comment:result}):fail(res,404,'Post not found.');}
  const follow=path.match(/^\/api\/users\/([0-9a-f-]+)\/follow$/i); if(req.method==='POST'&&follow){const user=await requireUser(req,res);if(!user)return;const ok=await store.follow(user.id,follow[1]);return ok?send(res,200,{following:true}):fail(res,400,'Unable to follow this account.');} if(req.method==='DELETE'&&follow){const user=await requireUser(req,res);if(!user)return;await store.unfollow(user.id,follow[1]);return send(res,200,{following:false});}
  if(req.method==='POST'&&path==='/api/conversations'){
    const user=await requireUser(req,res);if(!user)return;const input=await body(req);const username=String(input.username||'').trim().toLowerCase();if(!/^[a-z0-9_]{3,24}$/.test(username))return fail(res,400,'Enter a valid username.');const other=await store.findUserByUsername(username);if(!other)return fail(res,404,'Account not found.');const conversation=await store.createConversation(user.id,other.id);return conversation?send(res,201,{conversation}):fail(res,400,'Unable to create conversation.');
  }
  if(req.method==='GET'&&path==='/api/conversations'){const user=await requireUser(req,res);if(!user)return;return send(res,200,{conversations:await store.listConversations(user.id)});}
  const messages=path.match(/^\/api\/conversations\/([0-9a-f-]+)\/messages$/i);
  if(req.method==='GET'&&messages){const user=await requireUser(req,res);if(!user)return;const result=await store.listMessages(user.id,messages[1]);return result?send(res,200,{messages:result}):fail(res,404,'Conversation not found.');}
  if(req.method==='POST'&&messages){const user=await requireUser(req,res);if(!user)return;const input=await body(req);const text=String(input.body||'').trim();if(!text||text.length>4000)return fail(res,400,'Message must contain 1–4,000 characters.');const result=await store.sendMessage(user.id,messages[1],text);return result?send(res,201,{message:result}):fail(res,404,'Conversation not found.');}
  if(req.method==='GET'&&path==='/api/notifications'){const user=await requireUser(req,res);if(!user)return;return send(res,200,{notifications:await store.listNotifications(user.id)});}
  if(req.method==='POST'&&path==='/api/notifications/read'){const user=await requireUser(req,res);if(!user)return;return send(res,200,{updated:await store.markNotificationsRead(user.id)});}
  if(req.method==='PATCH'&&path==='/api/profile'){const user=await requireUser(req,res);if(!user)return;const input=await body(req);const displayName=input.displayName===undefined?undefined:String(input.displayName).trim();const bio=input.bio===undefined?undefined:String(input.bio).trim();if(displayName!==undefined&&(displayName.length<1||displayName.length>60))return fail(res,400,'Display name must be 1–60 characters.');if(bio!==undefined&&bio.length>280)return fail(res,400,'Bio must be 280 characters or fewer.');return send(res,200,{user:await store.updateProfile(user.id,{displayName,bio})});}
  return fail(res,404,'API route not found.');
}

const server=http.createServer(async(req,res)=>{
  try { const url=new URL(req.url,`http://${req.headers.host||'localhost'}`); if(url.pathname.startsWith('/api/'))return await api(req,res,url);
    const pathname=decodeURIComponent(url.pathname); const relative=pathname==='/'?'index.html':pathname.replace(/^\/+/, ''); const file=normalize(join(root,relative)); if(!file.startsWith(root))return res.writeHead(403).end('Forbidden');
    const data=await readFile(file);res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'same-origin','content-security-policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});res.end(data);
  } catch(error) { console.error(error); if(!res.headersSent)send(res,error.status||500,{error:error.status?error.message:'Internal server error.'});else res.end(); }
});
server.listen(port,()=>console.log(`TELEPORA Core v0.3: http://localhost:${port} (${process.env.DATABASE_URL?'PostgreSQL':'local durable file store'})`));
const shutdown=async()=>{server.close();await store.close();process.exit(0)};process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
