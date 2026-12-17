/* iO GetPlay — katalog Android dari GitHub */
(() => {
  "use strict";
  const OWNER="andikune-ux", API="https://api.github.com";
  const $=id=>document.getElementById(id);
  const state={apps:[],filtered:[],category:"Semua",query:"",visible:12,loading:false,previousView:"home"};
  const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fallbackIcon=name=>"data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="23" fill="#176b49"/><text x="50" y="61" text-anchor="middle" font-family="Arial" font-size="34" font-weight="bold" fill="white">'+String(name||"iO").slice(0,2)+'</text></svg>');
  function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600);}
  async function api(path){const r=await fetch(API+path,{headers:{Accept:"application/vnd.github+json"}});if(!r.ok){if(r.status===403)throw new Error("Batas API GitHub tercapai. Coba lagi beberapa saat.");throw new Error("GitHub API "+r.status);}return r.json();}
  function categoryFor(repo){const t=[repo.name,repo.description,...(repo.topics||[])].join(" ").toLowerCase();if(/media|video|music|camera|gallery|stream|player/.test(t))return"Media";if(/tool|utility|download|device|system|network|cloud/.test(t))return"Tools";if(/office|note|task|productivity|manager|editor/.test(t))return"Produktivitas";return"Lainnya";}
  const KNOWN=new Set(["nsio","io-tools-dev14","vaira-ai","iocam","iocloud","robot-asisten-io","keyboard-io","iocontroll-tv","io-invitation-studio","memecioapp","masjid.io","rental-io","kiosk---io","h-p-i-o","masjid-by-hercules"]);
  function looksLikeApp(repo,releases){const assets=(releases||[]).flatMap(r=>r.assets||[]);const hasApk=assets.some(a=>/\.apk$/i.test(a.name));const topics=(repo.topics||[]).join(" ").toLowerCase();const text=[repo.name,repo.description].join(" ").toLowerCase();return hasApk||/android|apk/.test(topics)||KNOWN.has(repo.name.toLowerCase())||/(android|app|mobile)/.test(text);}
  async function findPackageName(repo){const branch=repo.default_branch||"main";for(const file of ["app/build.gradle.kts","app/build.gradle"]){try{const url="https://raw.githubusercontent.com/"+encodeURIComponent(repo.owner.login)+"/"+encodeURIComponent(repo.name)+"/"+encodeURIComponent(branch)+"/"+file;const response=await fetch(url);if(!response.ok)continue;const source=await response.text();const match=source.match(/applicationId\s*(?:=\s*)?["']([^"']+)["']/);if(match)return match[1];}catch(_){}}return "";}
  async function fetchScreenshots(repo){const branch=repo.default_branch||"main";try{const url="https://raw.githubusercontent.com/"+encodeURIComponent(repo.owner.login)+"/"+encodeURIComponent(repo.name)+"/"+encodeURIComponent(branch)+"/README.md";const response=await fetch(url);if(!response.ok)return [];const readme=await response.text();return [...readme.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map(m=>m[1].trim()).filter(src=>/^https:\/\//i.test(src)||!/^data:/i.test(src)).slice(0,4).map(src=>/^https:\/\//i.test(src)?src:"https://raw.githubusercontent.com/"+repo.owner.login+"/"+repo.name+"/"+branch+"/"+src.replace(/^\.\//,""));}catch(_){return [];}}
  function compareVersions(remote,installed){const a=String(remote||"").match(/\d+(?:\.\d+)*/);const b=String(installed||"").match(/\d+(?:\.\d+)*/);if(!a||!b)return 0;const x=a[0].split(".").map(Number),y=b[0].split(".").map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0?1:-1;}return 0;}
  function installedLabel(a){if(!a.packageName)return "Versi terpasang tidak terdeteksi";if(!a.installedVersion)return "Belum terpasang";return compareVersions(a.version,a.installedVersion)>0?"Pembaruan tersedia":"Sudah terpasang · "+a.installedVersion;}
  async function inspect(repo){
    let releases=[];const owner=repo.owner?.login||OWNER;
    try{releases=await api("/repos/"+encodeURIComponent(owner)+"/"+encodeURIComponent(repo.name)+"/releases?per_page=5");}catch(_){}
    if(!looksLikeApp(repo,releases))return null;
    const release=releases.find(r=>!r.draft)||null,assets=release?.assets||[];
    const packageName=await findPackageName(repo);
    const installedRaw=packageName&&window.AndroidBridge?.getInstalledAppVersion?AndroidBridge.getInstalledAppVersion(packageName):"";
    const installedVersion=installedRaw.split("|")[0]||"";
    const screenshots=await fetchScreenshots(repo);
    const apk=assets.find(a=>/\.apk$/i.test(a.name))||null;
    const icon=assets.find(a=>/^(icon|logo).+\.(png|webp|jpg|jpeg)$/i.test(a.name))||null;
    return{id:repo.id,name:repo.name,owner,ownerAvatar:repo.owner?.avatar_url||"",packageName,installedVersion,screenshots,description:repo.description||"Aplikasi Android dari GitHub.",url:repo.html_url,updated:repo.updated_at,stars:repo.stargazers_count||0,category:categoryFor(repo),topics:repo.topics||[],release,releases:releases.filter(r=>!r.draft),version:release?.tag_name||"Belum dirilis",published:release?.published_at||repo.updated_at,apk,assets,icon:icon?.browser_download_url||repo.owner?.avatar_url||fallbackIcon(repo.name)};
  }
  async function loadCatalog(force=false){
    if(state.loading)return;
    if(!force){try{const cached=JSON.parse(localStorage.getItem("iogetplay.catalog")||"null");if(cached&&Array.isArray(cached.apps)&&Date.now()-cached.savedAt<900000){state.apps=cached.apps;render();renderUpdates();return;}}catch(_){}}
    state.loading=true;
    $("appGrid").innerHTML='<div class="loading-state"><span class="loader"></span><p>Mencari aplikasi Android di GitHub…</p></div>';
    $("appCount").textContent="Memuat katalog global…";
    try{
      const queries=["android apk in:name,description,readme","topic:android app in:name,description"];
      const results=await Promise.all(queries.map(q=>api("/search/repositories?q="+encodeURIComponent(q)+"&sort=updated&order=desc&per_page=50")));
      const unique=new Map();
      results.flatMap(r=>r.items||[]).forEach(r=>{if(!r.fork&&!r.archived)unique.set(r.full_name.toLowerCase(),r);});
      const hints=/android|apk|app|mobile|cloud|camera|gallery|tool|download|player|media|stream|vaira|nsio|io-|iocam|iocloud|memecio|masjid|robot|keyboard|controll|kiosk|invitation|rental|authenticator/i;
      const candidates=[...unique.values()].filter(r=>hints.test([r.name,r.description,...(r.topics||[])].join(" "))).slice(0,28);
      const inspected=[];
      for(let i=0;i<candidates.length;i+=4)inspected.push(...await Promise.all(candidates.slice(i,i+4).map(inspect)));
      state.apps=inspected.filter(Boolean).sort((a,b)=>new Date(b.updated)-new Date(a.updated));
      try{localStorage.setItem("iogetplay.catalog",JSON.stringify({savedAt:Date.now(),apps:state.apps}));}catch(_){}
      render();renderUpdates();
      if(!state.apps.length)$("appGrid").innerHTML='<div class="empty-state">Belum ada aplikasi Android yang cocok ditemukan di GitHub.</div>';
    }catch(e){
      $("appGrid").innerHTML='<div class="empty-state">Katalog GitHub tidak dapat dimuat.<br>'+safe(e.message)+'<br><br><button class="load-more" onclick="location.reload()">Coba lagi</button></div>';
      $("appCount").textContent="Tidak tersedia";
    }finally{state.loading=false;}
  }
  function render(){const q=state.query.trim().toLowerCase();state.filtered=state.apps.filter(a=>(state.category==="Semua"||a.category===state.category)&&(!q||[a.name,a.description,a.category,...a.topics].join(" ").toLowerCase().includes(q)));$("appCount").textContent=state.filtered.length+" aplikasi";$("listHeading").textContent=state.query?"Hasil pencarian":state.category==="Semua"?"Aplikasi untuk Anda":state.category;const featured=state.filtered[0]||state.apps[0];$("featured").className="featured-card";$("featured").innerHTML=featured?'<img class="featured-icon" src="'+safe(featured.icon)+'" onerror="this.src=\''+fallbackIcon(featured.name)+'\'" alt=""><div class="featured-info"><p class="eyebrow">PILIHAN KATALOG</p><h3>'+safe(featured.name)+'</h3><p>'+safe(featured.description)+'</p><button class="featured-open" data-open="'+featured.id+'">Lihat aplikasi</button></div>':'<div class="featured-info"><h3>Selamat datang di iO GetPlay</h3><p>Katalog aplikasi Android dari GitHub.</p></div>';const shown=state.filtered.slice(0,state.visible);$("appGrid").innerHTML=shown.length?shown.map(a=>'<button class="app-card" data-open="'+a.id+'"><img class="app-icon" src="'+safe(a.icon)+'" onerror="this.src=\''+fallbackIcon(a.name)+'\'" alt=""><span class="app-meta"><span class="app-name">'+safe(a.name)+'</span><span class="app-description">'+safe(a.description)+'</span><span class="app-sub">'+safe(a.category)+' · '+safe(a.version)+'</span><span class="install-state">'+safe(installedLabel(a))+'</span></span></button>').join(""):'<div class="empty-state">Tidak ada aplikasi yang cocok.</div>';$("loadMore").hidden=state.filtered.length<=state.visible;}
  function renderUpdates(){const items=state.apps.filter(a=>a.release).sort((a,b)=>new Date(b.published)-new Date(a.published));$("updatesGrid").innerHTML=items.length?items.map(a=>'<button class="update-card" data-open="'+a.id+'"><img src="'+safe(a.icon)+'" alt="" onerror="this.src=\''+fallbackIcon(a.name)+'\'"><span class="update-info"><strong>'+safe(a.name)+'</strong><span>'+safe(a.version)+' · '+new Date(a.published).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"})+'</span><small>'+(a.apk?"APK tersedia · "+(a.apk.size/1048576).toFixed(1)+" MB":"Lihat catatan rilis") +'</small></span><span class="update-arrow">›</span></button>').join(""):'<div class="empty-state">Belum ada rilis aplikasi yang terdeteksi.</div>';}
  function showHome(){ $("homeView").hidden=false;$("updatesView").hidden=true;$("detailView").hidden=true;setNav("homeNav");window.scrollTo(0,0);}
  function showUpdates(){ $("homeView").hidden=true;$("detailView").hidden=true;$("updatesView").hidden=false;setNav("updatesNav");renderUpdates();window.scrollTo(0,0);}
  function setNav(id){document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("selected",x.id===id));}
  function downloadAsset(url,name){if(window.AndroidBridge&&AndroidBridge.downloadApk){AndroidBridge.downloadApk(url,name);}else{window.open(url,"_blank");}}
  function openDetail(id){const a=state.apps.find(x=>String(x.id)===String(id));if(!a)return;state.previousView=$("updatesView").hidden?"home":"updates";$("homeView").hidden=true;$("updatesView").hidden=true;$("detailView").hidden=false;window.scrollTo(0,0);const date=a.published?new Date(a.published).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}):"—";const releaseNotes=a.release?.body?'<section class="detail-section"><h3>Catatan rilis · '+safe(a.version)+'</h3><p>'+safe(a.release.body)+'</p></section>':"";const releaseHistory=(a.releases||[]).map(r=>'<div class="release-row"><span><strong>'+safe(r.tag_name||"Rilis") +'</strong><br><small>'+(r.published_at?new Date(r.published_at).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}):"Tanggal tidak tersedia")+'</small></span><a href="'+safe(r.html_url)+'" target="_blank" rel="noopener">Detail ↗</a></div>').join("");$("detailContent").innerHTML='<div class="detail-hero"><img class="detail-icon" src="'+safe(a.icon)+'" onerror="this.src=\''+fallbackIcon(a.name)+'\'" alt=""><div><h1 class="detail-title">'+safe(a.name)+'</h1><p class="detail-owner">'+safe(a.owner||OWNER)+'</p><div class="detail-stats">'+safe(a.version)+' · '+a.stars+' ★</div></div></div>'+(a.apk?'<button class="install-button" data-download-url="'+safe(a.apk.browser_download_url)+'" data-download-name="'+safe(a.apk.name)+'">Download APK ↓</button>':'<a class="install-button" href="'+safe(a.url+'/releases')+'">Lihat rilis GitHub ↗</a>')+'<section class="detail-section"><h3>Tentang aplikasi ini</h3><p>'+safe(a.description)+'</p></section><section class="detail-section"><h3>Informasi</h3><p>Kategori: '+safe(a.category)+'\nVersi: '+safe(a.version)+'\nDiperbarui: '+date+'\nUkuran APK: '+(a.apk?(a.apk.size/1048576).toFixed(1)+' MB':"Belum tersedia")+'\\nStatus perangkat: '+safe(installedLabel(a))+'</p><p style="margin-top:12px"><a href="'+safe(a.url)+'">Buka repositori GitHub ↗</a></p></section>'+(a.screenshots?.length?'<section class="detail-section"><h3>Tangkapan layar</h3><div class="detail-screenshots">'+a.screenshots.map(src=>'<img src="'+safe(src)+'" loading="lazy" alt="Tangkapan layar aplikasi">').join("")+'</div></section>':'')+releaseNotes+'<section class="detail-section"><h3>Riwayat versi</h3>'+(releaseHistory||'<p>Belum ada riwayat rilis.</p>')+'</section><section class="detail-section"><h3>File rilis terbaru</h3>'+(a.assets.length?a.assets.map(x=>'<div class="release-row"><span>'+safe(x.name)+'<br><small>'+Math.max(.1,x.size/1048576).toFixed(1)+' MB</small></span>'+( /\.apk$/i.test(x.name)?'<button data-download-url="'+safe(x.browser_download_url)+'" data-download-name="'+safe(x.name)+'">Download ↓</button>':'<a href="'+safe(x.browser_download_url)+'">Buka ↗</a>')+'</div>').join(""):'<p>Belum ada file pada GitHub Releases.</p>')+'</section>';}
  $("appGrid").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
  $("featured").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
  $("detailContent").addEventListener("click",e=>{const b=e.target.closest("[data-download-url]");if(b)downloadAsset(b.dataset.downloadUrl,b.dataset.downloadName||"aplikasi.apk");});
  $("searchInput").addEventListener("input",e=>{state.query=e.target.value;$("clearSearch").hidden=!state.query;state.visible=12;render();});
  $("clearSearch").addEventListener("click",()=>{$("searchInput").value="";state.query="";$("clearSearch").hidden=true;render();});
  $("categoryChips").addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(!b)return;state.category=b.dataset.category;state.visible=12;document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("active",x===b));render();});
  $("refreshButton").addEventListener("click",()=>{state.apps=[];loadCatalog(true);});
  $("loadMore").addEventListener("click",()=>{state.visible+=12;render();});
  $("backButton").addEventListener("click",()=>{if(state.previousView==="updates")showUpdates();else showHome();});
  $("homeNav").addEventListener("click",showHome);
  $("gamesNav").addEventListener("click",()=>$("categoryChips").scrollIntoView({behavior:"smooth",block:"center"}));
  $("updatesNav").addEventListener("click",showUpdates);
  $("refreshUpdates").addEventListener("click",()=>{state.apps=[];$("updatesGrid").innerHTML='<div class="loading-state"><span class="loader"></span><p>Memeriksa rilis terbaru…</p></div>';loadCatalog(true).then(renderUpdates);});
  $("updatesGrid").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
  $("profileButton").addEventListener("click",()=>{if(window.AndroidBridge)AndroidBridge.openExternal("https://github.com/"+OWNER);else window.open("https://github.com/"+OWNER);});
  window.iOGetPlayBack=()=>{if(!$("detailView").hidden){$("backButton").click();return true;}if(!$("updatesView").hidden){showHome();return true;}return false;};
  loadCatalog();
})();