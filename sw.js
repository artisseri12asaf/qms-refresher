/* Qraft service worker (4.17.0): cache-first so the app opens instantly and offline; a new version waits until the user taps "Reload now" (message SKIP_WAITING); byte-range requests (audio, video) are answered from the cache. Release step: bump CACHE by one. */
const CACHE="qms-handbook-v170";
const ASSETS=["./","./index.html","./manifest.json","./icon-192.png","./icon-512.png","./icon-180.png","./qraft-icon-192.png","./qraft-icon-512.png","./qraft-icon-180.png"];
const MAXRANGE=30e6;
self.addEventListener("install",e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(u=>new Request(u,{cache:"reload"}))))); });
self.addEventListener("message",e=>{ if(e.data&&e.data.type==="SKIP_WAITING") self.skipWaiting(); });
self.addEventListener("activate",e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
async function rangeResp(q){
  const url=q.url.split("#")[0], c=await caches.open(CACHE); let m=await c.match(url);
  if(!m){ try{ const r=await fetch(url); if(!(r.ok&&r.status===200)) return fetch(q); if(+r.headers.get("content-length")>MAXRANGE) return fetch(q); await c.put(url,r.clone()); m=r; }catch(e){ return fetch(q); } }
  const buf=await m.arrayBuffer(), n=buf.byteLength, ct=m.headers.get("Content-Type")||"application/octet-stream", mt=/^bytes=(\d*)-(\d*)$/.exec(q.headers.get("range")||"");
  if(!mt||(mt[1]===""&&mt[2]==="")) return new Response(buf,{status:200,headers:{"Content-Type":ct,"Accept-Ranges":"bytes"}});
  let a, b; if(mt[1]===""){ a=Math.max(0,n-(+mt[2])); b=n-1; } else { a=+mt[1]; b=mt[2]===""?n-1:Math.min(+mt[2],n-1); }
  if(a>b||a>=n) return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+n}});
  return new Response(buf.slice(a,b+1),{status:206,headers:{"Content-Type":ct,"Content-Range":"bytes "+a+"-"+b+"/"+n,"Content-Length":String(b-a+1),"Accept-Ranges":"bytes"}});
}
self.addEventListener("fetch",e=>{
  const q=e.request; if(q.method!=="GET") return; const u=new URL(q.url); if(u.origin!==location.origin) return;
  if(q.headers.has("range")){ e.respondWith(rangeResp(q)); return; }
  if(q.mode==="navigate"||q.destination==="document"){ e.respondWith(caches.match("./index.html").then(m=>m||fetch(q))); return; }
  e.respondWith(caches.match(q).then(m=>m||fetch(q).then(r=>{ if(r.ok&&r.status===200){ const cp=r.clone(); caches.open(CACHE).then(c=>c.put(q,cp)).catch(()=>{}); } return r; }).catch(()=>caches.match("./index.html"))));
});
