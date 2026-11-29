
import express from 'express';
import webpush from 'web-push';
import {mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {timingSafeEqual,createHash} from 'node:crypto';
import {join} from 'node:path';
const {PUSH_TOKEN,VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY,VAPID_SUBJECT,DATA_DIR='/data',PORT=3000}=process.env;
if(!PUSH_TOKEN||PUSH_TOKEN.length<24||!VAPID_PUBLIC_KEY||!VAPID_PRIVATE_KEY||!VAPID_SUBJECT)throw Error('Configure PUSH_TOKEN and VAPID environment variables');
webpush.setVapidDetails(VAPID_SUBJECT,VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY);
mkdirSync(DATA_DIR,{recursive:true});const file=join(DATA_DIR,'push.json');
let db={};try{db=JSON.parse(readFileSync(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
function save(){writeFileSync(file+'.tmp',JSON.stringify(db),{mode:0o600});renameSync(file+'.tmp',file)}
const key=s=>createHash('sha256').update(s).digest('hex');
const validSub=s=>{try{const u=new URL(s.endpoint);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&s.endpoint.length<2048&&(/(^|\.)push\.apple\.com$/.test(u.hostname)||u.hostname==='fcm.googleapis.com'||u.hostname==='updates.push.services.mozilla.com')&&typeof s.keys?.p256dh==='string'&&typeof s.keys?.auth==='string'&&/^[A-Za-z0-9_-]{80,100}$/.test(s.keys.p256dh)&&/^[A-Za-z0-9_-]{20,30}$/.test(s.keys.auth)}catch{return false}};
const app=express();app.disable('x-powered-by');app.use(express.json({limit:'24kb'}));
const origin='https://klasniiyparen.github.io';
app.use((req,res,next)=>{if(req.headers.origin===origin){res.set('Access-Control-Allow-Origin',origin);res.set('Vary','Origin');res.set('Access-Control-Allow-Headers','Authorization, Content-Type');res.set('Access-Control-Allow-Methods','GET,POST,OPTIONS')}if(req.method==='OPTIONS')return res.sendStatus(req.headers.origin===origin?204:403);next()});
app.get('/health',(_,res)=>res.json({ok:true}));
app.use((req,res,next)=>{const a=Buffer.from(req.get('Authorization')||''),b=Buffer.from('Bearer '+PUSH_TOKEN);if(a.length!==b.length||!timingSafeEqual(a,b))return res.sendStatus(401);res.set('Cache-Control','no-store');next()});
let lock=Promise.resolve();function serial(f){const p=lock.then(f);lock=p.catch(()=>{});return p}
const route=f=>(req,res)=>serial(()=>f(req,res)).catch(()=>{if(!res.headersSent)res.status(500).json({error:'operation failed'})});
app.get('/key',(_,res)=>res.json({publicKey:VAPID_PUBLIC_KEY}));
app.post('/sync',route(async(req,res)=>{
 const {subscription:s,jobs}=req.body||{};if(!validSub(s)||!Array.isArray(jobs)||jobs.length>4||jobs.some(j=>typeof j.id!=='string'||j.id.length>220||typeof j.body!=='string'||j.body.length>300||typeof j.at!=='string'||!Number.isFinite(Date.parse(j.at))))return res.sendStatus(400);
 const k=key(s.endpoint);if(!db[k]&&Object.keys(db).length>=20)return res.sendStatus(409);
 const old=db[k]||{sent:{}};db[k]={subscription:s,jobs,sent:old.sent||{},testAt:old.testAt||0};const ids=new Set(jobs.map(j=>j.id));db[k].sent=Object.fromEntries(Object.entries(db[k].sent).filter(([id,at])=>ids.has(id)||Date.now()-at<90*86400000));save();res.json({ok:true});await dispatch();
}));
app.post('/remove',route(async(req,res)=>{if(typeof req.body?.endpoint!=='string')return res.sendStatus(400);delete db[key(req.body.endpoint)];save();res.json({ok:true})}));
async function send(s,body){await webpush.sendNotification(s,JSON.stringify({title:'Infiniti FX35 S50 Edition',body}),{TTL:3600,timeout:15000})}
app.post('/test',route(async(req,res)=>{const s=req.body?.subscription;if(!validSub(s))return res.sendStatus(400);const k=key(s.endpoint),r=db[k];if(!r)return res.sendStatus(409);if(Date.now()-(r.testAt||0)<30000)return res.sendStatus(429);r.testAt=Date.now();save();try{await send(s,'Тестовое уведомление. Напоминания FX35 работают.');res.json({ok:true})}catch(e){if([404,410].includes(e.statusCode)){delete db[k];save()}res.status(502).json({error:'push delivery failed'})}}));
async function dispatch(){for(const [k,r] of Object.entries(db)){const now=Date.now();for(const j of r.jobs||[]){if(r.sent[j.id]||Date.parse(j.at)>now)continue;try{await send(r.subscription,j.body);r.sent[j.id]=now;save()}catch(e){if([404,410].includes(e.statusCode)){delete db[k];save();break}}}}}
setInterval(()=>serial(dispatch).catch(()=>{}),60000).unref();app.listen(Number(PORT),'0.0.0.0',()=>serial(dispatch).catch(()=>{}));
