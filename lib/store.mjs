import { readFile, mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

const now = () => new Date().toISOString();

export class FileStore {
  constructor(path) { this.path = path; this.state = { users: [], sessions: [], posts: [], follows: [], reactions: [], comments: [], conversations: [], messages: [], notifications: [] }; this.queue = Promise.resolve(); }
  async init() {
    try { this.state = { ...this.state, ...JSON.parse(await readFile(this.path, 'utf8')) }; }
    catch (error) { if (error.code !== 'ENOENT') throw error; await this.persist(); }
    return this;
  }
  async persist() {
    this.queue = this.queue.then(async () => { await mkdir(dirname(this.path), { recursive: true }); const tmp = `${this.path}.tmp`; await writeFile(tmp, JSON.stringify(this.state, null, 2), { mode: 0o600 }); await rename(tmp, this.path); });
    return this.queue;
  }
  async createUser({ email, username, passwordHash, displayName }) {
    if (this.state.users.some(u => u.email === email || u.username === username)) return null;
    const user = { id: randomUUID(), email, username, passwordHash, displayName, bio: '', avatarUrl: null, createdAt: now() };
    this.state.users.push(user); await this.persist(); return user;
  }
  async findUserByEmail(email) { return this.state.users.find(u => u.email === email) || null; }
  async findUserByUsername(username) { return this.state.users.find(u => u.username === username) || null; }
  async getUser(id) { return this.state.users.find(u => u.id === id) || null; }
  async createSession(userId, tokenHash, expiresAt) { this.state.sessions = this.state.sessions.filter(s => s.expiresAt > now()); this.state.sessions.push({ id: randomUUID(), userId, tokenHash, expiresAt, createdAt: now() }); await this.persist(); }
  async getSession(tokenHash) { const s = this.state.sessions.find(x => x.tokenHash === tokenHash && x.expiresAt > now()); return s ? { session: s, user: await this.getUser(s.userId) } : null; }
  async deleteSession(tokenHash) { this.state.sessions = this.state.sessions.filter(s => s.tokenHash !== tokenHash); await this.persist(); }
  async listPosts(viewerId, limit = 30) {
    return this.state.posts.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,limit).map(p => ({ ...p, author: this.publicUser(this.state.users.find(u=>u.id===p.userId)), reactionCount: this.state.reactions.filter(r=>r.postId===p.id).length, reacted: this.state.reactions.some(r=>r.postId===p.id&&r.userId===viewerId), commentCount: this.state.comments.filter(c=>c.postId===p.id).length }));
  }
  publicUser(u) { return u ? { id:u.id, username:u.username, displayName:u.displayName, bio:u.bio, avatarUrl:u.avatarUrl } : null; }
  async createPost(userId, body, visibility='public') { const p={id:randomUUID(),userId,body,visibility,createdAt:now()}; this.state.posts.push(p); await this.persist(); return p; }
  async toggleReaction(userId, postId) { if (!this.state.posts.some(p=>p.id===postId)) return null; const i=this.state.reactions.findIndex(r=>r.userId===userId&&r.postId===postId); let reacted; if(i>=0){this.state.reactions.splice(i,1);reacted=false}else{this.state.reactions.push({id:randomUUID(),userId,postId,createdAt:now()});reacted=true} await this.persist(); return {reacted,reactionCount:this.state.reactions.filter(r=>r.postId===postId).length}; }
  async addComment(userId, postId, body) { if (!this.state.posts.some(p=>p.id===postId)) return null; const c={id:randomUUID(),userId,postId,body,createdAt:now()}; this.state.comments.push(c); await this.persist(); return { ...c, author:this.publicUser(await this.getUser(userId)) }; }
  async follow(followerId, followingId) { if(followerId===followingId||!this.state.users.some(u=>u.id===followingId)) return false; if(!this.state.follows.some(f=>f.followerId===followerId&&f.followingId===followingId)) this.state.follows.push({id:randomUUID(),followerId,followingId,createdAt:now()}); await this.persist(); return true; }
  async unfollow(followerId, followingId) { this.state.follows=this.state.follows.filter(f=>!(f.followerId===followerId&&f.followingId===followingId)); await this.persist(); return true; }
  async updateProfile(userId, {displayName,bio}) { const u=await this.getUser(userId); if(!u)return null; if(displayName!==undefined)u.displayName=displayName; if(bio!==undefined)u.bio=bio; await this.persist(); return this.publicUser(u); }
  async createConversation(userId, otherUserId) {
    if (userId === otherUserId || !await this.getUser(otherUserId)) return null;
    let conversation = this.state.conversations.find(c => c.participantIds.includes(userId) && c.participantIds.includes(otherUserId) && c.participantIds.length === 2);
    if (!conversation) { conversation = { id: randomUUID(), participantIds: [userId, otherUserId].sort(), createdAt: now(), updatedAt: now() }; this.state.conversations.push(conversation); await this.persist(); }
    return this.publicConversation(conversation, userId);
  }
  publicConversation(c, userId) {
    const otherId = c.participantIds.find(id => id !== userId);
    const lastMessage = this.state.messages.filter(m => m.conversationId === c.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0] || null;
    return { id:c.id, participant:this.publicUser(this.state.users.find(u=>u.id===otherId)), lastMessage:lastMessage ? { body:lastMessage.body, createdAt:lastMessage.createdAt, senderId:lastMessage.senderId } : null, updatedAt:c.updatedAt };
  }
  async listConversations(userId) { return this.state.conversations.filter(c=>c.participantIds.includes(userId)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).map(c=>this.publicConversation(c,userId)); }
  async listMessages(userId, conversationId, limit=100) {
    const c=this.state.conversations.find(x=>x.id===conversationId&&x.participantIds.includes(userId));
    if(!c)return null;
    return this.state.messages.filter(m=>m.conversationId===conversationId).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)).slice(-limit).map(m=>({...m,sender:this.publicUser(this.state.users.find(u=>u.id===m.senderId))}));
  }
  async sendMessage(userId, conversationId, body) {
    const c=this.state.conversations.find(x=>x.id===conversationId&&x.participantIds.includes(userId));
    if(!c)return null;
    const message={id:randomUUID(),conversationId,senderId:userId,body,createdAt:now()};
    this.state.messages.push(message);c.updatedAt=message.createdAt;
    const recipientId=c.participantIds.find(id=>id!==userId);
    this.state.notifications.push({id:randomUUID(),userId:recipientId,type:'message',actorId:userId,conversationId,readAt:null,createdAt:message.createdAt});
    await this.persist();return {...message,sender:this.publicUser(await this.getUser(userId))};
  }
  async listNotifications(userId) { return this.state.notifications.filter(n=>n.userId===userId).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,50).map(n=>({...n,actor:this.publicUser(this.state.users.find(u=>u.id===n.actorId))})); }
  async markNotificationsRead(userId) { const at=now();let count=0;for(const n of this.state.notifications){if(n.userId===userId&&!n.readAt){n.readAt=at;count++;}}await this.persist();return count; }
  async close() {}
}

export class PostgresStore {
  constructor(pool) { this.pool = pool; }
  async init() { await this.pool.query('SELECT 1'); return this; }
  async createUser(x) { const r=await this.pool.query('INSERT INTO users(email,username,password_hash,display_name) VALUES($1,$2,$3,$4) RETURNING id,email,username,password_hash AS \"passwordHash\",display_name AS \"displayName\",bio,avatar_url AS \"avatarUrl\",created_at AS \"createdAt\"',[x.email,x.username,x.passwordHash,x.displayName]); return r.rows[0] || null; }
  async findUserByEmail(email) { const r=await this.pool.query('SELECT id,email,username,password_hash AS \"passwordHash\",display_name AS \"displayName\",bio,avatar_url AS \"avatarUrl\",created_at AS \"createdAt\" FROM users WHERE email=$1',[email]); return r.rows[0] || null; }
  async findUserByUsername(username) { const r=await this.pool.query('SELECT id,email,username,password_hash AS \"passwordHash\",display_name AS \"displayName\",bio,avatar_url AS \"avatarUrl\",created_at AS \"createdAt\" FROM users WHERE username=$1',[username]); return r.rows[0] || null; }
  async getUser(id) { const r=await this.pool.query('SELECT id,email,username,password_hash AS \"passwordHash\",display_name AS \"displayName\",bio,avatar_url AS \"avatarUrl\",created_at AS \"createdAt\" FROM users WHERE id=$1',[id]); return r.rows[0] || null; }
  async createSession(userId,tokenHash,expiresAt) { await this.pool.query('INSERT INTO sessions(user_id,token_hash,expires_at) VALUES($1,$2,$3)',[userId,tokenHash,expiresAt]); }
  async getSession(tokenHash) { const r=await this.pool.query('SELECT s.*,u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()',[tokenHash]); if(!r.rows[0])return null; const x=r.rows[0]; return {session:{id:x.id,tokenHash:x.token_hash,expiresAt:x.expires_at},user:{id:x.user_id,email:x.email,username:x.username,passwordHash:x.password_hash,displayName:x.display_name,bio:x.bio,avatarUrl:x.avatar_url}}; }
  async deleteSession(tokenHash) { await this.pool.query('DELETE FROM sessions WHERE token_hash=$1',[tokenHash]); }
  async listPosts(viewerId,limit=30) { const r=await this.pool.query(`SELECT p.id,p.user_id AS "userId",p.body,p.visibility,p.created_at AS "createdAt",u.username,u.display_name AS "displayName",u.bio,u.avatar_url AS "avatarUrl",count(DISTINCT r.id)::int AS "reactionCount",bool_or(r.user_id=$1) AS reacted,count(DISTINCT c.id)::int AS "commentCount" FROM posts p JOIN users u ON u.id=p.user_id LEFT JOIN reactions r ON r.post_id=p.id LEFT JOIN comments c ON c.post_id=p.id WHERE p.visibility='public' OR p.user_id=$1 GROUP BY p.id,u.id ORDER BY p.created_at DESC LIMIT $2`,[viewerId,limit]); return r.rows.map(x=>({...x,author:{id:x.user_id,username:x.username,displayName:x.displayName,bio:x.bio,avatarUrl:x.avatarUrl},reacted:!!x.reacted})); }
  async createPost(userId,body,visibility='public') { const r=await this.pool.query('INSERT INTO posts(user_id,body,visibility) VALUES($1,$2,$3) RETURNING id,user_id AS "userId",body,visibility,created_at AS "createdAt"',[userId,body,visibility]); return r.rows[0]; }
  async toggleReaction(userId,postId) { const client=await this.pool.connect(); try { await client.query('BEGIN'); const exists=await client.query('SELECT id FROM reactions WHERE user_id=$1 AND post_id=$2',[userId,postId]); let reacted; if(exists.rowCount){await client.query('DELETE FROM reactions WHERE user_id=$1 AND post_id=$2',[userId,postId]);reacted=false}else{const p=await client.query('SELECT id FROM posts WHERE id=$1',[postId]);if(!p.rowCount){await client.query('ROLLBACK');return null}await client.query('INSERT INTO reactions(user_id,post_id) VALUES($1,$2)',[userId,postId]);reacted=true} const n=await client.query('SELECT count(*)::int AS count FROM reactions WHERE post_id=$1',[postId]); await client.query('COMMIT'); return {reacted,reactionCount:n.rows[0].count}; } catch(e){await client.query('ROLLBACK');throw e} finally{client.release()} }
  async addComment(userId,postId,body) { const r=await this.pool.query('INSERT INTO comments(user_id,post_id,body) SELECT $1,$2,$3 WHERE EXISTS(SELECT 1 FROM posts WHERE id=$2) RETURNING id,user_id AS "userId",post_id AS "postId",body,created_at AS "createdAt"',[userId,postId,body]); return r.rows[0] || null; }
  async follow(followerId,followingId) { if(followerId===followingId)return false; const r=await this.pool.query('INSERT INTO follows(follower_id,following_id) SELECT $1,$2 WHERE EXISTS(SELECT 1 FROM users WHERE id=$2) ON CONFLICT DO NOTHING RETURNING id',[followerId,followingId]); return r.rowCount>0; }
  async unfollow(followerId,followingId) { await this.pool.query('DELETE FROM follows WHERE follower_id=$1 AND following_id=$2',[followerId,followingId]); return true; }
  async updateProfile(userId,{displayName,bio}) { const r=await this.pool.query('UPDATE users SET display_name=COALESCE($2,display_name),bio=COALESCE($3,bio),updated_at=now() WHERE id=$1 RETURNING id,username,display_name AS "displayName",bio,avatar_url AS "avatarUrl"',[userId,displayName??null,bio??null]); return r.rows[0] || null; }
  async createConversation(userId,otherUserId) {
    if(userId===otherUserId)return null;
    const r=await this.pool.query(`WITH existing AS (SELECT id FROM conversations WHERE participant_low=LEAST($1::uuid,$2::uuid) AND participant_high=GREATEST($1::uuid,$2::uuid)), inserted AS (INSERT INTO conversations(participant_low,participant_high) SELECT LEAST($1::uuid,$2::uuid),GREATEST($1::uuid,$2::uuid) WHERE EXISTS(SELECT 1 FROM users WHERE id=$2) AND NOT EXISTS(SELECT 1 FROM existing) RETURNING id) SELECT id FROM existing UNION ALL SELECT id FROM inserted LIMIT 1`,[userId,otherUserId]);
    if(!r.rows[0])return null;const c=await this.pool.query(`SELECT c.id,c.updated_at AS "updatedAt",u.id AS "otherId",u.username,u.display_name AS "displayName",u.bio,u.avatar_url AS "avatarUrl",m.body,m.created_at AS "messageAt",m.sender_id AS "senderId" FROM conversations c JOIN users u ON u.id=CASE WHEN c.participant_low=$1 THEN c.participant_high ELSE c.participant_low END LEFT JOIN LATERAL (SELECT body,created_at,sender_id FROM messages WHERE conversation_id=c.id ORDER BY created_at DESC LIMIT 1) m ON true WHERE c.id=$2`,[userId,r.rows[0].id]);return this.mapConversation(c.rows[0]);
  }
  mapConversation(x){return x?{id:x.id,participant:{id:x.otherId,username:x.username,displayName:x.displayName,bio:x.bio,avatarUrl:x.avatarUrl},lastMessage:x.body===null?null:{body:x.body,createdAt:x.messageAt,senderId:x.senderId},updatedAt:x.updatedAt}:null;}
  async listConversations(userId){const r=await this.pool.query(`SELECT c.id,c.updated_at AS "updatedAt",u.id AS "otherId",u.username,u.display_name AS "displayName",u.bio,u.avatar_url AS "avatarUrl",m.body,m.created_at AS "messageAt",m.sender_id AS "senderId" FROM conversations c JOIN users u ON u.id=CASE WHEN c.participant_low=$1 THEN c.participant_high ELSE c.participant_low END LEFT JOIN LATERAL (SELECT body,created_at,sender_id FROM messages WHERE conversation_id=c.id ORDER BY created_at DESC LIMIT 1) m ON true WHERE c.participant_low=$1 OR c.participant_high=$1 ORDER BY c.updated_at DESC`,[userId]);return r.rows.map(x=>this.mapConversation(x));}
  async listMessages(userId,conversationId,limit=100){const access=await this.pool.query('SELECT id FROM conversations WHERE id=$1 AND (participant_low=$2 OR participant_high=$2)',[conversationId,userId]);if(!access.rowCount)return null;const r=await this.pool.query(`SELECT m.id,m.conversation_id AS "conversationId",m.sender_id AS "senderId",m.body,m.created_at AS "createdAt",u.username,u.display_name AS "displayName",u.bio,u.avatar_url AS "avatarUrl" FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.conversation_id=$1 ORDER BY m.created_at DESC LIMIT $2`,[conversationId,limit]);return r.rows.reverse().map(x=>({id:x.id,conversationId:x.conversationId,senderId:x.senderId,body:x.body,createdAt:x.createdAt,sender:{id:x.senderId,username:x.username,displayName:x.displayName,bio:x.bio,avatarUrl:x.avatarUrl}}));}
  async sendMessage(userId,conversationId,body){const client=await this.pool.connect();try{await client.query('BEGIN');const c=await client.query('SELECT participant_low,participant_high FROM conversations WHERE id=$1 AND (participant_low=$2 OR participant_high=$2) FOR UPDATE',[conversationId,userId]);if(!c.rowCount){await client.query('ROLLBACK');return null;}const r=await client.query('INSERT INTO messages(conversation_id,sender_id,body) VALUES($1,$2,$3) RETURNING id,conversation_id AS "conversationId",sender_id AS "senderId",body,created_at AS "createdAt"',[conversationId,userId,body]);await client.query('UPDATE conversations SET updated_at=now() WHERE id=$1',[conversationId]);const recipient=c.rows[0].participant_low===userId?c.rows[0].participant_high:c.rows[0].participant_low;await client.query("INSERT INTO notifications(user_id,type,actor_id,conversation_id) VALUES($1,'message',$2,$3)",[recipient,userId,conversationId]);const u=await client.query('SELECT id,username,display_name AS "displayName",bio,avatar_url AS "avatarUrl" FROM users WHERE id=$1',[userId]);await client.query('COMMIT');return {...r.rows[0],sender:u.rows[0]};}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}}
  async listNotifications(userId){const r=await this.pool.query(`SELECT n.id,n.type,n.actor_id AS "actorId",n.conversation_id AS "conversationId",n.read_at AS "readAt",n.created_at AS "createdAt",u.username,u.display_name AS "displayName",u.bio,u.avatar_url AS "avatarUrl" FROM notifications n LEFT JOIN users u ON u.id=n.actor_id WHERE n.user_id=$1 ORDER BY n.created_at DESC LIMIT 50`,[userId]);return r.rows.map(x=>({...x,actor:x.actorId?{id:x.actorId,username:x.username,displayName:x.displayName,bio:x.bio,avatarUrl:x.avatarUrl}:null}));}
  async markNotificationsRead(userId){const r=await this.pool.query('UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL',[userId]);return r.rowCount;}
  async close() { await this.pool.end(); }
}
