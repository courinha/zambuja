/* Zambuja · modo sem rede. Gerado por i18n/build.js em cada publicação. */
const V="zambuja-0eb752c4",CORE=["/","/ar","/fonts/anton-latin.b9beea08.woff2","/fonts/bricolage-grotesque-latin.11f6ab2d.woff2","/fonts/instrument-sans-latin.adbdfd9a.woff2","/img/abertura-computador.26dcde08.webp","/img/abertura-telemovel.7acd6ba7.webp","/img/zambujeira-chao-a.8197fedc.webp","/img/zambujeira-chao-b.14ad2477.webp","/img/zambujeira-chao-c.ab3fa32c.webp","/img/zambujeira-nucleo-a.b36c7e84.webp","/img/zambujeira-nucleo-b.a827923f.webp","/img/zambujeira-nucleo-c.fc99b7ab.webp","/img/zambujeira-relevo-nucleo.a3f1565e.webp","/img/zambujeira-relevo.750bd1e2.webp","/js/astro_engine.e3d84221.js","/js/astronomy.min.c5e4e5d5.js","/js/cenario.426897b8.js","/js/estrelas.8f3e361d.js","/js/mares.58bf1d91.js","/js/satelites.bb3f7155.js","/js/satellite.min.01f5cb66.js","/js/satellite.min.45e6ad1a.js","/js/scene3d.be6bb008.js","/js/three.min.a13f10ad.js","/js/zambujeira-dados.7647da71.js","/apple-touch-icon.png","/icon-192.png","/manifest.webmanifest","/js/zambujeira-dados.17bf2773.js","/js/app.24dc4406.js"];
const PAGES=["/","/ar","/en","/ar-en","/de","/ar-de","/fr","/ar-fr","/mares","/en/tides","/de/gezeiten","/fr/marees","/pesca","/en/fishing","/de/angeln","/fr/peche","/trilho-dos-pescadores","/en/fishermens-trail","/de/fischerpfad","/fr/sentier-des-pecheurs"];
const pageKey=p=>{p=p.replace(/\.html$/,"").replace(/\/$/,"")||"/";if(p==="/index")p="/";return PAGES.includes(p)?p:null};
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(CORE.map(u=>c.add(new Request(u,{cache:"reload"})).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("zambuja-")&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);if(u.origin!==location.origin||u.pathname.startsWith("/api/")||u.pathname.startsWith("/_vercel/"))return;
  /* ficheiros com impressão digital no nome nunca mudam: primeiro a cópia guardada */
  if(/^\/(js|img|fonts)\//.test(u.pathname)){e.respondWith(caches.match(r,{ignoreVary:!0}).then(m=>m||fetch(r).then(x=>{if(x.ok){const c=x.clone();caches.open(V).then(k=>k.put(r,c))}return x})));return}
  /* páginas: primeiro a rede (para chegar sempre a versão nova), com 3 s de espera; sem rede, a cópia guardada da mesma página */
  const key=pageKey(u.pathname)||(r.mode==="navigate"?"/":null);
  if(key){e.respondWith(new Promise(ok=>{let done=!1;const cached=()=>caches.match(key,{ignoreSearch:!0});
    const t=setTimeout(()=>cached().then(m=>{m&&!done&&(done=!0,ok(m))}),3000);
    fetch(r).then(x=>{clearTimeout(t);if(x.ok&&!x.redirected&&pageKey(u.pathname)){const c=x.clone();caches.open(V).then(k=>k.put(key,c))}done||(done=!0,ok(x))}).catch(()=>{clearTimeout(t);cached().then(m=>{done||(done=!0,ok(m||Response.error()))})})}));return}
  e.respondWith(caches.match(r).then(m=>m||fetch(r)));
});
