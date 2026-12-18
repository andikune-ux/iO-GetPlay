/* iO GetPlay — katalog Android dari GitHub */
(() => {
  "use strict";
  const OWNER="andikune-ux", API="https://api.github.com";
  const $=id=>document.getElementById(id);
  const state={apps:[],filtered:[],installedPackages:{},category:"Semua",query:"",visible:12,loading:false,previousView:"home",catalogCandidates:[],catalogOffset:0,repoPage:1,hasMoreRepos:false,downloads:[],favorites:new Set((()=>{try{return JSON.parse(localStorage.getItem("iogetplay.favorites.v1")||"[]").map(String)}catch(_){return []}})()),sort:"updated"};
  const SEARCH_KEY="iogetplay.search-history.v1";
  const RATING_KEY="iogetplay.personal-ratings.v1";
  function getRating(id){try{return JSON.parse(localStorage.getItem(RATING_KEY)||"{}")[String(id)]||{stars:0,review:""};}catch(_){return {stars:0,review:""};}}
  function saveRating(id,stars,review){try{const all=JSON.parse(localStorage.getItem(RATING_KEY)||"{}");all[String(id)]={stars:Number(stars),review:String(review||"").slice(0,700)};localStorage.setItem(RATING_KEY,JSON.stringify(all));return true;}catch(_){return false;}}
  function saveFavorites(){try{localStorage.setItem("iogetplay.favorites.v1",JSON.stringify([...state.favorites]));}catch(_){}}
  function toggleFavorite(id){const key=String(id);if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);saveFavorites();render();toast(state.favorites.has(key)?"Ditambahkan ke favorit":"Dihapus dari favorit");}
  function saveSearch(value){const q=String(value||"").trim();if(q.length<2)return;try{const list=JSON.parse(localStorage.getItem(SEARCH_KEY)||"[]").filter(x=>x.toLowerCase()!==q.toLowerCase());list.unshift(q);localStorage.setItem(SEARCH_KEY,JSON.stringify(list.slice(0,12)));renderSearchHistory();}catch(_){}}
  function renderSearchHistory(){const el=$("searchHistory");if(!el)return;try{el.innerHTML=JSON.parse(localStorage.getItem(SEARCH_KEY)||"[]").map(x=>'<option value="'+safe(x)+'"></option>').join("");}catch(_){}}
  const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fallbackIcon=name=>"data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="23" fill="#176b49"/><text x="50" y="61" text-anchor="middle" font-family="Arial" font-size="34" font-weight="bold" fill="white">'+String(name||"iO").slice(0,2)+'</text></svg>');
  function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600);}
  const API_CACHE_PREFIX="iogetplay.github-api.v2:";
  async function api(path,force=false){
    const key=API_CACHE_PREFIX+path;let cached=null;
    try{cached=JSON.parse(localStorage.getItem(key)||"null");}catch(_){}
    if(!force&&cached&&cached.data&&Date.now()-cached.savedAt<6*60*60*1000)return cached.data;
    const response=await fetch(API+path,{cache:force?"no-store":"default",headers:{Accept:"application/vnd.github+json"}});
    if(!response.ok){
      if(cached&&cached.data&&(response.status===403||response.status===429)){toast("Kuota GitHub sedang terbatas. Menggunakan data tersimpan.");return cached.data;}
      if(response.status===403||response.status===429)throw new Error("Batas API GitHub tercapai. Katalog akan mencoba data cadangan; coba lagi setelah kuota pulih.");
      if(response.status===404)throw new Error("Data GitHub tidak ditemukan.");
      throw new Error("GitHub API "+response.status);
    }
    const data=await response.json();
    try{const serialized=JSON.stringify(data);if(serialized.length<350000)localStorage.setItem(key,JSON.stringify({savedAt:Date.now(),data}));}catch(_){}
    return data;
  }
  function categoryFor(repo){const t=[repo.name,repo.description,...(repo.topics||[])].join(" ").toLowerCase();if(/media|video|music|camera|gallery|stream|player/.test(t))return"Media";if(/tool|utility|download|device|system|network|cloud/.test(t))return"Tools";if(/office|note|task|productivity|manager|editor/.test(t))return"Produktivitas";return"Lainnya";}
  const KNOWN=new Set(["nsio","io-tools-dev14","vaira-ai","iocam","iocloud","robot-asisten-io","keyboard-io","iocontroll-tv","io-invitation-studio","memecioapp","masjid.io","rental-io","kiosk---io","h-p-i-o","masjid-by-hercules"]);
  function looksLikeApp(repo,releases){const assets=(releases||[]).flatMap(r=>r.assets||[]);const hasApk=assets.some(a=>/\.apk$/i.test(a.name));const topics=(repo.topics||[]).join(" ").toLowerCase();const text=[repo.name,repo.description].join(" ").toLowerCase();return hasApk||/android|apk/.test(topics)||KNOWN.has(repo.name.toLowerCase())||/(android|app|mobile)/.test(text);}
  async function findPackageName(repo){const branch=repo.default_branch||"main";for(const file of ["app/build.gradle.kts","app/build.gradle"]){try{const url="https://raw.githubusercontent.com/"+encodeURIComponent(repo.owner.login)+"/"+encodeURIComponent(repo.name)+"/"+encodeURIComponent(branch)+"/"+file;const response=await fetch(url);if(!response.ok)continue;const source=await response.text();const match=source.match(/applicationId\s*(?:=\s*)?["']([^"']+)["']/);if(match)return match[1];}catch(_){}}return "";}
  function normalizeAppName(value){
    let name=String(value||"").trim().replace(/\.(apk|aab)$/i,"").replace(/\s+v?\.?\d+(?:\.\d+){1,}(?:[-+][\w.-]+)?$/i,"").replace(/[-_]+/g," ").replace(/\s+/g," ").trim();
    if(!name||/^(app|application|android app|release|debug|unsigned|build|apk|download|latest|universal)$/i.test(name))return "";
    if(/^(app|application)[ -](release|debug)$/i.test(name))return "";
    return name;
  }
  async function findAppName(repo,release,apkAsset){
    const branch=repo.default_branch||"main";
    const base="https://raw.githubusercontent.com/"+encodeURIComponent(repo.owner.login)+"/"+encodeURIComponent(repo.name)+"/"+encodeURIComponent(branch)+"/";
    for(const file of ["app/src/main/res/values/strings.xml","app/src/main/res/values/app_name.xml","res/values/strings.xml"]){
      try{const r=await fetch(base+file);if(!r.ok)continue;const xml=await r.text();const m=xml.match(/<string[^>]*name="app_name"[^>]*>([\s\S]*?)<\/string>/i);if(m){const n=m[1].replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,"").trim();if(n&&!n.startsWith("@string/"))return n;}}catch(_){}}
    const releaseName=normalizeAppName(release?.name);
    if(releaseName)return releaseName;
    const assetName=normalizeAppName(apkAsset?.name);
    if(assetName)return assetName;
    return "Nama aplikasi belum diketahui";
  }
  async function fetchScreenshots(repo){const branch=repo.default_branch||"main";try{const url="https://raw.githubusercontent.com/"+encodeURIComponent(repo.owner.login)+"/"+encodeURIComponent(repo.name)+"/"+encodeURIComponent(branch)+"/README.md";const response=await fetch(url);if(!response.ok)return [];const readme=await response.text();return [...readme.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map(m=>m[1].trim()).filter(src=>/^https:\/\//i.test(src)||!/^data:/i.test(src)).slice(0,4).map(src=>/^https:\/\//i.test(src)?src:"https://raw.githubusercontent.com/"+repo.owner.login+"/"+repo.name+"/"+branch+"/"+src.replace(/^\.\//,""));}catch(_){return [];}}
  function compareVersions(remote,installed){const normalize=v=>{const m=String(v||"").trim().replace(/^v/i,"").match(/^(\d+(?:\.\d+)*)(?:[-+.]?(.*))?$/);if(!m)return null;return{parts:m[1].split(".").map(n=>Number(n)||0),suffix:(m[2]||"").toLowerCase()};};const a=normalize(remote),b=normalize(installed);if(!a||!b)return 0;for(let i=0;i<Math.max(a.parts.length,b.parts.length);i++){const d=(a.parts[i]||0)-(b.parts[i]||0);if(d)return d>0?1:-1;}if(a.suffix===b.suffix)return 0;if(!a.suffix)return 1;if(!b.suffix)return -1;return a.suffix.localeCompare(b.suffix)>0?1:-1;}
  function installedLabel(a){if(!a.packageName)return "Versi terpasang tidak terdeteksi";if(!a.installedVersion)return "Belum terpasang";return compareVersions(a.version,a.installedVersion)>0?"Pembaruan tersedia":"Sudah terpasang · "+a.installedVersion;}
  async function findOriginalIcon(repo,releaseIcon){
    if(releaseIcon)return releaseIcon;
    const branch=repo.default_branch||"main";
    const base="https://raw.githubusercontent.com/"+encodeURIComponent(repo.owner.login)+"/"+encodeURIComponent(repo.name)+"/"+encodeURIComponent(branch)+"/";
    const preferred=["app/src/main/res/mipmap-xxxhdpi/ic_launcher.webp","app/src/main/res/mipmap-xxxhdpi/ic_launcher.png","app/src/main/res/mipmap-xxhdpi/ic_launcher.webp","app/src/main/res/mipmap-xxhdpi/ic_launcher.png","app/src/main/res/mipmap-xhdpi/ic_launcher.webp","app/src/main/res/mipmap-xhdpi/ic_launcher.png","app/src/main/res/drawable-nodpi/ic_launcher.png","app/src/main/res/drawable/ic_launcher.png","assets/icon.webp","assets/icon.png","assets/logo.png","icon.png"];
    for(const path of preferred){
      try{const candidate=base+path.split("/").map(encodeURIComponent).join("/");const response=await fetch(candidate,{method:"HEAD"});if(response.ok)return candidate;}catch(_){}
    }
    try{const shots=await fetchScreenshots(repo);const iconShot=shots.find(src=>/(^|[/_-])(app[-_ ]?)?icon|logo/i.test(src.split(/[?#]/)[0].split("/").pop()||""));if(iconShot)return iconShot;}catch(_){}
    return fallbackIcon(repo.name);
  }
  function refreshInstalledPackages(){
    if(!window.AndroidBridge?.getInstalledApps)return;
    try{const rows=JSON.parse(AndroidBridge.getInstalledApps()||"[]");const map={};for(const row of rows){if(row&&row.packageName)map[String(row.packageName)]={versionName:String(row.versionName||""),versionCode:String(row.versionCode||"")};}state.installedPackages=map;for(const app of state.apps){const installed=app.packageName?map[app.packageName]:null;app.installedVersion=installed?(installed.versionName||installed.versionCode):"";app.installedVersionCode=installed?.versionCode||"";}if(state.apps.length){render();renderUpdates();}}
    catch(_){/* Keep the last known installed state if package inventory is temporarily unavailable. */}
  }
  async function inspect(repo,force=false){
    let releases=[];const owner=repo.owner?.login||OWNER;
    try{releases=await api("/repos/"+encodeURIComponent(owner)+"/"+encodeURIComponent(repo.name)+"/releases?per_page=20",force);}catch(_){}
    if(!looksLikeApp(repo,releases))return null;
    const release=releases.find(r=>!r.draft&&!r.prerelease)||releases.find(r=>!r.draft)||null,assets=release?.assets||[];
    const apkNameAsset=assets.find(a=>/\.apk$/i.test(a.name))||null;
    const [packageName,appName]=await Promise.all([findPackageName(repo),findAppName(repo,release,apkNameAsset)]);
    const installed=packageName?state.installedPackages[packageName]:null;
    const installedVersion=installed?(installed.versionName||installed.versionCode):"";
    const screenshots=await fetchScreenshots(repo);
    const supportedAbis=window.AndroidBridge?.getSupportedAbis?AndroidBridge.getSupportedAbis().split(","):[];
    const apkCandidates=assets.filter(a=>/\.apk$/i.test(a.name));
    const apk=apkCandidates.sort((a,b)=>{const score=n=>{const v=n.toLowerCase();if(/universal|all/.test(v))return 100;for(let i=0;i<supportedAbis.length;i++){const abi=supportedAbis[i].toLowerCase();if(v.includes(abi))return 90-i*10;if(abi==="arm64-v8a"&&/arm64|aarch64/.test(v))return 85-i*10;if(abi==="armeabi-v7a"&&/armeabi|armv7/.test(v))return 75-i*10;}return /arm64|aarch64/.test(v)?40:/armeabi|armv7/.test(v)?30:10;};return score(b.name)-score(a.name);})[0]||null;
    const icon=assets.find(a=>/^(?:icon|logo)(?:[-_.][^/]*)?\.(png|webp|jpg|jpeg)$/i.test(a.name))||null;
    const appIcon=await findOriginalIcon(repo,icon?.browser_download_url||"");
    return{id:repo.id,name:appName,repoName:repo.name,owner,packageName,installedVersion,screenshots,description:repo.description||"Aplikasi Android dari repositori publik GitHub.",url:repo.html_url,updated:repo.updated_at,stars:repo.stargazers_count||0,category:categoryFor(repo),topics:repo.topics||[],release,releases:releases.filter(r=>!r.draft),version:release?.tag_name||"Belum dirilis",versionCode:release?.tag_name||"",published:release?.published_at||repo.updated_at,apk,assets,icon:appIcon};
  }
  async function loadCatalog(force=false){
    if(state.loading)return;
    let staleCache=null;
    if(!force){try{const cached=JSON.parse(localStorage.getItem("iogetplay.catalog.owner-public.v2")||"null");staleCache=cached;if(cached&&Array.isArray(cached.apps)&&Date.now()-cached.savedAt<900000){state.apps=cached.apps;render();renderUpdates();return;}}catch(_){}}
    state.loading=true;
    $("appGrid").innerHTML='<div class="loading-state"><span class="loader"></span><p>Memuat aplikasi publik milik andikune-ux…</p></div>';
    $("appCount").textContent="Memuat katalog aplikasi Anda…";
    try{
      const publicRepos=await api("/users/"+encodeURIComponent(OWNER)+"/repos?type=owner&visibility=public&sort=updated&per_page=100&page=1",force);
      const hints=/android|apk|app|mobile|cloud|camera|gallery|tool|download|player|media|stream|vaira|nsio|io-|iocam|iocloud|memecio|masjid|robot|keyboard|controll|kiosk|invitation|rental|authenticator/i;
      const candidates=publicRepos.filter(r=>!r.fork&&!r.archived&&!r.private&&r.owner?.login?.toLowerCase()===OWNER.toLowerCase()&&(hints.test([r.name,r.description,...(r.topics||[])].join(" "))||((r.language==="Kotlin"||r.language==="Java")&&(r.topics||[]).includes("android"))));
      state.catalogCandidates=candidates;state.catalogOffset=0;state.repoPage=1;state.hasMoreRepos=publicRepos.length===100;
      const inspected=[];
      const firstBatch=candidates.slice(0,16);state.catalogOffset=firstBatch.length;
      for(let i=0;i<firstBatch.length;i+=4)inspected.push(...await Promise.all(firstBatch.slice(i,i+4).map(repo=>inspect(repo,force))));
      state.apps=inspected.filter(Boolean).sort((a,b)=>new Date(b.updated)-new Date(a.updated));
      try{localStorage.setItem("iogetplay.catalog.owner-public.v2",JSON.stringify({savedAt:Date.now(),apps:state.apps}));}catch(_){}
      render();renderUpdates();
      if(!state.apps.length)$("appGrid").innerHTML='<div class="empty-state">Belum ada aplikasi Android yang cocok ditemukan di GitHub.</div>';
    }catch(e){
      if(staleCache&&Array.isArray(staleCache.apps)&&staleCache.apps.length){state.apps=staleCache.apps;render();renderUpdates();toast("GitHub sedang bermasalah. Menampilkan katalog tersimpan.");}
      else{$("appGrid").innerHTML='<div class="empty-state">Katalog GitHub tidak dapat dimuat.<br>'+safe(e.message)+'<br><br><button class="load-more" onclick="location.reload()">Coba lagi</button></div>';$("appCount").textContent="Tidak tersedia";}
    }finally{state.loading=false;}
  }
  function render(){const q=state.query.trim().toLowerCase();state.filtered=state.apps.filter(a=>(state.category==="Semua"|| (state.category==="Favorit"?state.favorites.has(String(a.id)):state.category==="Terpasang"?!!a.installedVersion:a.category===state.category))&&(!q||[a.name,a.repoName,a.description,a.category,...a.topics].join(" ").toLowerCase().includes(q)));state.filtered.sort((a,b)=>state.sort==="name"?a.name.localeCompare(b.name):state.sort==="stars"?b.stars-a.stars:state.sort==="size"?(a.apk?.size||Infinity)-(b.apk?.size||Infinity):new Date(b.updated)-new Date(a.updated));$("appCount").textContent=state.filtered.length+" aplikasi";$("listHeading").textContent=state.query?"Hasil pencarian":state.category==="Semua"?"Aplikasi untuk Anda":state.category;const featured=state.filtered[0]||state.apps[0];$("featured").className="featured-card";$("featured").innerHTML=featured?'<img class="featured-icon" title="'+safe(featured.repoName||"")+'" src="'+safe(featured.icon)+'" onerror="this.src=\''+fallbackIcon(featured.name)+'\'" alt=""><div class="featured-info"><p class="eyebrow">PILIHAN KATALOG</p><h3>'+safe(featured.name)+'</h3><p>'+safe(featured.description)+'</p><button class="featured-open" data-open="'+featured.id+'">Lihat aplikasi</button></div>':'<div class="featured-info"><h3>Selamat datang di iO GetPlay</h3><p>Katalog aplikasi Android dari GitHub.</p></div>';const shown=state.filtered.slice(0,state.visible);$("appGrid").innerHTML=shown.length?shown.map(a=>'<button class="app-card" title="'+safe(a.repoName||"")+'" data-open="'+a.id+'"><img class="app-icon" src="'+safe(a.icon)+'" onerror="this.src=\''+fallbackIcon(a.name)+'\'" alt=""><span class="app-meta"><span class="app-name">'+safe(a.name)+'</span><span class="app-description">'+safe(a.description)+'</span><span class="app-sub">'+safe(a.version)+'</span><span class="install-state">'+safe(installedLabel(a))+'</span></span></button>').join(""):'<div class="empty-state">Tidak ada aplikasi yang cocok.</div>';$("loadMore").hidden=state.filtered.length<=state.visible&&state.catalogOffset>=state.catalogCandidates.length&&!state.hasMoreRepos;}
  const UPDATE_NOTICE_KEY="iogetplay.update-notices.v1";
  function checkForAppUpdates(items){if(!window.AndroidBridge?.notifyAppUpdate)return;let sent={};try{sent=JSON.parse(localStorage.getItem(UPDATE_NOTICE_KEY)||"{}");}catch(_){}let changed=false;for(const app of items){if(!app.packageName||!app.installedVersion||!app.apk||compareVersions(app.version,app.installedVersion)<=0)continue;const key=String(app.packageName)+"@"+String(app.version);if(sent[key])continue;try{AndroidBridge.notifyAppUpdate(app.name,app.version,app.packageName,app.url);sent[key]=Date.now();changed=true;}catch(_){} }if(changed){try{localStorage.setItem(UPDATE_NOTICE_KEY,JSON.stringify(sent));}catch(_){}}}
  function renderUpdates(){const items=state.apps.filter(a=>a.release).sort((a,b)=>new Date(b.published)-new Date(a.published));checkForAppUpdates(items);$("updatesGrid").innerHTML=items.length?items.map(a=>'<button class="update-card" title="'+safe(a.repoName||"")+'" data-open="'+a.id+'"><img src="'+safe(a.icon)+'" alt="" onerror="this.src=\''+fallbackIcon(a.name)+'\'"><span class="update-info"><strong>'+safe(a.name)+'</strong><span>'+safe(a.version)+' · '+new Date(a.published).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"})+'</span><small>'+(a.apk?"APK tersedia · "+(a.apk.size/1048576).toFixed(1)+" MB":"Lihat catatan rilis") +'</small></span><span class="update-arrow">›</span></button>').join(""):'<div class="empty-state">Belum ada rilis aplikasi yang terdeteksi.</div>';}
  function animatePage(el){if(!el)return;el.classList.remove('page-enter');void el.offsetWidth;el.classList.add('page-enter');}
  function showHome(){ $("homeView").hidden=false;animatePage($("homeView"));$("updatesView").hidden=true;$("detailView").hidden=true;setNav("homeNav");window.scrollTo(0,0);}
  function showUpdates(){ $("homeView").hidden=true;$("detailView").hidden=true;$("updatesView").hidden=false;animatePage($("updatesView"));setNav("updatesNav");renderUpdates();window.scrollTo(0,0);}
  function setNav(id){document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("selected",x.id===id));}
  const DOWNLOAD_KEY="iogetplay.downloads.v1";
  function loadDownloads(){try{state.downloads=JSON.parse(localStorage.getItem(DOWNLOAD_KEY)||"[]").filter(x=>x&&x.id&&x.url);}catch(_){state.downloads=[];}renderDownloads();}
  function saveDownloads(){try{localStorage.setItem(DOWNLOAD_KEY,JSON.stringify(state.downloads.slice(-40)));}catch(_){}}
  function downloadAsset(url,name,expectedDigest=""){
    if(!window.AndroidBridge?.downloadApk){window.open(url,"_blank");return;}
    try{const id=Number(AndroidBridge.downloadApk(url,name,expectedDigest));if(id<=0){toast("Unduhan tidak dapat dimulai. Coba lagi.");return;}state.downloads=state.downloads.filter(x=>Number(x.id)!==id);state.downloads.push({id,url,name,expectedDigest,addedAt:Date.now(),status:1,progress:0});saveDownloads();renderDownloads();toast("Unduhan dimulai dan tetap berjalan di latar belakang.");}
    catch(_){toast("Gagal memulai unduhan. Periksa koneksi lalu coba lagi.");}
  }
  function formatBytes(value){const n=Number(value)||0;if(n<1024)return n+" B";if(n<1048576)return (n/1024).toFixed(1)+" KB";return (n/1048576).toFixed(1)+" MB";}
  function renderDownloads(){
    const panel=$("downloadPanel"),list=$("downloadList");if(!panel||!list)return;
    panel.hidden=!state.downloads.length;
    list.innerHTML=state.downloads.slice().reverse().map(d=>{
      const status=Number(d.status),done=status===8,failed=status===16,paused=status===4,percent=Math.max(0,Math.min(100,Number(d.progress)||0));
      const label=done?"Selesai":failed?"Gagal · kode "+(d.reason||"—"):paused?"Dijeda · coba lagi":status===2?"Mengunduh":status===1?"Menunggu":"Memeriksa status";
      const checksum=d.checksumValid===true?" · SHA-256 cocok":d.checksumValid===false?" · SHA-256 TIDAK cocok":d.checksumExpected?" · Memeriksa SHA-256":"";
      const action=failed?'<button data-retry="'+d.id+'">Coba lagi</button>':paused?'<button data-retry="'+d.id+'">Lanjutkan</button>':done&&d.checksumValid===false?'<span class="checksum-failed">Checksum tidak cocok</span>':done&&d.checksumExpected&&!d.checksumValid?'<span>Memverifikasi…</span>':done?'<button data-install="'+d.id+'">Pasang</button>':'<button data-cancel="'+d.id+'">Batalkan</button>';
      return '<article class="download-item"><div class="download-item-head"><strong>'+safe(d.name)+'</strong><span>'+label+'</span></div><div class="download-progress"><span class="'+(d.total>0?"":"indeterminate")+'" style="width:'+(d.total>0?percent:28)+'%"></span></div><div class="download-item-foot"><small>'+formatBytes(d.downloaded||0)+' / '+(d.total>0?formatBytes(d.total):"—")+' · '+percent+'%'+checksum+'</small><div>'+action+'<button class="download-dismiss" data-dismiss="'+d.id+'" aria-label="Hapus">×</button></div></div></article>';
    }).join("");
  }
  function pollDownloads(){
    if(!window.AndroidBridge?.getDownloadStatus||!state.downloads.length)return;
    state.downloads.forEach(d=>{try{Object.assign(d,JSON.parse(AndroidBridge.getDownloadStatus(Number(d.id))||"{}"));}catch(_){}});
    saveDownloads();renderDownloads();
  }
  $("downloadList")?.addEventListener("click",e=>{
    const retry=e.target.closest("[data-retry]");if(retry){const d=state.downloads.find(x=>String(x.id)===retry.dataset.retry);if(d){AndroidBridge?.removeDownload?.(Number(d.id));state.downloads=state.downloads.filter(x=>Number(x.id)!==Number(d.id));saveDownloads();renderDownloads();downloadAsset(d.url,d.name,d.expectedDigest||"");}return;}
    const install=e.target.closest("[data-install]");if(install){const item=state.downloads.find(x=>Number(x.id)===Number(install.dataset.install));if(item?.checksumValid===false){toast("APK ditolak: checksum SHA-256 tidak cocok.");return;}if(item?.checksumExpected&&!item?.checksumValid){toast("Tunggu verifikasi SHA-256 selesai.");return;}AndroidBridge?.installDownloadedApk?.(Number(install.dataset.install));return;}
    const cancel=e.target.closest("[data-cancel]");if(cancel){const id=Number(cancel.dataset.cancel);AndroidBridge?.removeDownload?.(id);state.downloads=state.downloads.filter(x=>Number(x.id)!==id);saveDownloads();renderDownloads();return;}
    const dismiss=e.target.closest("[data-dismiss]");if(dismiss){const id=Number(dismiss.dataset.dismiss);state.downloads=state.downloads.filter(x=>Number(x.id)!==id);saveDownloads();renderDownloads();}
  });
  function renderDetailExtras(a){
    const rating=getRating(a.id);
    const similar=state.apps.filter(x=>String(x.id)!==String(a.id)&&x.category===a.category).slice(0,4);
    return `<section class="detail-section personal-rating"><h3>Penilaian Anda</h3><p>Nilai dan catat pengalaman Anda. Ini hanya tersimpan di perangkat ini, bukan ulasan publik.</p><div class="rating-stars">${[1,2,3,4,5].map(n=>`<button type="button" data-rating="${n}" class="rating-star ${n<=rating.stars?'active':''}" aria-label="${n} dari 5 bintang">★</button>`).join('')}</div><textarea id="personalReview" maxlength="700" placeholder="Catatan pribadi tentang aplikasi ini…">${safe(rating.review)}</textarea><button class="secondary-action" data-save-review="${a.id}">Simpan penilaian</button></section>${similar.length?`<section class="detail-section"><h3>Aplikasi serupa</h3><div class="similar-apps">${similar.map(x=>`<button class="similar-card" data-open="${x.id}"><img src="${safe(x.icon)}" alt=""><span>${safe(x.name)}</span></button>`).join('')}</div></section>`:''}<section class="detail-section"><h3>Dukungan aplikasi</h3><p>Pengembang: ${safe(a.owner||OWNER)}</p><p><a href="${safe(a.url+'/issues')}" target="_blank" rel="noopener">Laporkan masalah / kirim masukan ↗</a></p></section>`;
  }
  function openDetail(id){const a=state.apps.find(x=>String(x.id)===String(id));if(!a)return;const isFavorite=state.favorites.has(String(a.id));state.previousView=$("updatesView").hidden?"home":"updates";$("homeView").hidden=true;$("updatesView").hidden=true;$("detailView").hidden=false;animatePage($("detailView"));window.scrollTo(0,0);const date=a.published?new Date(a.published).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}):"—";const releaseNotes=a.release?.body?'<section class="detail-section"><h3>Catatan rilis · '+safe(a.version)+'</h3><p>'+safe(a.release.body)+'</p></section>':"";const releaseHistory=(a.releases||[]).map(r=>'<div class="release-row"><span><strong>'+safe(r.tag_name||"Rilis") +'</strong><br><small>'+(r.published_at?new Date(r.published_at).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}):"Tanggal tidak tersedia")+'</small></span><a href="'+safe(r.html_url)+'" target="_blank" rel="noopener">Detail ↗</a></div>').join("");$("detailContent").innerHTML='<div class="detail-actions"><button class="secondary-action" data-favorite="'+a.id+'">'+(isFavorite?"♥ Hapus favorit":"♡ Tambah favorit")+'</button><button class="secondary-action" data-share="'+a.id+'">Bagikan ↗</button></div><div class="detail-hero"><img class="detail-icon" src="'+safe(a.icon)+'" onerror="this.src=\''+fallbackIcon(a.name)+'\'" alt=""><div><h1 class="detail-title" >'+safe(a.name)+'</h1><p class="detail-owner">'+safe(a.owner||OWNER)+'</p><div class="detail-stats">'+safe(a.version)+' · '+a.stars+' ★</div></div></div>'+(a.installedVersion&&a.packageName?(compareVersions(a.version,a.installedVersion)>0&&a.apk?'<button class="install-button" data-download-url="'+safe(a.apk.browser_download_url)+'" data-download-name="'+safe(a.apk.name)+'" data-download-digest="'+safe(a.apk.digest||'')+'">Perbarui aplikasi ↓</button>':'<button class="install-button" data-launch-package="'+safe(a.packageName)+'">Buka aplikasi ↗</button>'):a.apk?'<button class="install-button" data-download-url="'+safe(a.apk.browser_download_url)+'" data-download-name="'+safe(a.apk.name)+'">Download & pasang APK ↓</button>':'<a class="install-button" href="'+safe(a.url+'/releases')+'">Lihat rilis GitHub ↗</a>')+'<section class="detail-section"><h3>Tentang aplikasi ini</h3><p>'+safe(a.description)+'</p></section><section class="detail-section"><h3>Informasi</h3><p>Kategori: '+safe(a.category)+'\nVersi: '+safe(a.version)+'\nDiperbarui: '+date+'\nUkuran APK: '+(a.apk?(a.apk.size/1048576).toFixed(1)+' MB':"Belum tersedia")+'\nStatus perangkat: '+safe(installedLabel(a))+'\nSHA-256: '+safe(a.apk?.digest||"Tidak disediakan oleh GitHub")+'</p><p style="margin-top:12px"><a href="'+safe(a.url)+'">Buka repositori GitHub ↗</a></p></section>'+(a.screenshots?.length?'<section class="detail-section"><h3>Tangkapan layar</h3><div class="detail-screenshots">'+a.screenshots.map(src=>'<img src="'+safe(src)+'" loading="lazy" alt="Tangkapan layar aplikasi">').join("")+'</div></section>':'')+releaseNotes+'<section class="detail-section"><h3>Riwayat versi</h3>'+(releaseHistory||'<p>Belum ada riwayat rilis.</p>')+'</section><section class="detail-section"><h3>File rilis terbaru</h3>'+(a.assets.length?a.assets.map(x=>'<div class="release-row"><span>'+safe(x.name)+'<br><small>'+Math.max(.1,x.size/1048576).toFixed(1)+' MB</small></span>'+( /\.apk$/i.test(x.name)?'<button data-download-url="'+safe(x.browser_download_url)+'" data-download-name="'+safe(x.name)+'">Download ↓</button>':'<a href="'+safe(x.browser_download_url)+'">Buka ↗</a>')+'</div>').join(""):'<p>Belum ada file pada GitHub Releases.</p>')+'</section>'+renderDetailExtras(a);}
  $("appGrid").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
  $("featured").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
  $("detailContent").addEventListener("click",e=>{const star=e.target.closest("[data-rating]");if(star){const sec=star.closest(".personal-rating");sec.querySelectorAll("[data-rating]").forEach(b=>b.classList.toggle("active",Number(b.dataset.rating)<=Number(star.dataset.rating)));sec.dataset.rating=star.dataset.rating;return;}const save=e.target.closest("[data-save-review]");if(save){const sec=save.closest(".personal-rating"),old=getRating(save.dataset.saveReview),stars=Number(sec.dataset.rating||old.stars||0);if(!stars){toast("Pilih bintang terlebih dahulu.");return;}if(!saveRating(save.dataset.saveReview,stars,sec.querySelector("#personalReview")?.value||"")){toast("Gagal menyimpan penilaian.");return;}toast("Penilaian pribadi tersimpan.");openDetail(save.dataset.saveReview);return;}const fav=e.target.closest("[data-favorite]");if(fav){toggleFavorite(fav.dataset.favorite);openDetail(fav.dataset.favorite);return;}const share=e.target.closest("[data-share]");if(share){const app=state.apps.find(x=>String(x.id)===share.dataset.share);if(app){const message=app.name+" · "+app.version+"\n"+app.url;if(window.AndroidBridge?.shareText)AndroidBridge.shareText(message);else if(navigator.share)navigator.share({title:app.name,text:message,url:app.url}).catch(()=>{});else toast("Bagikan tidak tersedia.");}return;}const launch=e.target.closest("[data-launch-package]");if(launch){if(window.AndroidBridge?.launchInstalledApp)AndroidBridge.launchInstalledApp(launch.dataset.launchPackage);else toast("Fitur membuka aplikasi tidak tersedia.");return;}const b=e.target.closest("[data-download-url]");if(b)downloadAsset(b.dataset.downloadUrl,b.dataset.downloadName||"aplikasi.apk",b.dataset.downloadDigest||"");});
  $("searchInput").addEventListener("input",e=>{state.query=e.target.value;$("clearSearch").hidden=!state.query;state.visible=12;render();});
  $("searchInput").addEventListener("change",e=>saveSearch(e.target.value));
  $("sortSelect")?.addEventListener("change",e=>{state.sort=e.target.value;render();});
  $("favoriteNav")?.addEventListener("click",()=>{state.category="Favorit";document.querySelectorAll(".chip").forEach(x=>x.classList.remove("active"));render();setNav("favoriteNav");});
  $("clearSearch").addEventListener("click",()=>{$("searchInput").value="";state.query="";$("clearSearch").hidden=true;render();});
  $("categoryChips").addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(!b)return;state.category=b.dataset.category;state.visible=12;document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("active",x===b));render();setNav(state.category==="Favorit"?"favoriteNav":state.category==="Semua"?"homeNav":"gamesNav");});
  $("refreshButton").addEventListener("click",()=>{state.apps=[];loadCatalog(true);});
  $("loadMore").addEventListener("click",async()=>{const button=$("loadMore");button.disabled=true;button.textContent="Memuat aplikasi…";try{if(state.catalogOffset>=state.catalogCandidates.length&&state.hasMoreRepos){state.repoPage++;const next=await api("/users/"+encodeURIComponent(OWNER)+"/repos?type=owner&visibility=public&sort=updated&per_page=100&page="+state.repoPage);state.hasMoreRepos=next.length===100;const hints=/android|apk|app|mobile|cloud|camera|gallery|tool|download|player|media|stream|vaira|nsio|io-|iocam|iocloud|memecio|masjid|robot|keyboard|controll|kiosk|invitation|rental|authenticator/i;const seenCandidates=new Set(state.catalogCandidates.map(r=>String(r.id)));state.catalogCandidates.push(...next.filter(r=>!r.fork&&!r.archived&&!r.private&&r.owner?.login?.toLowerCase()===OWNER.toLowerCase()&&(hints.test([r.name,r.description,...(r.topics||[])].join(" "))||((r.language==="Kotlin"||r.language==="Java")&&(r.topics||[]).includes("android")))&&!seenCandidates.has(String(r.id))));}if(state.catalogOffset<state.catalogCandidates.length){const batch=state.catalogCandidates.slice(state.catalogOffset,state.catalogOffset+20);state.catalogOffset+=batch.length;const found=[];for(let i=0;i<batch.length;i+=4)found.push(...await Promise.all(batch.slice(i,i+4).map(inspect)));const seen=new Set(state.apps.map(a=>String(a.id)));state.apps.push(...found.filter(a=>a&&!seen.has(String(a.id))));state.apps.sort((a,b)=>new Date(b.updated)-new Date(a.updated));try{localStorage.setItem("iogetplay.catalog.owner-public.v2",JSON.stringify({savedAt:Date.now(),apps:state.apps}));}catch(_){}}state.visible+=12;}catch(e){toast(e.message||"Gagal memuat aplikasi berikutnya.");}finally{button.disabled=false;button.textContent="Muat lebih banyak";render();}});
  $("backButton").addEventListener("click",()=>{if(state.previousView==="updates")showUpdates();else showHome();});
  $("homeNav").addEventListener("click",()=>{state.category="Semua";document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("active",x.dataset.category==="Semua"));showHome();render();});
  $("gamesNav").addEventListener("click",()=>{if(!$("updatesView").hidden){showHome();}if(!$("detailView").hidden){$("detailView").hidden=true;$("homeView").hidden=false;}setNav("gamesNav");$("categoryChips").scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});});
  $("updatesNav").addEventListener("click",showUpdates);
  $("refreshUpdates").addEventListener("click",()=>{state.apps=[];$("updatesGrid").innerHTML='<div class="loading-state"><span class="loader"></span><p>Memeriksa rilis terbaru…</p></div>';loadCatalog(true).then(renderUpdates);});
  $("updatesGrid").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
  $("profileButton").addEventListener("click",()=>{if(window.AndroidBridge)AndroidBridge.openExternal("https://github.com/"+OWNER);else window.open("https://github.com/"+OWNER);});
  window.iOGetPlayBack=()=>{if(!$("detailView").hidden){$("backButton").click();return true;}if(!$("updatesView").hidden){showHome();return true;}return false;};
  const themeButton=$("themeButton");const savedTheme=localStorage.getItem("iogetplay.theme.v1")||"light";document.body.classList.toggle("dark",savedTheme==="dark");if(themeButton)themeButton.addEventListener("click",()=>{const dark=document.body.classList.toggle("dark");localStorage.setItem("iogetplay.theme.v1",dark?"dark":"light");themeButton.textContent=dark?"☀":"◐";});if(themeButton)themeButton.textContent=savedTheme==="dark"?"☀":"◐";
  refreshInstalledPackages();
  loadDownloads();pollDownloads();renderSearchHistory();setInterval(pollDownloads,1000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden){pollDownloads();refreshInstalledPackages();}});
  window.iOGetPlayRefreshDownloads=pollDownloads;
  loadCatalog();
})();