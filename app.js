/* iO GetPlay — katalog aplikasi Android dari repositori publik GitHub */
(() => {
  "use strict";
  const OWNER = "andikune-ux";
  const API = "https://api.github.com";
  const $ = (id) => document.getElementById(id);
  const state = { apps: [], filtered: [], category: "Semua", query: "", visible: 12, loading: false };
  const fallbackIcon = (name = "iO") => "data:image/svg+xml;charset=UTF-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="23" fill="#176b49"/><text x="50" y="61" text-anchor="middle" font-family="Arial" font-size="34" font-weight="bold" fill="white">'+String(name).slice(0,2).replace(/[<>&"]/g,"")+'</text></svg>');
  const safe = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const dateLabel = (value) => value ? new Date(value).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}) : "Belum ada rilis";
  function toast(message){ const el=$("toast"); el.textContent=message; el.classList.add("show"); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove("show"),2600); }
  async function api(path){
    const response=await fetch(API+path,{headers:{Accept:"application/vnd.github+json"}});
    if(!response.ok){ if(response.status===403) throw new Error("Batas permintaan GitHub tercapai. Coba lagi beberapa saat."); throw new Error("GitHub API: "+response.status); }
    return response.json();
  }
  function categoryFor(repo){
    const text=[repo.name,repo.description,...(repo.topics||[])].join(" ").toLowerCase();
    if(/media|video|music|camera|gallery|stream|player/.test(text)) return "Media";
    if(/tool|utility|download|device|system|network|cloud/.test(text)) return "Tools";
    if(/office|note|task|productivity|manager|editor/.test(text)) return "Produktivitas";
    return "Lainnya";
  }
  // Proyek aplikasi yang sudah dikenali tetap tampil meski belum punya APK Release.
  const KNOWN_APPS = new Set([
    "nsio","io-tools-dev14","vaira-ai","iocam","iocloud",
    "robot-asisten-io","keyboard-io","iocontroll-tv","io-invitation-studio",
    "memecioapp","masjid.io","rental-io","kiosk---io","h-p-i-o",
    "masjid-by-hercules"
  ]);
  function looksLikeAndroid(repo, releases){
    const assets=(releases||[]).flatMap(r=>r.assets||[]);
    const hasApk=assets.some(a=>/\\.apk$/i.test(a.name));
    const topics=(repo.topics||[]).join(" ").toLowerCase();
    const text=[repo.name,repo.description].join(" ").toLowerCase();
    return hasApk || /android|apk/.test(topics) ||
      KNOWN_APPS.has(repo.name.toLowerCase()) ||
      (/(android|app|mobile)/.test(text) && !repo.archived);
  }
  async function inspectRepo(repo){
    let releases=[];
    try { releases=await api("/repos/"+OWNER+"/"+encodeURIComponent(repo.name)+"/releases?per_page=5"); } catch(_){}
    if(!looksLikeAndroid(repo,releases)) return null;
    const release=releases.find(r=>!r.draft) || null;
    const assets=(release?.assets||[]).filter(a=>/\.apk$/i.test(a.name));
    const iconAsset=(release?.assets||[]).find(a=>/icon|logo|\.png$|\.webp$/i.test(a.name));
    const readmeIcon="https://raw.githubusercontent.com/"+OWNER+"/"+repo.name+"/"+repo.default_branch+"/icon.png";
    return {
      id:repo.id,name:repo.name,description:repo.description||"Aplikasi Android dari GitHub.",url:repo.html_url,
      updated:repo.updated_at,stars:repo.stargazers_count||0,category:categoryFor(repo),
      topics:repo.topics||[],branch:repo.default_branch,release,version:release?.tag_name||"Belum dirilis",
      published:release?.published_at||repo.updated_at,apk:assets[0]||null,assets,
      icon:iconAsset?.browser_download_url||readmeIcon,hasRelease:!!release
    };
  }
  async function loadCatalog(){
    if(state.loading) return;
    state.loading=true; $("appGrid").innerHTML='<div class="loading-state"><span class="loader"></span><p>Memeriksa repositori publik…</p></div>';
    $("appCount").textContent="Memuat…";
    try{
      let repos=[]; for(let page=1;page<=3;page++){ const batch=await api("/users/"+OWNER+"/repos?type=public&sort=updated&per_page=100&page="+page); repos.push(...batch); if(batch.length<100) break; }
      const hints=/android|apk|app|mobile|cloud|camera|gallery|tool|download|player|media|stream|vaira|nsio|io-|iocam|iocloud|memecio|masjid|robot|keyboard|controll|kiosk|invitation|rental|authenticator/i;
      const candidates=repos.filter(r=>!r.fork && !r.archived && hints.test([r.name,r.description,...(r.topics||[])].join(" ")));
      const inspected=[];
      for(let i=0;i<candidates.length;i+=4){ const batch=await Promise.all(candidates.slice(i,i+4).map(inspectRepo)); inspected.push(...batch); }
      state.apps=inspected.filter(Boolean).sort((a,b)=>new Date(b.updated)-new Date(a.updated));
      render();
      if(!state.apps.length) $("appGrid").innerHTML='<div class="empty-state">Belum ada aplikasi Android yang terdeteksi.<br>Tambahkan APK pada GitHub Releases atau topik <b>android</b>/<b>apk</b> di repositori.</div>';
    }catch(error){ $("appGrid").innerHTML='<div class="empty-state">Tidak dapat memuat katalog.<br>'+safe(error.message)+'<br><br><button class="load-more" onclick="location.reload()">Coba lagi</button></div>'; $("appCount").textContent="Tidak tersedia"; }
    finally{state.loading=false;}
  }
  function render(){
    const q=state.query.trim().toLowerCase();
    state.filtered=state.apps.filter(a=>{
      const matchCategory=state.category==="Semua" || a.category===state.category;
      const matchQuery=!q || [a.name,a.description,a.category,...a.topics].join(" ").toLowerCase().includes(q);
      return matchCategory&&matchQuery;
    });
    $("appCount").textContent=state.filtered.length+" aplikasi";
    $("listHeading").textContent=state.query?"Hasil pencarian":state.category==="Semua"?"Aplikasi untuk Anda":state.category;
    const featured=state.filtered[0]||state.apps[0];
    $("featured").className="featured-card";
    $("featured").innerHTML=featured?'<img class="featured-icon" src="'+safe(featured.icon)+'" onerror="this.src=\''+fallbackIcon(featured.name)+'\'" alt=""><div class="featured-info"><p class="eyebrow">TERBARU DI KATALOG</p><h3>'+safe(featured.name)+'</h3><p>'+safe(featured.description)+'</p><button class="featured-open" data-open="'+featured.id+'">Lihat aplikasi</button></div>':'<div class="featured-info"><h3>Selamat datang di iO GetPlay</h3><p>Katalog aplikasi Android dari GitHub.</p></div>';
    const shown=state.filtered.slice(0,state.visible);
    $("appGrid").innerHTML=shown.length?shown.map(a=>'<button class="app-card" data-open="'+a.id+'"><img class="app-icon" src="'+safe(a.icon)+'" onerror="this.src=\''+fallbackIcon(a.name)+'\'" alt=""><span class="app-meta"><span class="app-name">'+safe(a.name)+'</span><span class="app-description">'+safe(a.description)+'</span><span class="app-sub">'+safe(a.category)+' · '+safe(a.version)+'</span></span></button>').join(""):'<div class="empty-state">Tidak ada aplikasi yang cocok dengan pencarian ini.</div>';
    $("loadMore").hidden=state.filtered.length<=state.visible;
  }
  function openDetail(id){
    const app=state.apps.find(a=>String(a.id)===String(id)); if(!app)return;
    $("homeView").hidden=true; $("detailView").hidden=false; window.scrollTo(0,0);
    const downloads=app.assets.length;
    $("detailContent").innerHTML='<div class="detail-hero"><img class="detail-icon" src="'+safe(app.icon)+'" onerror="this.src=\''+fallbackIcon(app.name)+'\'" alt=""><div><h1 class="detail-title">'+safe(app.name)+'</h1><p class="detail-owner">'+OWNER+'</p><div class="detail-stats">'+safe(app.version)+' · '+downloads+' file rilis · '+app.stars+' ★</div></div></div>'+(app.apk?'<a class="install-button" href="'+safe(app.apk.browser_download_url)+'" target="_blank" rel="noopener">Download APK ↓</a>':'<a class="install-button" href="'+safe(app.url+'/releases')+'" target="_blank" rel="noopener">Lihat rilis GitHub ↗</a>')+'<section class="detail-section"><h3>Tentang aplikasi ini</h3><p>'+safe(app.description)+'</p></section><section class="detail-section"><h3>Informasi</h3><p>Kategori: '+safe(app.category)+'\nVersi: '+safe(app.version)+'\nDiperbarui: '+dateLabel(app.published)+'\nRepositori: '+safe(app.name)+'</p><p style="margin-top:12px"><a href="'+safe(app.url)+'" target="_blank" rel="noopener" style="color:#176b49">Buka repositori GitHub ↗</a></p></section><section class="detail-section"><h3>File rilis</h3>'+ (app.assets.length?app.assets.map(x=>'<div class="release-row"><span>'+safe(x.name)+'<br><small>'+Math.max(1,Math.round(x.size/1024/1024*10)/10)+' MB</small></span><a href="'+safe(x.browser_download_url)+'" target="_blank" rel="noopener">Download ↓</a></div>').join(""):'<p>Belum ada file pada GitHub Releases.</p>')+'</section>';
  }
  $("appGrid").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
  $("featured").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
  $("searchInput").addEventListener("input",e=>{state.query=e.target.value;$("clearSearch").hidden=!state.query;state.visible=12;render();});
  $("clearSearch").addEventListener("click",()=>{$("searchInput").value="";state.query="";$("clearSearch").hidden=true;render();});
  $("categoryChips").addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(!b)return;state.category=b.dataset.category;state.visible=12;document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("active",x===b));render();});
  $("refreshButton").addEventListener("click",()=>{state.apps=[];loadCatalog();});
  $("loadMore").addEventListener("click",()=>{state.visible+=12;render();});
  $("backButton").addEventListener("click",()=>{$("detailView").hidden=true;$("homeView").hidden=false;window.scrollTo(0,0);});
  $("homeNav").addEventListener("click",()=>{$("detailView").hidden=true;$("homeView").hidden=false;window.scrollTo(0,0);});
  $("gamesNav").addEventListener("click",()=>{$("categoryChips").scrollIntoView({behavior:"smooth",block:"center"});});
  $("updatesNav").addEventListener("click",()=>{state.category="Semua";state.apps.sort((a,b)=>new Date(b.published)-new Date(a.published));render();window.scrollTo({top:document.querySelector(".section").offsetTop-70,behavior:"smooth"});});
  $("profileButton").addEventListener("click",()=>window.open("https://github.com/"+OWNER,"_blank","noopener"));
  loadCatalog();
})();