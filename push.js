
(() => {
'use strict';
const KEY_PUSH='fx35s50.push.v1', appUrl='https://klasniiyparen.github.io/infiniti-fx35-s50/';
let cfg={},reg=null,busy=false,queued=false,lastSync='',message='';
try{cfg=JSON.parse(localStorage.getItem(KEY_PUSH)||'{}')||{}}catch{}
const supported=()=>('serviceWorker' in navigator)&&('PushManager' in window)&&('Notification' in window);
const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const persist=()=>localStorage.setItem(KEY_PUSH,JSON.stringify(cfg));
const status=(s)=>{message=s;const e=document.getElementById('pushStatus');if(e)e.textContent=s};
function refresh(){
 const e=document.getElementById('pushStatus');if(!e)return;
 e.textContent=message||(!supported()||ios()&&!standalone()?'На iPhone откройте приложение с экрана «Домой».':Notification.permission==='denied'?'Уведомления запрещены в настройках устройства.':!cfg.url?'Сервер push пока не подключён.':cfg.enabled?'Подписка сохранена. Проверяем связь с сервером…':'Сервер подключён. Разрешите уведомления.');
 const on=document.querySelector('[data-action="push-enable"]'),off=document.querySelector('[data-action="push-disable"]'),test=document.querySelector('[data-action="push-test"]');
 if(on)on.disabled=!reg||!cfg.publicKey||!supported()||ios()&&!standalone()||cfg.enabled||busy;
 if(off)off.disabled=!cfg.enabled||busy;
 if(test)test.disabled=!cfg.enabled||busy;
}
function endpoint(v){const u=new URL(v.trim());if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('Нужен HTTPS-адрес сервера');return u.href.replace(/\/+$/,'')}
async function request(path,body,config=cfg){
 const res=await fetch(config.url+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+config.token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error('Сервер: '+res.status);
 return res.json();
}
function configure(){if(cfg.enabled){toast('Сначала отключите текущие push-уведомления');return}
 openModal('Подключение push', '<p class="note" style="margin-top:10px">Введите HTTPS-адрес своего сервера и личный ключ доступа. Ключ хранится только на этом устройстве.</p><form id="pushConfig"><label class="field">Адрес сервера<input name="url" type="url" required placeholder="https://..." value="'+esc(cfg.url||'')+'"></label><label class="field">Ключ доступа<input name="token" type="password" required autocomplete="off" value="'+esc(cfg.token||'')+'"></label><button class="primary" type="submit">Подключить сервер</button></form>');
}
function decode(s){const t=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4));return Uint8Array.from(t,c=>c.charCodeAt(0))}
function jobs(){
 const d=due();if(!d)return [];
 const date=new Date(d.date+'T09:00:00');const early=new Date(date);early.setDate(early.getDate()-state.earlyDays);
 const base=d.last.id.slice(0,100)+':'+d.date+':'+d.target;
 const make=(kind,at,body)=>({id:base+':'+kind,at:at.toISOString(),body});
 const list=[];const now=new Date();
 if(state.earlyDays>0&&now<date)list.push(make('early',early,'Приближается замена масла ДВС. Плановая дата: '+dateFmt(d.date)+'.'));
 list.push(make('date',date,'Плановый срок замены масла ДВС наступил.'));
 if(d.remaining<=state.earlyKm&&d.remaining>0&&now<date)list.push(make('mileage',new Date(0),'До замены масла осталось '+fmt(d.remaining)+' км (по сохранённому пробегу).'));
 if(d.remaining<=0)list.push(make('over',new Date(0),'Плановый пробег замены масла достигнут или превышен.'));
 return list;
}
async function sync(force=false){
 if(!cfg.enabled||!reg||!navigator.onLine)return;
 if(busy){queued=true;return}
 const list=jobs(),hash=JSON.stringify(list);if(!force&&hash===lastSync)return;
 busy=true;refresh();
 try{
 const sub=await reg.pushManager.getSubscription();
 if(!sub){cfg.enabled=false;persist();status('Подписка отсутствует. Включите уведомления повторно.');return}
 await request('/sync',{subscription:sub.toJSON(),jobs:list});
 lastSync=hash;status('Push включены · расписание синхронизировано');
 }catch(e){status('Не удалось синхронизировать расписание. Повторите при подключении к интернету.')}
 finally{busy=false;refresh();if(queued){queued=false;setTimeout(()=>sync(),50)}}
}
async function enable(){
 if(busy||!reg||!cfg.publicKey||!supported())return;
 busy=true;refresh();
 try{
 const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decode(cfg.publicKey)});
 cfg.enabled=true;persist();lastSync='';status('Подписка создана. Синхронизация…');
 }catch(e){status('Не удалось включить push: '+(Notification.permission==='denied'?'разрешение запрещено':e.message));}
 finally{busy=false;refresh();if(cfg.enabled)await sync(true)}
}
async function disable(){
 if(busy)return;busy=true;refresh();
 try{
 const sub=await reg?.pushManager.getSubscription();
 if(sub){await request('/remove',{endpoint:sub.endpoint});await sub.unsubscribe()}
 cfg.enabled=false;persist();lastSync='';status('Push отключены');toast('Уведомления отключены');
 }catch(e){status('Не удалось отключить на сервере. Повторите при наличии интернета.')}
 finally{busy=false;refresh()}
}
async function test(){
 if(busy||!cfg.enabled)return;busy=true;refresh();
 try{const sub=await reg.pushManager.getSubscription();if(!sub)throw Error('Нет подписки');await request('/test',{subscription:sub.toJSON()});status('Тест отправлен сервером. Проверьте уведомления iPhone.')}
 catch(e){status('Тест не отправлен: '+e.message)}
 finally{busy=false;refresh()}
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;switch(b.dataset.action){case 'push-config':configure();break;case 'push-enable':enable();break;case 'push-disable':disable();break;case 'push-test':test();break}});
document.addEventListener('submit',async e=>{if(e.target.id!=='pushConfig')return;e.preventDefault();if(busy)return;const form=e.target,v=Object.fromEntries(new FormData(form));busy=true;try{const c={url:endpoint(v.url),token:v.token,enabled:false};const r=await request('/key',undefined,c);if(typeof r.publicKey!=='string'||decode(r.publicKey).length!==65)throw Error('Неверный ключ сервера');cfg={...c,publicKey:r.publicKey};persist();lastSync='';document.getElementById('modal').close();status('Сервер подключён. Нажмите «Включить push».');}catch(e){toast('Ошибка подключения: '+e.message)}finally{busy=false;refresh()}});
window.fxPush={refresh,onData:()=>{refresh();sync()}};
window.addEventListener('online',()=>sync(true));
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();sync(true)}});
if(supported())navigator.serviceWorker.ready.then(r=>{reg=r;refresh();sync(true)}).catch(()=>{});
refresh();
})();
