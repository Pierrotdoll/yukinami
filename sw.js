// 通信できない場所でもアプリを開けるように、画面と地図のファイルを端末に残す。
// 画面のファイルは V、地図のファイルは M に入れる。relief、fine、lines、towns、coast の中身を変えたときは M を上げる
// (index.html の MAPC も同じ名前にする)。上げると、まとめて保存した地図も消える
const V='yukinami-2',M='yukinami-map-2';
const CORE=['./','leaflet.js','leaflet.css','summit.js','manifest.webmanifest','icon-192.png','japan.json','cities.json','spots.json','borders.json','maps.json'];
const MAP=/\/(relief|fine|lines|towns|coast)\//,FONT=/^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!=V&&x!=M&&x.startsWith('yukinami-')).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const save=async(key,r,n=V)=>{try{await(await caches.open(n)).put(key,r)}catch{}};
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url),own=u.origin==location.origin;
  if(q.method!='GET'||!own&&!FONT.test(q.url))return;
  // 地図の画像と文字の形は変わらないので、端末にあればそれを使う
  if(!own||MAP.test(u.pathname)){
    e.respondWith(caches.match(q,{ignoreVary:true}).then(c=>c||fetch(q).then(r=>{if(r.ok||r.type=='opaque')e.waitUntil(save(q,r.clone(),own?M:V));return r})));return}
  // 画面そのものは新しいものを優先し、4秒で届かなければ端末のものを出す
  const key=q.mode=='navigate'?new URL('./',self.registration.scope).href:u.origin+u.pathname;
  e.respondWith((async()=>{
    const net=fetch(q.mode=='navigate'?key:q,{cache:'no-cache'}).then(r=>{if(r.ok)e.waitUntil(save(key,r.clone()));return r});net.catch(()=>{});
    const old=await caches.match(key);if(!old)return net;
    return Promise.race([net.catch(()=>old),new Promise(ok=>setTimeout(()=>ok(old),4000))])})())});
