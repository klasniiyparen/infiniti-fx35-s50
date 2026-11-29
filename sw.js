const CACHE='fx35-s50-push-full-service-20261129';const ASSETS=['./','./index.html','./manifest.webmanifest','./brand.jpg','./brand.svg','./push.js'];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('fx35-s50-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put('./index.html',copy))}return r}).catch(()=>caches.match('./index.html')));return}e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
self.addEventListener('push',event=>{
 let data={};try{data=event.data?.json()||{}}catch{}
 const title=typeof data.title==='string'?data.title:'Infiniti FX35 S50 Edition';
 const body=typeof data.body==='string'?data.body:'Напоминание об обслуживании автомобиля.';
 event.waitUntil(self.registration.showNotification(title,{body,icon:new URL('./brand.jpg',self.registration.scope).href,data:{url:self.registration.scope}}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{const url=self.registration.scope;const clientsList=await self.clients.matchAll({type:'window',includeUncontrolled:true});const found=clientsList.find(c=>c.url.startsWith(url));if(found)return found.focus();return self.clients.openWindow(url)})());
});
