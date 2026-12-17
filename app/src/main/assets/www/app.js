/* iO GetPlay — katalog Android dari GitHub */
(() => {
  "use strict";
  const OWNER="andikune-ux", API="https://api.github.com";
  const $=id=>document.getElementById(id);
  const state={apps:[],filtered:[],category:"Semua",query:"",visible:12,loading:false,previousView:"home",catalogCandidates:[],catalogOffset:0,repoPage:1,hasMoreRepos:false,downloads:[]};
  const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fallbackIcon=name=>"data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="23" fill="#176b49"/><text x="50" y="61" text-anchor="middle" font-family="Arial" font-size="34" font-weight="bold" fill="white">'+String(name||"iO").slice(0,2)+'</text></svg>');
  function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600);}
  async function api(path){const r=await fetch(API+path,{headers:{Accept:"application/vnd.github+json"}});if(!r.ok){if(r.status===403)throw new Error("Batas API GitHub tercapai. Coba lagi beberapa saat.");if(r.status===404)throw new Error("Data GitHub tidak ditemukan.");throw new Error("GitHub API "+r.status);}return r.json();}
  function categoryFor(repo){const t=[repo.name,repo.description,...(repo.topics||[])].join(" ").toLowerCase();if(/media|video|music|camera|gallery|stream|player/.test(t))return"Media";if(/tool|utility|download|device|system|network|cloud/.test(t))return"Tools";if(/office|note|task|productivity|manager|editor/.test(t))return"Produktivitas";return"Lainnya";}
  const KNOWN=new Set(["nsio","io-tools-dev14","vaira-ai","iocam","iocloud","robot-asisten-io","keyboard-io","iocontroll-tv","io-invitation-studio","memecioapp","masjid.io","rental-io","kiosk---io","h-p-i-o","masjid-by-hercules"]);
  function looksLikeApp(repo,releases){const assets=(releases||[]).flatMap(r=>r.assets||[]);const hasApk=assets.some(a=>/\.apk$/i.test(a.name));const topics=(repo.topics||[]).join(" ").toLowerCase();const text=[repo.name,repo.description].join(" ").toLowerCase();return hasApk||/android|apk/.test(topics)||KNOWN.has(repo.name.toLowerCase())||/(android|app|mobile)/.test(text);}
  async function findPackageName(repo){const branch=repo.default_branch||"main";for(const file of ["app/build.gradle.kts","app/build.gradle"]){try{const url="https://raw.githubusercontent.com/"+encodeURIComponent(repo.owner.login)+"/"+encodeURIComponent(repo.name)+"/"+encodeURIComponent(branch)+"/"+file;const response=await fetch(url);if(!response.ok)continue;const source=await response.text();const match=source.match(/applicationId\s*(?:=\s*)?["']([^"']+)["']/);if(match)return match[1];}catch(_){}}return "";}
  async function fetchScreenshots(repo){const branch=repo.default_branch||"main";try{const url="https://raw.githubusercontent.com/"+encodeURIComponent(repo.owner.login)+"/"+encodeURIComponent(repo.name)+"/"+encodeURIComponent(branch)+"/README.md";const response=await fetch(url);if(!response.ok)return [];const readme=await response.text();return [...readme.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map(m=>m[1].trim()).filter(src=>/^https:\/\//i.test(src)||!/^data:/i.test(src)).slice(0,4).map(src=>/^https:\/\//i.test(src)?src:"https://raw.githubusercontent.com/"+repo.owner.login+"/"+repo.name+"/"+branch+"/"+src.replace(/^\.\//,""));}catch(_){return [];}}
  function compareVersions(remote,installed){const a=String(remote||"").match(/\d+(?:\.\d+)*/);const b=String(installed||"").match(/\d+(?:\.\d+)*/);if(!a||!b)return 0;const x=a[0].split(".").map(Number),y=b[0].split(".").map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0?1:-1;}return 0;}
  function installedLabel(a){if(!a.packageName)return "Versi terpasang tidak terdeteksi";if(!a.installedVersion)return "Belum terpasang";return compareVersions(a.version,a.installedVersion)>0?"Pembaruan tersedia":"Sudah terpasang · "+a.installedVersion;}
  async function findOriginalIcon(repo,releaseIcon){
    if(releaseIcon)return releaseIcon;
    const branch=repo.default_branch||"main";
    const base="https://raw.githubusercontent.com/"+encodeURIComponent(repo.owner.login)+"/"+encodeURIComponent(repo.name)+"/"+encodeURIComponent(branch)+"/";
    const preferred=["app/src/main/res/mipmap-xxxhdpi/ic_launcher.webp","app/src/main/res/mipmap-xxxhdpi/ic_launcher.png","app/src/main/res/mipmap-xxhdpi/ic_launcher.webp","app/src/main/res/mipmap-xxhdpi/ic_launcher.png","app/src/main/res/mipmap-xhdpi/ic_launcher.webp","app/src/main/res/mipmap-xhdpi/ic_launcher.png","app/src/main/res/drawable-nodpi/ic_launcher.png","app/src/main/res/drawable/ic_launcher.png","assets/icon.webp","assets/icon.png","assets/logo.png","icon.png"];
    try{
      const tree=await api("/repos/"+encodeURIComponent(repo.owner.login)+"/"+encodeURIComponent(repo.name)+"/git/trees/"+encodeURIComponent(branch)+"?recursive=1");
      const paths=(tree.tree||[]).filter(x=>x.type==="blob"&&/\.(png|webp|jpg|jpeg)$/i.test(x.path)).map(x=>x.path);
      const matches=paths.filter(p=>/(^|\/)ic_launcher(_round)?\.(png|webp)$/i.test(p)||/(^|\/)(app[-_ ]?)?icon\.(png|webp|jpg|jpeg)$/i.test(p)||/(^|\/)logo\.(png|webp)$/i.test(p));
      const ordered=[...preferred.filter(p=>matches.includes(p)),...matches.filter(p=>!preferred.includes(p)).sort((a,b)=>((b.includes("mipmap-xxxhdpi")?4:b.includes("mipmap-xxhdpi")?3:b.includes("mipmap-xhdpi")?2:1)-(a.includes("mipmap-xxxhdpi")?4:a.includes("mipmap-xxhdpi")?3:a.includes("mipmap-xhdpi")?2:1)))];
      if(ordered.length)return base+ordered[0].split("/").map(encodeURIComponent).join("/");
    }catch(_){}
    try{const shots=await fetchScreenshots(repo);const iconShot=shots.find(src=>/(^|[/_-])(app[-_ ]?)?icon|logo/i.test(src.split(/[?#]/)[0].split("/").pop()||""));if(iconShot)return iconShot;}catch(_){}
    return fallbackIcon(repo.name);
  }
  async function inspect(repo){
    let releases=[];const owner=repo.owner?.login||OWNER;
    try{releases=await api("/repos/"+encodeURIComponent(owner)+"/"+encodeURIComponent(repo.name)+"/releases?per_page=20");}catch(_){}
    if(!looksLikeApp(repo,releases))return null;
    const release=releases.find(r=>!r.draft&&!r.prerelease)||releases.find(r=>!r.draft)||null,assets=release?.assets||[];
    const packageName=await findPackageName(repo);
    const installedRaw=packageName&&window.AndroidBridge?.getInstalledAppVersion?AndroidBridge.getInstalledAppVersion(packageName):"";
    const installedVersion=installedRaw.split("|")[0]||"";
    const screenshots=await fetchScreenshots(repo);
    const supportedAbis=window.AndroidBridge?.getSupportedAbis?AndroidBridge.getSupportedAbis().split(","):[];
    const apkCandidates=assets.filter(a=>/\.apk$/i.test(a.name));
    const apk=apkCandidates.sort((a,b)=>{const score=n=>{const v=n.toLowerCase();if(/universal|all/.test(v))return 100;for(let i=0;i<supportedAbis.length;i++){const abi=supportedAbis[i].toLowerCase();if(v.includes(abi))return 90-i*10;if(abi==="arm64-v8a"&&/arm64|aarch64/.test(v))return 85-i*10;if(abi==="armeabi-v7a"&&/armeabi|armv7/.test(v))return 75-i*10;}return /arm64|aarch64/.test(v)?40:/armeabi|armv7/.test(v)?30:10;};return score(b.name)-score(a.name);})[0]||null;
    const icon=assets.find(a=>/^(?:icon|logo)(?:[-_.][^/]*)?\.(png|webp|jpg|jpeg)$/i.test(a.name))||null;
    const appIcon=await findOriginalIcon(repo,icon?.browser_download_url||"");
    return{id:repo.id,name:repo.name,owner,packageName,installedVersion,screenshots,description:repo.description||"Aplikasi Android dari repositori publik GitHub.",url:repo.html_url,updated:repo.updated_at,stars:repo.stargazers_count||0,category:categoryFor(repo),topics:repo.topics||[],release,releases:releases.filter(r=>!r.draft),version:release?.tag_name||"Belum dirilis",versionCode:release?.tag_name||"",published:release?.published_at||repo.updated_at,apk,assets,icon:appIcon};
  }
  async function loadCatalog(force=false){
    if(state.loading)return;
    if(!force){try{const cached=JSON.parse(localStorage.getItem("iogetplay.catalog.owner-public.v2")||"null");if(cached&&Array.isArray(cached.apps)&&Date.now()-cached.savedAt<900000){state.apps=cached.apps;render();renderUpdates();return;}}catch(_){}}
    state.loading=true;
    $("appGrid").innerHTML='<div class="loading-state"><span class="loader"></span><p>Memuat aplikasi publik milik andikune-ux…</p></div>';
    $("appCount").textContent="Memuat katalog aplikasi Anda…";
    try{
      const publicRepos=await api("/users/"+encodeURIComponent(OWNER)+"/repos?type=owner&visibility=public&sort=updated&per_page=100&page=1");
      const hints=/android|apk|app|mobile|cloud|camera|gallery|tool|download|player|media|stream|vaira|nsio|io-|iocam|iocloud|memecio|masjid|robot|keyboard|controll|kiosk|invitation|rental|authenticator/i;
      const candidates=publicRepos.filter(r=>!r.fork&&!r.archived&&!r.private&&r.owner?.login?.toLowerCase()===OWNER.toLowerCase()&&(hints.test([r.name,r.description,...(r.topics||[])].join(" "))||((r.language==="Kotlin"||r.language==="Java")&&(r.topics||[]).includes("android"))));
      state.catalogCandidates=candidates;state.catalogOffset=0;state.repoPage=1;state.hasMoreRepos=publicRepos.length===100;
      const inspected=[];
      const firstBatch=candidates.slice(0,28);state.catalogOffset=firstBatch.length;
      for(let i=0;i<firstBatch.length;i+=4)inspected.push(...await Promise.all(firstBatch.slice(i,i+4).map(inspect)));
      state.apps=inspected.filter(Boolean).sort((a,b)=>new Date(b.updated)-new Date(a.updated));
      try{localStorage.setItem("iogetplay.catalog.owner-public.v2",JSON.stringify({savedAt:Date.now(),apps:state.apps}));}catch(_){}
      render();renderUpdates();
      if(!state.apps.length)$("appGrid").innerHTML='<div class="empty-state">Belum ada aplikasi Android yang cocok ditemukan di GitHub.</div>';
    }catch(e){
      $("appGrid").innerHTML='<div class="empty-state">Katalog GitHub tidak dapat dimuat.<br>'+safe(e.message)+'<br><br><button class="load-more" onclick="location.reload()">Coba lagi</button></div>';
      $("appCount").textContent="Tidak tersedia";
    }finally{state.loading=false;}
  }
  function render(){const q=state.query.trim().toLowerCase();state.filtered=state.apps.filter(a=>(state.category==="Semua"||a.category===state.category)&&(!q||[a.name,a.description,a.category,...a.topics].join(" ").toLowerCase().includes(q)));$("appCount").textContent=state.filtered.length+" aplikasi";$("listHeading").textContent=state.query?"Hasil pencarian":state.category==="Semua"?"Aplikasi untuk Anda":state.category;const featured=state.filtered[0]||state.apps[0];$("featured").className="featured-card";$("featured").innerHTML=featured?'<img class="featured-icon" src="'+safe(featured.icon)+'" onerror="this.src=\''+fallbackIcon(featured.name)+'\'" alt=""><div class="featured-info"><p class="eyebrow">PILIHAN KATALOG</p><h3>'+safe(featured.name)+'</h3><p>'+safe(featured.description)+'</p><button class="featured-open" data-open="'+featured.id+'">Lihat aplikasi</button></div>':'<div class="featured-info"><h3>Selamat datang di iO GetPlay</h3><p>Katalog aplikasi Android dari GitHub.</p></div>';const shown=state.filtered.slice(0,state.visible);$("appGrid").innerHTML=shown.length?shown.map(a=>'<button class="app-card" data-open="'+a.id+'"><img class="app-icon" src="'+safe(a.icon)+'" onerror="this.src=\''+fallbackIcon(a.name)+'\'" alt=""><span class="app-meta"><span class="app-name">'+safe(a.name)+'</span><span class="app-description">'+safe(a.description)+'</span><span class="app-sub">'+safe(a.category)+' · '+safe(a.version)+'</span><span class="install-state">'+safe(installedLabel(a))+'</span></span></button>').join(""):'<div class="empty-state">Tidak ada aplikasi yang cocok.</div>';$("loadMore").hidden=state.filtered.length<=state.visible&&state.catalogOffset>=state.catalogCandidates.length&&!state.hasMoreRepos;}
  function renderUpdates(){const items=state.apps.filter(a=>a.release).sort((a,b)=>new Date(b.published)-new Date(a.published));$("updatesGrid").innerHTML=items.length?items.map(a=>'<button class="update-card" data-open="'+a.id+'"><img src="'+safe(a.icon)+'" alt="" onerror="this.src=\''+fallbackIcon(a.name)+'\'"><span class="update-info"><strong>'+safe(a.name)+'</strong><span>'+safe(a.version)+' · '+new Date(a.published).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"})+'</span><small>'+(a.apk?"APK tersedia · "+(a.apk.size/1048576).toFixed(1)+" MB":"Lihat catatan rilis") +'</small></span><span class="update-arrow">›</span></button>').join(""):'<div class="empty-state">Belum ada rilis aplikasi yang terdeteksi.</div>';}
  function showHome(){ $("homeView").hidden=false;$("updatesView").hidden=true;$("detailView").hidden=true;setNav("homeNav");window.scrollTo(0,0);}
  function showUpdates(){ $("homeView").hidden=true;$("detailView").hidden=true;$("updatesView").hidden=false;setNav("updatesNav");renderUpdates();window.scrollTo(0,0);}
  function setNav(id){document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("selected",x.id===id));}
  const DOWNLOAD_KEY="iogetplay.downloads.v1";
  function loadDownloads(){try{state.downloads=JSON.parse(localStorage.getItem(DOWNLOAD_KEY)||"[]").filter(x=>x&&x.id&&x.url);}catch(_){state.downloads=[];}renderDownloads();}
  function saveDownloads(){try{localStorage.setItem(DOWNLOAD_KEY,JSON.stringify(state.downloads.slice(-40)));}catch(_){}}
  function downloadAsset(url,name){
    if(!window.AndroidBridge?.downloadApk){window.open(url,"_blank");return;}
    try{const id=Number(AndroidBridge.downloadApk(url,name));if(id<=0){toast("Unduhan tidak dapat dimulai. Coba lagi.");return;}state.downloads=state.downloads.filter(x=>Number(x.id)!==id);state.downloads.push({id,url,name,addedAt:Date.now(),status:1,progress:0});saveDownloads();renderDownloads();toast("Unduhan dimulai dan tetap berjalan di latar belakang.");}
    catch(_){toast("Gagal memulai unduhan. Periksa koneksi lalu coba lagi.");}
  }
  function formatBytes(value){const n=Number(value)||0;if(n<1024)return n+" B";if(n<1048576)return (n/1024).toFixed(1)+" KB";return (n/1048576).toFixed(1)+" MB";}
  function renderDownloads(){
    const panel=$("downloadPanel"),list=$("downloadList");if(!panel||!list)return;
    panel.hidden=!state.downloads.length;
    list.innerHTML=state.downloads.slice().reverse().map(d=>{
      const status=Number(d.status),done=status===8,failed=status===16,paused=status===4,percent=Math.max(0,Math.min(100,Number(d.progress)||0));
      const label=done?"Selesai":failed?"Gagal · kode "+(d.reason||"—"):paused?"Dijeda · coba lagi":status===2?"Mengunduh":status===1?"Menunggu":"Memeriksa status";
      const action=failed?'<button data-retry="'+d.id+'">Coba lagi</button>':paused?'<button data-retry="'+d.id+'">Lanjutkan</button>':done?'<button data-install="'+d.id+'">Pasang</button>':'<button data-cancel="'+d.id+'">Batalkan</button>';
      return '<article class="download-item"><div class="download-item-head"><strong>'+safe(d.name)+'</strong><span>'+label+'</span></div><div class="download-progress"><span class="'+(d.total>0?"":"indeterminate")+'" style="width:'+(d.total>0?percent:28)+'%"></span></div><div class="download-item-foot"><small>'+formatBytes(d.downloaded||0)+' / '+(d.total>0?formatBytes(d.total):"—")+' · '+percent+'%</small><div>'+action+'<button class="download-dismiss" data-dismiss="'+d.id+'" aria-label="Hapus">×</button></div></div></article>';
    }).join("");
  }
  function pollDownloads(){
    if(!window.AndroidBridge?.getDownloadStatus||!state.downloads.length)return;
    state.downloads.forEach(d=>{try{Object.assign(d,JSON.parse(AndroidBridge.getDownloadStatus(Number(d.id))||"{}"));}catch(_){}});
    saveDownloads();renderDownloads();
  }
  $("downloadList")?.addEventListener("click",e=>{
    const retry=e.target.closest("[data-retry]");if(retry){const d=state.downloads.find(x=>String(x.id)===retry.dataset.retry);if(d){AndroidBridge?.removeDownload?.(Number(d.id));state.downloads=state.downloads.filter(x=>Number(x.id)!==Number(d.id));saveDownloads();renderDownloads();downloadAsset(d.url,d.name);}return;}
    const install=e.target.closest("[data-install]");if(install){AndroidBridge?.installDownloadedApk?.(Number(install.dataset.install));return;}
    const cancel=e.target.closest("[data-cancel]");if(cancel){const id=Number(cancel.dataset.cancel);AndroidBridge?.removeDownload?.(id);state.downloads=state.downloads.filter(x=>Number(x.id)!==id);saveDownloads();renderDownloads();return;}
    const dismiss=e.target.closest("[data-dismiss]");if(dismiss){const id=Number(dismiss.dataset.dismiss);state.downloads=state.downloads.filter(x=>Number(x.id)!==id);saveDownloads();renderDownloads();}
  });
  function openDetail(id){const a=state.apps.find(x=>String(x.id)===String(id));if(!a)return;state.previousView=$("updatesView").hidden?"home":"updates";$("homeView").hidden=true;$("updatesView").hidden=true;$("detailView").hidden=false;window.scrollTo(0,0);const date=a.published?new Date(a.published).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}):"—";const releaseNotes=a.release?.body?'<section class="detail-section"><h3>Catatan rilis · '+safe(a.version)+'</h3><p>'+safe(a.release.body)+'</p></section>':"";const releaseHistory=(a.releases||[]).map(r=>'<div class="release-row"><span><strong>'+safe(r.tag_name||"Rilis") +'</strong><br><small>'+(r.published_at?new Date(r.published_at).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}):"Tanggal tidak tersedia")+'</small></span><a href="'+safe(r.html_url)+'" target="_blank" rel="noopener">Detail ↗</a></div>').join("");$("detailContent").innerHTML='<div class="detail-hero"><img class="detail-icon" src="'+safe(a.icon)+'" onerror="this.src=\''+fallbackIcon(a.name)+'\'" alt=""><div><h1 class="detail-title">'+safe(a.name)+'</h1><p class="detail-owner">'+safe(a.owner||OWNER)+'</p><div class="detail-stats">'+safe(a.version)+' · '+a.stars+' ★</div></div></div>'+(a.installedVersion&&a.packageName?(compareVersions(a.version,a.installedVersion)>0&&a.apk?'<button class="install-button" data-download-url="'+safe(a.apk.browser_download_url)+'" data-download-name="'+safe(a.apk.name)+'">Perbarui aplikasi ↓</button>':'<button class="install-button" data-launch-package="'+safe(a.packageName)+'">Buka aplikasi ↗</button>'):a.apk?'<button class="install-button" data-download-url="'+safe(a.apk.browser_download_url)+'" data-download-name="'+safe(a.apk.name)+'">Download & pasang APK ↓</button>':'<a class="install-button" href="'+safe(a.url+'/releases')+'">Lihat rilis GitHub ↗</a>')+'<section class="detail-section"><h3>Tentang aplikasi ini</h3><p>'+safe(a.description)+'</p></section><section class="detail-section"><h3>Informasi</h3><p>Kategori: '+safe(a.category)+'\nVersi: '+safe(a.version)+'\nDiperbarui: '+date+'\nUkuran APK: '+(a.apk?(a.apk.size/1048576).toFixed(1)+' MB':"Belum tersedia")+'\nStatus perangkat: '+safe(installedLabel(a))+'</p><p style="margin-top:12px"><a href="'+safe(a.url)+'">Buka repositori GitHub ↗</a></p></section>'+(a.screenshots?.length?'<section class="detail-section"><h3>Tangkapan layar</h3><div class="detail-screenshots">'+a.screenshots.map(src=>'<img src="'+safe(src)+'" loading="lazy" alt="Tangkapan layar aplikasi">').join("")+'</div></section>':'')+releaseNotes+'<section class="detail-section"><h3>Riwayat versi</h3>'+(releaseHistory||'<p>Belum ada riwayat rilis.</p>')+'</section><section class="detail-section"><h3>File rilis terbaru</h3>'+(a.assets.length?a.assets.map(x=>'<div class="release-row"><span>'+safe(x.name)+'<br><small>'+Math.max(.1,x.size/1048576).toFixed(1)+' MB</small></span>'+( /\.apk$/i.test(x.name)?'<button data-download-url="'+safe(x.browser_download_url)+'" data-download-name="'+safe(x.name)+'">Download ↓</button>':'<a href="'+safe(x.browser_download_url)+'">Buka ↗</a>')+'</div>').join(""):'<p>Belum ada file pada GitHub Releases.</p>')+'</section>';}
  $("appGrid").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
  $("featured").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
  $("detailContent").addEventListener("click",e=>{const launch=e.target.closest("[data-launch-package]");if(launch){if(window.AndroidBridge?.launchInstalledApp)AndroidBridge.launchInstalledApp(launch.dataset.launchPackage);else toast("Fitur membuka aplikasi tidak tersedia.");return;}const b=e.target.closest("[data-download-url]");if(b)downloadAsset(b.dataset.downloadUrl,b.dataset.downloadName||"aplikasi.apk");});
  $("searchInput").addEventListener("input",e=>{state.query=e.target.value;$("clearSearch").hidden=!state.query;state.visible=12;render();});
  $("clearSearch").addEventListener("click",()=>{$("searchInput").value="";state.query="";$("clearSearch").hidden=true;render();});
  $("categoryChips").addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(!b)return;state.category=b.dataset.category;state.visible=12;document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("active",x===b));render();});
  $("refreshButton").addEventListener("click",()=>{state.apps=[];loadCatalog(true);});
  $("loadMore").addEventListener("click",async()=>{const button=$("loadMore");button.disabled=true;button.textContent="Memuat aplikasi…";try{if(state.catalogOffset>=state.catalogCandidates.length&&state.hasMoreRepos){state.repoPage++;const next=await api("/users/"+encodeURIComponent(OWNER)+"/repos?type=owner&visibility=public&sort=updated&per_page=100&page="+state.repoPage);state.hasMoreRepos=next.length===100;const hints=/android|apk|app|mobile|cloud|camera|gallery|tool|download|player|media|stream|vaira|nsio|io-|iocam|iocloud|memecio|masjid|robot|keyboard|controll|kiosk|invitation|rental|authenticator/i;const seenCandidates=new Set(state.catalogCandidates.map(r=>String(r.id)));state.catalogCandidates.push(...next.filter(r=>!r.fork&&!r.archived&&!r.private&&r.owner?.login?.toLowerCase()===OWNER.toLowerCase()&&(hints.test([r.name,r.description,...(r.topics||[])].join(" "))||((r.language==="Kotlin"||r.language==="Java")&&(r.topics||[]).includes("android")))&&!seenCandidates.has(String(r.id))));}if(state.catalogOffset<state.catalogCandidates.length){const batch=state.catalogCandidates.slice(state.catalogOffset,state.catalogOffset+20);state.catalogOffset+=batch.length;const found=[];for(let i=0;i<batch.length;i+=4)found.push(...await Promise.all(batch.slice(i,i+4).map(inspect)));const seen=new Set(state.apps.map(a=>String(a.id)));state.apps.push(...found.filter(a=>a&&!seen.has(String(a.id))));state.apps.sort((a,b)=>new Date(b.updated)-new Date(a.updated));try{localStorage.setItem("iogetplay.catalog.owner-public.v2",JSON.stringify({savedAt:Date.now(),apps:state.apps}));}catch(_){}}state.visible+=12;}catch(e){toast(e.message||"Gagal memuat aplikasi berikutnya.");}finally{button.disabled=false;button.textContent="Muat lebih banyak";render();}});
  $("backButton").addEventListener("click",()=>{if(state.previousView==="updates")showUpdates();else showHome();});
  $("homeNav").addEventListener("click",showHome);
  $("gamesNav").addEventListener("click",()=>{$("categoryChips").scrollIntoView({behavior:"smooth",block:"center"});setNav("gamesNav");});
  $("updatesNav").addEventListener("click",showUpdates);
  $("refreshUpdates").addEventListener("click",()=>{state.apps=[];$("updatesGrid").innerHTML='<div class="loading-state"><span class="loader"></span><p>Memeriksa rilis terbaru…</p></div>';loadCatalog(true).then(renderUpdates);});
  $("updatesGrid").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
  $("profileButton").addEventListener("click",()=>{if(window.AndroidBridge)AndroidBridge.openExternal("https://github.com/"+OWNER);else window.open("https://github.com/"+OWNER);});
  window.iOGetPlayBack=()=>{if(!$("detailView").hidden){$("backButton").click();return true;}if(!$("updatesView").hidden){showHome();return true;}return false;};
  loadDownloads();pollDownloads();setInterval(pollDownloads,1000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)pollDownloads();});
  window.iOGetPlayRefreshDownloads=pollDownloads;
  loadCatalog();
})();