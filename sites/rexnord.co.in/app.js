/* ============================================================
   REXNORD IN INDIA — core  (window.RX)
   theme · data (with accuracy guard) · search engine · omnibar · results table
   RFQ drawer (list, BOM paste/import, honest send) · compare · units · shell
   Set window.PAGE before loading.
   ============================================================ */
(function(){
  'use strict';
  var W=window, D=document, RX=W.RX={};
  var QEP='https://script.google.com/macros/s/AKfycbxtmPhlVtWmZYVphiwY6jYLFf0z3KnPXJ957dzQc2eYGKoAWr3lxo2DzBtU2rjC_hbtmg/exec';
  /* The public address of this website. Used for canonical tags, share links and tools/sitemap.js. Change it in ONE place. */
  var SITE_URL='https://rexnord.co.in';
  RX.SITE_URL=SITE_URL;
  /* Official logo: save the approved Regal Rexnord artwork as images/brand/rexnord-logo.svg (or .png) and put its path here.
     While empty, the "R" mark is shown. The same file is used in the nav, the menu, the footer and the browser-tab icon. */
  var LOGO='';
  RX.LOGO=LOGO;
  var PHONE='+91 22 40900014', PHONE_HREF='tel:+912240900014', MAIL='mail@rexnord.co.in';
  var TOTALS={parts:30154,xref:12416,catalogs:321,brands:17};RX.TOTALS=TOTALS; /* static fallbacks only — pages show live counts */

  /* ---------- retire the old site's caching service worker ---------- */
  if('serviceWorker' in navigator){try{navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.unregister()})});if(W.caches)caches.keys().then(function(ks){ks.forEach(function(k){caches.delete(k)})})}catch(e){}}

  /* ---------- canonical URL ---------- */
  (function(){try{var u=new URL(location.href),p=u.pathname.replace(/\/index\.html$/,'/'),keep=['pn','cat','q'],q='';
    for(var i=0;i<keep.length;i++){var v=u.searchParams.get(keep[i]);if(v){q='?'+keep[i]+'='+encodeURIComponent(v);break}}
    var l=D.querySelector('link[rel=canonical]')||D.head.appendChild(D.createElement('link'));l.rel='canonical';l.href=SITE_URL+p+q}catch(e){}})();

  /* ---------- utils ---------- */
  var esc=RX.esc=function(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')};
  var norm=RX.norm=function(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'')};
  RX.num=function(v){var n=parseFloat(v);return isFinite(n)&&n>0?n:null};
  RX.fmt=function(n){return Number(n).toLocaleString('en-IN')};
  /* data-aware: a dash or an empty value is "unknown" and is never shown as a value */
  RX.clean=function(v){v=String(v==null?'':v).trim();return/^[-—–]?\s*(mm|in|kg|rpm)?$/i.test(v)?'':v};
  RX.ed1=function(a,b){if(a===b)return true;var la=a.length,lb=b.length;if(Math.abs(la-lb)>1)return false;var i=0,j=0,e=0;
    while(i<la&&j<lb){if(a[i]===b[j]){i++;j++;continue}if(++e>1)return false;if(la>lb)i++;else if(lb>la)j++;else{i++;j++}}return e+(la-i)+(lb-j)<=1};
  RX.core=function(n){var m=n.match(/^(.*?\d{3,})(zz|2rs|rs|c3|c4|ek|k30|nr|k|n|m|j)?$/);return(m&&m[1].length>=4)?m[1]:n};
  function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||'null');localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}}
  function I(p,w){return'<svg class="ic" viewBox="0 0 24 24"'+(w?' style="width:'+w+'px;height:'+w+'px"':'')+'>'+p+'</svg>'}
  RX.icon=I;
  var IC={search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>',xref:'<path d="M7 8l-4 4 4 4M17 8l4 4-4 4M3 12h18"/>',book:'<path d="M4 19.5A2.5 2.5 0 016.5 17H20 M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/>',file:'<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z M14 2v6h6"/>',phone:'<path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',moon:'<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',x:'<path d="M18 6L6 18M6 6l12 12"/>',cmp:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>',hist:'<path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',mail:'<path d="M4 4h16c1 0 2 1 2 2v12c0 1-1 2-2 2H4c-1 0-2-1-2-2V6c0-1 1-2 2-2z M22 6l-10 7L2 6"/>',check:'<path d="M20 6L9 17l-5-5"/>',badge:'<path d="M12 2l8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/>',warn:'<path d="M12 2l10 20H2z M12 9v4M12 17h.01"/>',home:'<path d="M3 12L12 3l9 9M5 10v10h14V10"/>',grid:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',dl:'<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>',ext:'<path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/>',print:'<path d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6z"/>',bear:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',chain:'<circle cx="7" cy="12" r="4"/><circle cx="17" cy="12" r="4"/>',motor:'<rect x="5" y="7" width="12" height="10" rx="2"/><path d="M17 10h3v4h-3"/>',zap:'<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>',heart:'<path d="M12 20 4.7 12.9a4.4 4.4 0 016.2-6.3L12 7.7l1.1-1.1a4.4 4.4 0 016.2 6.3Z"/>',chev:'<path d="m6 9 6 6 6-6"/>',link:'<path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/>'};
  RX.IC=IC;

  /* ---------- theme: saved choice, else the system setting ---------- */
  var th=null;try{th=localStorage.getItem('rx_theme')}catch(e){}
  if(th!=='dark'&&th!=='light')th=(W.matchMedia&&W.matchMedia('(prefers-color-scheme: light)').matches)?'light':'dark';
  D.documentElement.setAttribute('data-theme',th);
  RX.theme=function(){return D.documentElement.getAttribute('data-theme')};
  RX.setTheme=function(t){D.documentElement.setAttribute('data-theme',t);try{localStorage.setItem('rx_theme',t)}catch(e){}D.dispatchEvent(new CustomEvent('rx-theme'))};

  /* ---------- data ---------- */
  var P=null,X=null,S=null,M=null;
  /* DATA GUARD (accuracy): PDF extraction left two kinds of bad part numbers in the catalog — see data/data-quality-report.json */
  RX.cleanPN=function(pn){return String(pn||'').replace(/[Δ◆●■▲□◊♦“”‘’*]/g,'').replace(/\.+$/,'').replace(/\s+/g,' ').trim()};
  RX.isArtifact=function(pn){var raw=String(pn||'');if(/[’']s$/.test(raw))return true;var c=RX.cleanPN(raw);
    /* NOTE: "101423.00" IS a real LEESON part-number format — never treat a trailing ".NN" as a measurement. */
    return !c||/[^\x20-\x7E]/.test(c)||/^[^A-Za-z0-9]/.test(c)||/(°|±|\d\s*mm\b|\bmm\b|\blbs?\b|\bin\.|\bto\b)/.test(c)||/^0\.\d/.test(c)||(/\)/.test(c)&&!/\([^()]*\)/.test(c))
      ||/[=<>]/.test(c)||/^1-8\d\d-/.test(c)||/^\d+(\/\d+)?(-\d+)?(NC|NF|UNC|UNF)$/.test(c)||/^\d+(\.\d+)?x10\^?\d+$/i.test(c)||/-[a-z]$/.test(c)||/ \/ /.test(c)};
  /* The site loads the NORMALIZED catalog (tools/normalize.js): data/catalog/index.json + one chunk per product line.
     Rows carry parsed bore_mm / bore_in and a clean search key. Falls back to the raw data/parts.json if the index is missing. */
  function fromRow(r){return{partNumber:r.pn,type:r.t||'',brand:r.b||'',category:r.c||'',maxBore:r.bm!=null?String(r.bm):'',weight:r.w!=null?String(r.w):'',catalogPdf:r.pdf||'',_raw:r.r||null,bore_mm:r.bm,bore_in:r.bi,bore_n:r.bn||'mm',bore_f:r.bf||'',od_mm:r.om!=null?r.om:null,od_in:r.oi!=null?r.oi:null,od_n:r.on||'mm',od_f:r.of||'',od_src:r.os||'',_cp:r.cp,_tk:r.tk||'',_si:r.s!=null?r.s:null,_pg:r.g||0,_label:!!r.u}}
  /* size label (tools/check_parts.py): the code is not printed in its catalogue — a size or family label such as "CF-A-16-Type0".
     Shown honestly as a catalogue reference; the buyer gets the exact order code with the quote. */
  RX.LABEL_NOTE='Catalogue reference, not an order code — this exact code is not printed in the catalogue. We confirm the Regal Rexnord part number with your quote.';
  RX.labelTag=function(p){return p&&p._label?'<span class="ulab" title="'+RX.LABEL_NOTE+'">Confirm code</span>':''};
  /* ROW guard (accuracy): rows that are not parts although the part number looks valid.
     • Rollway flyer 10500E: the extraction read the LIMITING-SPEED column ("rpm 6300", 5800 … 1000) as part numbers;
       those rows carry another bearing's dimensions. 2026-10-10: all 21 rows from that flyer are this artifact.
     • Any number that starts with a unit word (rpm, psi, lbs, kg) is a column header, not a part. */
  RX.isArtifactRow=function(p){var pn=String((p&&p.partNumber)||'').trim();if(RX.isArtifact(pn))return true;if(/^(rpm|psi|lbs?|kgs?)\b/i.test(pn))return true;
    if(/10500E\.pdf$/i.test((p&&p.catalogPdf)||'')&&/^(rpm\s*)?\d{3,4}$/i.test(pn))return true;return false};
  /* the small catalogue summary (counts, sources, pictures — 19 KB) on its own, so a page that only shows counts never
     downloads the 29,760 parts */
  /* 3D (js/rx3d.js): fetched only when a page actually shows a model, with the same version tag as app.js */
  var AV=((D.currentScript&&D.currentScript.src)||'').split('v=')[1]||'',L3=null;
  RX.load3d=function(){return L3||(L3=new Promise(function(ok,no){if(W.RX3D)return ok(W.RX3D);var s=D.createElement('script');s.src='/js/rx3d.js?v='+AV;s.onload=function(){ok(W.RX3D)};s.onerror=function(){L3=null;no()};D.head.appendChild(s)}))};
  /* quote sent: a small bearing assembles itself above the tick (a 3D flourish only; the tick and text carry the message) */
  RX.doneBearing=function(box){if(!box||!RX.can3d())return;var holder=box.closest('[data-rfq-panel]')||box;RX.load3d().then(function(R3){if(box.hidden)return;var h=box.querySelector('.done3d');if(!h){h=D.createElement('div');h.className='done3d';box.insertBefore(h,box.firstChild)}
    if(holder._d3)holder._d3.destroy();holder._d3=R3.turntable(h,{model:R3.bearing({d:25,D:52,B:15,kind:'ball',shields:true}),intro:'build',view:[-.7,-.4]})}).catch(function(){})};
  RX.can3d=function(){try{var c=D.createElement('canvas');return!!(W.WebGLRenderingContext&&(c.getContext('webgl')||c.getContext('experimental-webgl')))}catch(e){return false}};
  /* a bearing's own catalogue sizes for a true-size model: bore and outside diameter from the normalized catalogue (unit already
     decided there), width only from a width line whose unit is stated ("Width B (mm)", "15 mm", inch + mm pairs). Anything
     missing or implausible → null, and no true-size model is drawn. */
  RX.dims3d=function(p){if(!p||p.category!=='Bearings'||p.bore_mm==null||p.od_mm==null)return null;var sp=RX.specOf(p.partNumber)||{},B=null,k,m;
    for(k in sp){var kl=k.toLowerCase(),v=String(sp[k]).replace(',','.').trim();if(!/width/.test(kl)||/bore|internal|roller|housing|flange|groove|slot|cage|base/.test(kl))continue;
      if(/inch\s*mm/.test(kl)&&(m=v.match(/^(\d*\.?\d+)\s+(\d*\.?\d+)$/))){B=+m[2];break}
      if((m=v.match(/^(\d*\.?\d+)\s*mm$/))||(/\(mm\)|\bmm\b/.test(kl)&&(m=v.match(/^(\d*\.?\d+)$/)))){B=+m[1];break}
      if((m=v.match(/^(\d*\.?\d+)\s*(in|")$/))){B=+m[1]*25.4;break}}
    var d=+p.bore_mm,Dd=+p.od_mm;if(!B||!(Dd>d)||d<=0||B<=0||B>Dd*1.5||Dd-d<Dd*.04)return null;return{d:d,D:Dd,B:B}};
  var IX=null;RX.index=function(){return IX||(IX=fetch('data/catalog/index.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(idx){RX.INDEX=idx;return idx}))};
  RX.parts=function(){if(P)return P;
    return P=RX.index().then(function(idx){
      return Promise.all(idx.categories.map(function(c){return fetch(c.file+(idx.build?'?b='+idx.build:'')).then(function(r){return r.json()})})).then(function(chunks){var all=[];chunks.forEach(function(ch){ch.forEach(function(r){all.push(fromRow(r))})});
        RX.QUARANTINED=idx.quarantined;RX.RECOVERED=idx.recovered;RX.PARTS=all;precompute();return all})})
    .catch(function(){return fetch('data/parts.json').then(function(r){return r.json()}).then(function(d){var seen={},clean=[],q=0,fixed=0;
      d.forEach(function(p){if(RX.isArtifactRow(p)){q++;return}var c=RX.cleanPN(p.partNumber);if(c!==p.partNumber){p._raw=p.partNumber;p.partNumber=c;fixed++}if(seen[c])return;seen[c]=1;clean.push(p)});
      RX.QUARANTINED=q;RX.RECOVERED=fixed;RX.PARTS=clean;precompute();return clean})})};
  RX.xref=function(){if(X)return X;
    return X=fetch('data/interchange.json').then(function(r){return r.ok?r.json():[]}).catch(function(){return[]}).then(function(list){var idx={},rev={},byT={},brands={};
      list.forEach(function(e){var k=norm(e.competitorPN);(idx[k]=idx[k]||[]).push(e);rev[norm(e.rexnordPN)]=1;(byT[norm(e.rexnordPN)]=byT[norm(e.rexnordPN)]||[]).push(e);if(e.brand){BRANDS[norm(e.brand)]=1;brands[e.brand]=(brands[e.brand]||0)+1}});
      RX.XREF=idx;RX.XREF_REV=rev;RX.XREF_BY_TARGET=byT;RX.XREF_LIST=list;RX.XREF_BRANDS=brands;return idx})};
  RX.specs=function(){if(S)return S;return S=fetch('/data/specs.json').then(function(r){return r.ok?r.json():{}}).catch(function(){return{}}).then(function(s){var o=RX.SPECS||{};for(var k in o)if(!(k in s))s[k]=o[k];RX.SPECS=s;return s})};
  RX.manifest=function(){if(M)return M;return M=fetch('catalogs.json').then(function(r){return r.ok?r.json():{}}).catch(function(){return{}}).then(function(m){var map={},list=[];
    Object.keys(m).forEach(function(c){(m[c]||[]).forEach(function(it){var o={file:it.file,title:it.title,cat:c,mb:it.sizeMB||0};list.push(o);map[norm(it.file.split('/').pop().replace(/\.pdf$/i,''))]=o})});RX.MAN=map;RX.CATALOGS=list;return map})};
  RX.specEntry=function(pn){if(!RX.SPECS)return null;if(RX.SPECS[pn])return RX.SPECS[pn];var p=RX.find?RX.find(pn):null;return(p&&p._raw&&RX.SPECS[p._raw])||null};
  RX.specOf=function(pn){var e=RX.specEntry(pn);return e&&e.specs||null};
  RX.pick=function(sp,keys){if(!sp)return'';for(var k in sp){var kl=k.toLowerCase();for(var i=0;i<keys.length;i++){if(kl===keys[i]||kl.indexOf(keys[i])>-1){var v=RX.clean(sp[k]);if(v&&v.indexOf('|')<0)return v}}}return''};
  /* only real key/value specs: skip table-extraction artifacts ("1.5 | PN | 1"), notes and long prose */
  /* "Mounting Dimension X" values arrived from the engineering database with "in" attached to EVERY value, whatever the
     catalog's unit (Rollway 6206: "36.10 in" is its 36.10 mm shoulder diameter). Keep the number; decide the unit only from
     evidence — the value must sit in a physically sensible range of the part's own OD (or bore) in that unit. Otherwise
     the unit is shown as not stated. Never rescale. */
  function mountUnit(p,k,v){if(!/^mounting dimension/i.test(k))return v;var m=String(v).trim().match(/^(\d+(?:\.\d+)?)\s*in$/);if(!m)return v;var n=+m[1];
    if(p&&p.od_mm!=null){if(n>=.1*p.od_mm&&n<=1.7*p.od_mm)return m[1]+' mm';if(n>=.1*p.od_in&&n<=1.7*p.od_in)return m[1]+' in'}
    else if(p&&p.bore_mm!=null){if(n>=.8*p.bore_mm&&n<=4*p.bore_mm)return m[1]+' mm';if(n>=.8*p.bore_in&&n<=4*p.bore_in)return m[1]+' in'}
    return m[1]+' · unit not stated'}
  RX.mountUnit=mountUnit;
  var PRIM=[[/^(bore( diameter)?( d)?( \(mm\))?|d|dimensions d)$|bore diameter/i,0],[/outer dia|outside dia|^d$|\bo\.?d\.?\b|roller dia/i,1],[/^width|^b$|^w$|overall width/i,2]];
  function prim(k){for(var i=0;i<PRIM.length;i++)if(PRIM[i][0].test(k))return PRIM[i][1];return 9}
  /* a value made of 3+ loose numbers (a table row read as one cell: "0.67 8.04 12.06 24.12 in-lb"), or a key carrying two
     numbers ("R 3,0 3,0 7,9"), cannot be matched to one size — dropped, never guessed. Inch + mm pairs ("5 7/8 149.2"),
     ranges and comma lists ("1/2, 5/8, 3/4") stay. */
  function mashed(k,v){if((String(k).match(/(^|\s)\d*[.,]?\d+(?=\s|$)/g)||[]).length>=2)return true;var s=String(v).replace(/\s+/g,' ').trim();
    if(!/^[\d.,\-–\/\s�]+(\s*[A-Za-z][A-Za-z\-²³]{0,5})?$/.test(s)||/^[^ ]+(, [^ ]+)+$/.test(s))return false;
    s=s.replace(/\s*[A-Za-z][A-Za-z\-²³]{0,5}$/,'').replace(/\s*[-–�]\s*/g,'–').replace(/(\d) (\d+\/\d+)/g,'$1+$2');
    return s.split(' ').filter(function(t){return/\d/.test(t)}).length>=3}
  RX.mashed=mashed;
  /* Rexnord bearing catalogue BR101-100EN: the extraction read "Shaft Diameter", "H" and "L" from neighbouring columns
     (checked 2026-12-02: 623 of 1,514 H values are above 40 in; MPCL216N got its size code 206 as H, 22213LBC3 its own number).
     Those three lines are not shown for that catalogue; the catalogue page link stays. */
  function shifted(p,k){return!!(p&&/BR101-100EN\.pdf$/i.test(p.catalogPdf||'')&&/^(H|L|Shaft Diameter) \(in\)$/.test(k))}
  RX.specRows=function(pn){var sp=RX.specOf(pn),p=RX.find?RX.find(pn):null,out=[],seen={};
    if(sp)for(var k in sp){var v=RX.clean(sp[k]);if(!v||v.length>60||k.length>40||v.indexOf('|')>=0||/note|remark|description|comment/i.test(k)||mashed(k,v)||shifted(p,k))continue;v=mountUnit(p,k,v);
      /* sanity guard (bearings): an imperial value above 60" from an inch-unit field is treated as unit-unknown, never rescaled.
         Real large bearings (NU 29/1180: 1180 mm bore, 1540 mm OD) are metric-native and unaffected. */
      var big=p&&p.category==='Bearings'&&String(v).match(/^(\d+(?:\.\d+)?)\s*(?:in|")$/);if(big&&+big[1]>60)v=big[1]+' · unit not stated';
      out.push([k,v]);seen[prim(k)]=1}
    /* parsed size from the normalized catalog when the spec table lacks it (e.g. McGill roller OD from the part number) */
    if(p&&p.bore_mm!=null&&!seen[0])out.push(['Bore',p.bore_n==='in'?(p.bore_f||p.bore_in+' in'):p.bore_mm+' mm']);
    if(p&&p.od_mm!=null&&!seen[1])out.push([p.od_src==='pn'?'Roller OD (from part number)':'Outside diameter',p.od_n==='in'?(p.od_f||p.od_in+' in'):p.od_mm+' mm']);
    out.forEach(function(r,i){r.i=i});out.sort(function(a,b){return(prim(a[0])-prim(b[0]))||(a.i-b.i)});
    return out.slice(0,18)};
  RX.specNotes=function(pn){var sp=RX.specOf(pn);if(!sp)return[];var o=[];for(var k in sp){var v=String(sp[k]||'').trim();if(v&&v!=='-'&&k.length<=40&&(/note|remark|description|comment/i.test(k)||v.length>80)&&v.indexOf('|')<0&&v.length>=30&&/[a-z]{3,}\s+[a-z]{3,}/i.test(v))o.push(v)}return o};
  /* PROVENANCE — never construct a path. Resolve the spec's catalog TITLE against the real PDF manifest; else the part's own PDF; else nothing. */
  RX.source=function(pn){var p0=RX.find?RX.find(pn):null,r0=p0&&RX.src?RX.src(p0):null;if(r0)return r0;var e=RX.specEntry(pn)||{},t=String(e.catalog||'').replace(/\s*\(page\s*\d+\)\s*/i,'').replace(/\.pdf$/i,'').trim();var c=t&&RX.MAN&&RX.MAN[norm(t)];
    if(c)return{title:c.title,file:c.file,url:c.file+(e.page?'#page='+e.page:''),page:e.page||null};var p=RX.find?RX.find(pn):null;
    if(p&&p.catalogPdf)return{title:p.catalogPdf.split('/').pop().replace(/\.pdf$/i,''),file:p.catalogPdf,url:p.catalogPdf,page:null};return null};
  /* one part without the catalogue: its bundle (tools/normalize.js → data/catalog/p/xx.json) carries the row, specs, related
     parts and cross-references. Used by the part page; RX.find also looks here. */
  RX.ONE={};RX.one=function(pn){var k=norm(pn);if(!k)return Promise.resolve(null);var h=2166136261;for(var i=0;i<k.length;i++){h^=k.charCodeAt(i);h=Math.imul(h,16777619)}h=((h>>>0)&255).toString(16);if(h.length<2)h='0'+h;
    return RX.index().then(function(ix){return fetch('/data/catalog/p/'+h+'.json?b='+(ix.build||'')).then(function(r){if(!r.ok)throw 0;return r.json()})}).then(function(b){var list=b[k];if(!list||!list.length)return null;
      var rec=list.filter(function(x){return x.row.pn===pn})[0]||list[0],p=fromRow(rec.row);p._n=k;p._c=RX.core(k);p._rel=rec.rel||[];p._x=(rec.x||[]).map(function(x){return{brand:x[0],competitorPN:x[1],rexnordPN:p.partNumber}});
      RX.ONE[k]=p;RX.SPECS=RX.SPECS||{};if(rec.e){RX.SPECS[p.partNumber]=rec.e;if(p._raw)RX.SPECS[p._raw]=rec.e}if(p._x.length){RX.XREF_REV=RX.XREF_REV||{};RX.XREF_REV[k]=1}return p}).catch(function(){return null})};
  RX.find=function(pn){var a=RX.PARTS||[];for(var i=0;i<a.length;i++)if(a[i].partNumber===pn)return a[i];var n=norm(pn);if(!n)return null;for(var j=0;j<a.length;j++)if((a[j]._n||norm(a[j].partNumber))===n)return a[j];return RX.ONE[n]||null};
  RX.countBy=function(){var by={};(RX.PARTS||[]).forEach(function(p){by[p.category]=(by[p.category]||0)+1});return by};
  RX.brandCounts=function(){var by={};(RX.PARTS||[]).forEach(function(p){if(p.brand)by[p.brand]=(by[p.brand]||0)+1});return by};
  RX.hasXref=function(p){return!!(RX.XREF_REV&&RX.XREF_REV[p._n||norm(p.partNumber)])};
  /* bore: parsed values from the normalized catalog (explicit units only); dual display "25 mm / 0.984 in" */
  RX.bore=function(p){if(p.bore_mm!=null)return(RX.unit()==='in'?(p.bore_in+' in'):(p.bore_mm+' mm'));var b=RX.clean(RX.pick(RX.specOf(p.partNumber),['bore diameter','bore d']));if(b)return b;var m=RX.clean(p.maxBore);return/^\d+(\.\d+)?$/.test(m)?m+' mm':m};
  /* dimension text: the catalog's own unit first ('2-1/2" (63.5 mm)' for inch parts, '25 mm (0.984")' for metric);
     the mm|inch toggle can force either. Fractions stay as printed on the drawing. */
  function dimHTML(mm,inch,native,frac){if(mm==null)return'';var u=store('rx_unit');var first=u==='in'||u==='mm'?u:native;
    var inTxt=frac||(inch+'"'),mmTxt=(Math.round(mm*10)/10)+' mm';return first==='in'?'<b>'+esc(inTxt)+'</b> <span class="conv">('+mmTxt+')</span>':'<b>'+mmTxt+'</b> <span class="conv">('+esc(inTxt)+')</span>'}
  RX.dimHTML=dimHTML;
  RX.boreDual=function(p){return p.bore_mm==null?'':dimHTML(p.bore_mm,p.bore_in,p.bore_n,p.bore_f)};
  RX.odDual=function(p){return p.od_mm==null?'':dimHTML(p.od_mm,p.od_in,p.od_n,p.od_f)};
  /* the one dimension a buyer checks first: bore if known, else outside diameter (cam followers, rollers) */
  RX.keyDim=function(p){if(p.bore_mm!=null)return{k:'Bore',h:RX.boreDual(p),mm:p.bore_mm};if(p.od_mm!=null)return{k:'OD',h:RX.odDual(p),mm:p.od_mm,src:p.od_src};return null};

  var BRANDS={},VOCAB=[],TYPES={};
  ['skf','fag','nsk','ntn','timken','koyo','nachi','dodge','lovejoy','alliance','fafnir','browning','jones'].forEach(function(b){BRANDS[b]=1});
  function precompute(){var vocab={};RX.PARTS.forEach(function(p){p._n=norm(p.partNumber);p._c=RX.core(p._n);p._t=(p.type||'').toLowerCase();p._s=p._n+' '+p._t+' '+(p.brand||'').toLowerCase();
      if(p.brand)BRANDS[norm(p.brand)]=1;(TYPES[p.category]=TYPES[p.category]||{})[p.type]=1;p._t.split(/[^a-z]+/).forEach(function(w){if(w.length>=4)vocab[w]=1})});
    ['bearings','couplings','chains','motors','bearing','coupling','chain','motor'].forEach(function(w){vocab[w]=1});VOCAB=Object.keys(vocab)}
  RX.types=function(cat){var src=cat?[cat]:Object.keys(TYPES),set={};src.forEach(function(c){Object.keys(TYPES[c]||{}).forEach(function(t){if(t)set[t]=1})});return Object.keys(set).sort()};
  RX.brands=function(){var s={};(RX.PARTS||[]).forEach(function(p){if(p.brand)s[p.brand]=1});return Object.keys(s).sort()};
  RX.stripBrand=function(q){return String(q||'').replace(/^(skf|ntn|fag|nsk|timken|dodge|lovejoy|alliance|fafnir|browning|jones|koyo|nachi)\s+/i,'').trim()};

  /* ---------- search engine (tiers: 0 exact · 1 normalized · 2 verified xref · 3 PN prefix · 4 description prefix · 5 standard-number · 6 substring · 7 fuzzy) ---------- */
  RX.search=function(o){var s=(o.q||'').trim(),sl=s.toLowerCase(),sn=norm(s),sc=RX.core(sn),cf=o.cat||'',bf=o.brand||'',tf=o.type||'',sn2='',c2='',w=sl.split(/\s+/);
    if(w.length>=2){var b1=w[0].replace(/[^a-z0-9]/g,''),b2=(w[0]+w[1]).replace(/[^a-z0-9]/g,'');var rest=BRANDS[b2]&&w.length>=3?w.slice(2).join(' '):BRANDS[b1]?w.slice(1).join(' '):'';if(rest&&norm(rest).length>=3){sn2=norm(rest);c2=RX.core(sn2)}}
    var xh=(sn&&RX.XREF&&RX.XREF[sn])?RX.XREF[sn]:(sn2&&RX.XREF&&RX.XREF[sn2])?RX.XREF[sn2]:null;var xs={};if(xh)xh.forEach(function(e){xs[norm(e.rexnordPN)]=1});
    var out=[],A=RX.PARTS||[],bs=null;if(o.brands&&o.brands.length){bs={};o.brands.forEach(function(b){bs[b]=1})}
    var bmin=o.bmin!=null&&o.bmin!==''?+o.bmin:null,bmax=o.bmax!=null&&o.bmax!==''?+o.bmax:null;
    for(var i=0;i<A.length;i++){var p=A[i];if(cf&&p.category!==cf)continue;if(bf&&p.brand!==bf)continue;if(bs&&!bs[p.brand])continue;if(tf&&p.type!==tf)continue;
      if(bmin!=null||bmax!=null){if(p.bore_mm==null)continue;if(bmin!=null&&p.bore_mm<bmin)continue;if(bmax!=null&&p.bore_mm>bmax)continue}
      if(!sn&&!sl){p._r=9;out.push(p);continue}var t=-1;
      if(p.partNumber===s)t=0;else if(p._n===sn||(sn2&&p._n===sn2))t=1;else if(xs[p._n])t=2;else if((sn&&p._n.indexOf(sn)===0)||(sn2&&p._n.indexOf(sn2)===0))t=3;
      else if(sl.length>=3&&(p._t.indexOf(sl)===0||p._t.indexOf(' '+sl)>=0))t=4;else if((sn.length>=4&&p._c===sc)||(sn2.length>=4&&p._c===c2))t=5;
      else if((sn&&p._n.indexOf(sn)>0)||(sn2&&p._n.indexOf(sn2)>0)||(sl.length>=3&&p._s.indexOf(sl)>=0))t=6;if(t>=0){p._r=t;out.push(p)}}
    if(sn.length>=4&&out.length<10&&!bs&&bmin==null&&bmax==null){for(var j=0;j<A.length&&out.length<60;j++){var q=A[j];if(cf&&q.category!==cf)continue;if(bf&&q.brand!==bf)continue;if(tf&&q.type!==tf)continue;if(out.indexOf(q)>=0)continue;
      if(RX.ed1(sn,q._n)||(q._n.length>sn.length&&RX.ed1(sn,q._n.slice(0,sn.length)))){q._r=7;out.push(q)}}}
    var dir=o.dir==='desc'?-1:1;
    if(o.sort==='pn')out.sort(function(a,b){return dir*(a.partNumber<b.partNumber?-1:a.partNumber>b.partNumber?1:0)});
    else if(o.sort==='dim'||o.sort==='bore')out.sort(function(a,b){var x=a.bore_mm!=null?a.bore_mm:(a.od_mm!=null?a.od_mm:-1),y=b.bore_mm!=null?b.bore_mm:(b.od_mm!=null?b.od_mm:-1);if(x<0&&y<0)return 0;if(x<0)return 1;if(y<0)return-1;return dir*(x-y)});
    else if(sn||sl)out.sort(function(a,b){var d=a._r-b._r;if(d)return d;var ja=/^[a-z0-9]/.test(a._n)?0:1,jb=/^[a-z0-9]/.test(b._n)?0:1;if(ja!==jb)return ja-jb;if(a._r<=3)return(a._n.length-b._n.length)||(a.partNumber<b.partNumber?-1:1);return a.partNumber<b.partNumber?-1:1});
    return{rows:out,xhits:xh}};
  RX.wordFix=function(s,count){if(count>=5||!/^[a-z\s]{4,}$/i.test(s))return null;var ws=s.toLowerCase().split(/\s+/),fx=[],ch=false;
    ws.forEach(function(w){if(w.length<4||VOCAB.indexOf(w)>=0){fx.push(w);return}var hit=null;for(var v=0;v<VOCAB.length;v++){if(RX.ed1(w,VOCAB[v])){hit=VOCAB[v];break}}if(hit){fx.push(hit);ch=true}else fx.push(w)});return ch?fx.join(' '):null};
  RX.didYouMean=function(sn){if(sn.length<4)return[];var h=[],seen={};for(var i=0;i<RX.PARTS.length&&h.length<3;i++){var p=RX.PARTS[i];if(RX.ed1(sn,p._n)&&!seen[p._n]){seen[p._n]=1;h.push(p.partNumber)}}return h};
  /* autocomplete: parts (prefix first) + verified xref + catalog PDFs by title */
  RX.suggest=function(v){var vs=RX.stripBrand(v),vn=norm(vs),st=[],co=[],vl=v.toLowerCase();
    for(var i=0;i<(RX.PARTS||[]).length&&(st.length+co.length)<40;i++){var p=RX.PARTS[i];if(vn&&p._n.indexOf(vn)===0)st.push(p);else if((vn&&p._n.indexOf(vn)>0)||(vl.length>=3&&(p._t+' '+(p.brand||'').toLowerCase()).indexOf(vl)>=0))co.push(p)}
    var parts=st.concat(co).slice(0,5);if(!parts.length&&/^[a-z\s]{4,}$/i.test(v)){var fx=RX.wordFix(v,0);if(fx&&fx!==v.toLowerCase()){var r=RX.suggest(fx);r.corr=fx;return r}}
    var xr=[],seen={};((RX.XREF&&(RX.XREF[vn]||RX.XREF[norm(v)]))||[]).forEach(function(e){var k=e.brand+'|'+e.competitorPN;if(!seen[k]&&xr.length<3){seen[k]=1;xr.push(e)}});
    if(!xr.length&&vn.length>=3&&RX.XREF_LIST){for(var j=0;j<RX.XREF_LIST.length&&xr.length<3;j++){var e2=RX.XREF_LIST[j];if(norm(e2.brand+e2.competitorPN).indexOf(norm(v))===0||norm(e2.competitorPN).indexOf(vn)===0){var k2=e2.brand+'|'+e2.competitorPN;if(!seen[k2]){seen[k2]=1;xr.push(e2)}}}}
    var cats=[];if(vl.length>=3&&RX.CATALOGS){var ws=vl.split(/\s+/);cats=RX.CATALOGS.filter(function(c){var t=(c.title+' '+c.file).toLowerCase();return ws.every(function(w){return t.indexOf(w)>=0})}).slice(0,2)}
    return{parts:parts,xref:xr,cats:cats,corr:null}};
  /* recent searches (this device only) */
  RX.recent=function(){return store('rx_recent')||[]};
  RX.remember=function(q){if(!q)return;store('rx_recent',[q].concat(RX.recent().filter(function(x){return x!==q})).slice(0,6))};

  /* ---------- units ----------
     Conservative: convert only a single plain length. Never torque, ranges, lists or anything ambiguous. */
  RX.unit=function(){return store('rx_unit')==='in'?'in':'mm'};
  RX.setUnit=function(u){store('rx_unit',u==='in'?'in':'mm')};
  RX.units=function(key,val){var k=String(key||'').toLowerCase(),v=String(val||'').trim(),kv=k+' '+v.toLowerCase(),m,n;
    if(/in[\s\-·]?lbs?|lbs?[\s\-·]?in|ft[\s\-·]?lbs?|torque|oz[\s\-·]?in|psi|in\/|per\s*in/.test(kv))return v;
    if(/\d\s*[–—\-]\s*\d|\bto\b|,|\//.test(v.replace(/(\d+)\/(\d+)/,'FRAC')))return v;
    if(RX.unit()==='in'&&(m=v.match(/^(\d+(?:\.\d+)?)\s*mm$/i))){n=+m[1]/25.4;return(Math.round(n*1000)/1000)+' in <span class="conv">('+m[1]+' mm)</span>'}
    var isIn=/\(in\)|\(inch(es)?\)|\binches\b|\binch\b|\bin\b/.test(k)||/(\binches?|\bin|")$/.test(v.toLowerCase());if(!isIn)return v;if(/mm|cm|\bm\b/.test(v.toLowerCase()))return v;
    m=v.match(/^(\d+)?\s*(\d+)\/(\d+)\s*(?:in|inch|inches|")?$/i)||v.match(/^(\d+(?:\.\d+)?)\s*(?:in|inch|inches|")?$/i);n=null;
    if(m&&m.length===4&&m[2]&&m[3]){n=parseFloat(m[1]||0)+parseFloat(m[2])/parseFloat(m[3])}else if(m&&m.length===2){n=parseFloat(m[1])}
    if(n==null||!isFinite(n)||n<=0)return v;var mm=Math.round(n*25.4*10)/10;return v.replace(/\s*(in|inch|inches|")\s*$/i,'')+' in <span class="conv">('+mm+' mm)</span>'};

  /* ---------- motion ---------- */
  RX.countUp=function(el,target,suffix){if(!el)return;if(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=RX.fmt(target)+(suffix||'');return}
    var t0=performance.now(),dur=1000,done=false;(function step(now){if(done)return;var k=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-k,3);el.textContent=RX.fmt(Math.round(target*e))+(suffix||'');if(k<1)requestAnimationFrame(step);else done=true})(t0);
    setTimeout(function(){done=true;el.textContent=RX.fmt(target)+(suffix||'')},dur+80)};
  RX.skeleton=function(n){var h='<div class="skwrap" role="status" aria-label="Loading parts">';for(var i=0;i<(n||4);i++)h+='<div class="skc" aria-hidden="true"><span class="skl" style="width:22px;height:22px;border-radius:6px"></span><span class="skl" style="width:'+(38+i*7%30)+'%"></span><span class="skl" style="width:64px;height:30px;border-radius:999px;justify-self:end"></span><span class="skl sm" style="grid-column:2/4;width:'+(55+i*11%35)+'%"></span></div>';return h+'</div>'};
  RX.toast=function(html){var t=D.getElementById('toast');if(!t){t=D.createElement('div');t.id='toast';t.className='toast-container';t.setAttribute('role','status');t.setAttribute('aria-live','polite');
      /* geometry inline as a safety net: even without the stylesheet it floats bottom-centre, never in the page corner */
      t.style.position='fixed';t.style.left='50%';t.style.bottom='24px';t.style.zIndex='100';D.body.appendChild(t)}
    var dur=/<a /.test(html)?3200:2000;t.innerHTML=html;void t.offsetWidth;t.classList.add('active');clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove('active')},dur)};
  RX.copy=function(text,msg,btn){function ok(){if(btn){if(!btn.hasAttribute('data-orig'))btn.setAttribute('data-orig',btn.innerHTML);btn.classList.add('copied');btn.textContent='✓ Copied!';clearTimeout(btn._c);btn._c=setTimeout(function(){btn.classList.remove('copied');btn.innerHTML=btn.getAttribute('data-orig');btn.removeAttribute('data-orig')},1600)}RX.toast(msg||'Copied')}
    function fail(){RX.toast('Copy not available in this browser — select and copy manually')}
    /* older browsers / blocked Clipboard API: hidden textarea + execCommand */
    function legacy(){try{var t=D.createElement('textarea');t.value=text;t.setAttribute('readonly','');t.style.position='fixed';t.style.top='-1000px';t.style.opacity='0';D.body.appendChild(t);t.select();var r=D.execCommand('copy');t.remove();r?ok():fail()}catch(e){fail()}}
    if(navigator.clipboard&&W.isSecureContext)navigator.clipboard.writeText(text).then(ok,legacy);else legacy()};

  /* ---------- results table: compare · part number · description · brand · category · bore · source · + RFQ ---------- */
  /* row: [select] part number · brand badge · sub-type · bore (mm / in) · catalog ref · + RFQ. On phones the same cells form a 2-line strip. */
  RX.SEL={};
  RX.trow=function(p){var pn=p.partNumber,u='part.html?pn='+encodeURIComponent(pn),inCart=RX.rfq.has(pn),src=RX.src(p)||(RX.MAN?RX.source(pn):null),
      bs=RX.boreDual(p),os=RX.odDual(p),odT=p.od_src==='pn'?' title="Roller OD from the part number (McGill / Rollway nomenclature)"':'',
      b=(bs?'<span class="dk">Bore</span> '+bs:'')+(bs&&os?'<br>':'')+(os?'<span class="dk"'+odT+'>OD</span> '+os:''),
      l2dim=bs?'Bore: '+bs:(os?'OD: '+os:'');
    return'<tr data-href="'+u+'" data-pn="'+esc(pn)+'"'+(RX.SEL[pn]?' class="is-selected"':'')+' title="Open '+esc(pn)+'"><td class="ck np"><input type="checkbox" data-sel="'+esc(pn)+'"'+(RX.SEL[pn]?' checked':'')+' aria-label="Select '+esc(pn)+'"></td>'+
      '<td class="pn"><a href="'+u+'">'+esc(pn)+'</a>'+(RX.hasXref(p)?'<span class="xm" title="Cross-reference available">⇄</span>':'')+RX.labelTag(p)+'</td><td class="br"><span class="chip">'+esc(p.brand||'')+'</span></td><td class="ty" data-l="Type">'+esc(p.type||p.category||'')+'</td>'+
      '<td class="val bo" data-l="Dimensions">'+b+'</td><td class="src"'+(src?' data-l="Ref"':'')+'>'+(src?esc(src.title)+(src.page?' · p.'+src.page:''):'')+'</td>'+
      '<td class="act"><button class="addb rfq-btn'+(inCart?' in is-added':'')+'" data-add="'+esc(pn)+'" aria-label="'+(inCart?'In quote — tap to remove':'Add '+esc(pn)+' to quote')+'">'+(inCart?'✓ In quote':'+ Quote')+'</button></td>'+
      /* phone line 2: type · Bore · catalog ref, as one cell (shown only < 768px) */
      '<td class="l2" aria-hidden="true">'+[esc(p.type||p.category||''),l2dim,src?esc(src.title)+(src.page?' · p.'+src.page:''):''].filter(Boolean).join(' · ')+'</td></tr>'};
  RX.table=function(list,o){o=o||{};var s=o.sort||'',d=o.dir||'asc',th=function(k,l,cls){var on=s===k;return'<th class="'+(cls||'')+(k?' sortable':'')+(on?' on':'')+'"'+(k?' data-sort="'+k+'" aria-sort="'+(on?(d==='asc'?'ascending':'descending'):'none')+'"':'')+'>'+l+(k?'<span class="arr">'+(on?(d==='asc'?' ↑':' ↓'):' ↕')+'</span>':'')+'</th>'};
    return'<div class="tblw"><table class="tbl"><thead><tr><th class="ck np"><input type="checkbox" data-selall aria-label="Select all on this page"></th>'+th('pn','Part number')+th('','Brand')+th('','Type')+th('dim','Dimensions')+th('','Catalog ref')+th('','')+'</tr></thead><tbody>'+list.map(RX.trow).join('')+'</tbody></table></div>'};
  D.addEventListener('click',function(ev){var tr=ev.target.closest('tr[data-href]');if(!tr||ev.target.closest('a,button,input,label'))return;
    var ck=ev.target.closest('td.ck');if(ck){var cb=ck.querySelector('input[type=checkbox]');if(cb){cb.checked=!cb.checked;cb.dispatchEvent(new Event('change',{bubbles:true}))}return}
    location.href=tr.getAttribute('data-href')});
  /* selection → floating action dock (batch add to RFQ, compare up to 3, deselect) */
  function selSync(){var pns=Object.keys(RX.SEL),n=pns.length,dock=D.getElementById('dock');if(!dock)return;dock.classList.toggle('is-visible',n>0);dock.setAttribute('aria-hidden',n?'false':'true');dock.inert=!n;D.body.classList.toggle('has-dock',n>0);
    D.querySelectorAll('tr[data-pn]').forEach(function(r){r.classList.toggle('is-selected',!!RX.SEL[r.getAttribute('data-pn')])});dock.querySelector('[data-dn]').textContent=n;dock.querySelector('[data-dw]').textContent=n===1?'part':'parts';var cb=dock.querySelector('[data-dcmp]');cb.disabled=n<2||n>3;cb.title=n>3?'Compare holds 3 parts':'';
    var all=D.querySelector('[data-selall]');if(all){var rows=D.querySelectorAll('tr[data-pn]'),k=0;rows.forEach(function(r){if(RX.SEL[r.getAttribute('data-pn')])k++});all.checked=rows.length>0&&k===rows.length;all.indeterminate=k>0&&k<rows.length}}
  RX.selSync=selSync;
  D.addEventListener('change',function(ev){var c=ev.target;if(c.hasAttribute('data-sel')){var pn=c.getAttribute('data-sel');if(c.checked)RX.SEL[pn]=1;else delete RX.SEL[pn];selSync()}
    else if(c.hasAttribute('data-selall')){D.querySelectorAll('tr[data-pn]').forEach(function(r){var pn=r.getAttribute('data-pn'),cb=r.querySelector('[data-sel]');if(c.checked)RX.SEL[pn]=1;else delete RX.SEL[pn];if(cb)cb.checked=c.checked});selSync()}});
  D.addEventListener('click',function(ev){var t=ev.target;if(t.closest('[data-daddall]')){var pns=Object.keys(RX.SEL);if(!pns.length)return;pns.forEach(function(pn){RX.rfq.add(pn,1)});RX.toast('Added <b>'+pns.length+'</b> part'+(pns.length>1?'s':'')+' to quote · <a href="rfq.html">View list →</a>');RX.SEL={};D.querySelectorAll('[data-sel]').forEach(function(c){c.checked=false});selSync()}
    else if(t.closest('[data-dclear]')){RX.SEL={};D.querySelectorAll('[data-sel]').forEach(function(c){c.checked=false});selSync()}
    else if(t.closest('[data-dcmp]')){var ps=Object.keys(RX.SEL).slice(0,3);store('rx_cmp',ps);RX.cmp.sync();RX.cmp.open()}});

  /* ---------- RFQ store (this device, no login) ---------- */
  var RFQ_KEY='rx_rfq';
  function rfqLoad(){return store(RFQ_KEY)||[]}
  function rfqSave(a){store(RFQ_KEY,a.slice(0,200));RX.rfq.sync()}
  RX.rfq={all:function(){return rfqLoad()},count:function(){return rfqLoad().length},has:function(pn){return rfqLoad().some(function(x){return x.pn===pn})},
    add:function(pn,qty,meta){var a=rfqLoad(),ex=a.filter(function(x){return x.pn===pn})[0];if(ex){ex.qty=Math.max(1,(parseInt(ex.qty)||1)+(qty?parseInt(qty)||0:0))}
      else{var p=RX.find?RX.find(pn):null;a.push({pn:pn,qty:Math.max(1,parseInt(qty)||1),type:(p&&p.type)||(meta&&meta.type)||'',brand:(p&&p.brand)||(meta&&meta.brand)||'',category:(p&&p.category)||'',note:(meta&&meta.note)||'',known:!!p})}rfqSave(a);RX.cartPop();return a},
    setQty:function(pn,q){var a=rfqLoad();a.forEach(function(x){if(x.pn===pn)x.qty=Math.max(1,parseInt(q)||1)});rfqSave(a)},
    setNote:function(pn,n){var a=rfqLoad();a.forEach(function(x){if(x.pn===pn)x.note=String(n||'').slice(0,200)});store(RFQ_KEY,a)},
    remove:function(pn){rfqSave(rfqLoad().filter(function(x){return x.pn!==pn}))},clear:function(){rfqSave([])},
    text:function(){return rfqLoad().map(function(l){return l.pn+' x '+l.qty+(l.known?'  ('+[l.type,l.brand].filter(Boolean).join(', ')+')':'  (to be checked)')+(l.note?'  — '+l.note:'')}).join('\n')},
    csv:function(){return'Part Number,Qty,Description,Brand,Note\n'+rfqLoad().map(function(l){return[l.pn,l.qty,l.type||'',l.brand||'',l.note||''].map(function(v){return'"'+String(v).replace(/"/g,'""')+'"'}).join(',')}).join('\n')},
    sync:function(){var n=rfqLoad().length;D.querySelectorAll('[data-rfq-count]').forEach(function(el){el.textContent=String(n)});
      /* buttons in the middle of their "✓ Added" flash keep it until the flash ends */
      D.querySelectorAll('[data-add]').forEach(function(b){if(b.classList.contains('flash'))return;var on=RX.rfq.has(b.getAttribute('data-add'));b.classList.toggle('in',on);b.classList.toggle('is-added',on);
        if(!b.hasAttribute('data-keep'))b.textContent=on?(b.getAttribute('data-label-in')||'✓ In quote'):(b.getAttribute('data-label')||'+ Quote')});
      D.querySelectorAll('[data-rfq-panel]').forEach(function(el){RX.rfqRender(el)})}};
  /* ---------- add-to-RFQ feedback ----------
     button: tactile press (scale .94), "✓ Added" for 1.2 s, then the persistent emerald ".is-added" "✓ In RFQ".
     header badge: spring "badge-pop" (.badge-bounce). Re-triggerable: the animation restarts on every add. */
  var reduce=W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function restart(el,cls){el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls)}
  RX.cartPop=function(){D.querySelectorAll('.site-header [data-rfq-count]').forEach(function(n){if(reduce)return;restart(n,'badge-bounce');clearTimeout(n._p);n._p=setTimeout(function(){n.classList.remove('badge-bounce')},450)})};
  RX.flashAdd=function(b){var keep=b.hasAttribute('data-keep');if(keep&&!b.hasAttribute('data-orig'))b.setAttribute('data-orig',b.innerHTML);
    restart(b,'flash');b.innerHTML='<svg class="tick" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8.6l3.1 3.1L13 4.9"/></svg>Added';b.setAttribute('aria-label','Added to quote');clearTimeout(b._f);
    b._f=setTimeout(function(){b.classList.remove('flash');if(keep){b.innerHTML=b.getAttribute('data-orig');b.removeAttribute('data-orig')}RX.rfq.sync()},1200)};
  D.addEventListener('click',function(ev){var b=ev.target.closest('[data-add]');if(!b)return;ev.preventDefault();var pn=b.getAttribute('data-add'),q=parseInt(b.getAttribute('data-qty'))||1;
    if(b.classList.contains('flash'))return; /* a second tap during the flash is not an "undo" */
    if(RX.rfq.has(pn)&&!b.hasAttribute('data-qty')){RX.rfq.remove(pn);RX.toast('Removed <b class="mono">'+esc(pn)+'</b> from quote');return}
    /* stay in place: the button flash, the badge bounce and the toast are the feedback (the list opens from the header) */
    RX.flashAdd(b);RX.rfq.add(pn,q);RX.toast('Added <b class="mono">'+esc(pn)+'</b> to quote · <a href="#" data-openrfq>View list →</a>')});
  D.addEventListener('click',function(ev){if(ev.target.closest('[data-openrfq]')){ev.preventDefault();RX.rfqOpen()}});
  /* BOM: "6205 x 4" · "6205, 4" · "4 x 6205" · "6205 qty 4" · CSV rows; competitor numbers resolved through the interchange */
  RX.parseBOM=function(text){var out=[];String(text||'').split(/\r?\n|;/).forEach(function(line){line=line.trim().replace(/^"|"$/g,'');if(!line)return;if(/^(part|item|sr|sl|#|pn)/i.test(line)&&/qty|quantity|description|number/i.test(line))return;
      var m,pn=line,qty=1;
      /* Excel / ERP rows: tab- or comma-separated cells → first cell is the part number, the first whole-number cell after it is the quantity */
      if(/\t/.test(line)||(line.split(',').length>=3)){var cells=line.split(/\t|,/).map(function(c){return c.replace(/^"|"$/g,'').trim()}).filter(Boolean);pn=cells[0]||'';for(var ci=1;ci<cells.length;ci++){if(/^\d{1,5}$/.test(cells[ci])){qty=+cells[ci];break}}}
      else if((m=line.match(/^(.+?)\s*[x×*]\s*(\d+)\s*$/i))){pn=m[1];qty=+m[2]}else if((m=line.match(/^(\d+)\s*[x×*]\s*(.+)$/i))){qty=+m[1];pn=m[2]}else if((m=line.match(/^(.+?)\s*[,;]\s*(?:qty[:.\s]*)?(\d+)\b.*$/i))){pn=m[1];qty=+m[2]}else if((m=line.match(/^(.+?)\s+(?:qty|quantity)[:.\s]*(\d+)$/i))){pn=m[1];qty=+m[2]}
      pn=pn.replace(/^"|"$/g,'').replace(/[,;]+$/,'').trim();var n=norm(pn),p=null;if(n){for(var i=0;i<(RX.PARTS||[]).length;i++)if(RX.PARTS[i]._n===n){p=RX.PARTS[i];break}}
      /* "6205 4" (space-separated): only a quantity if the rest is a real part number on its own */
      if(!p&&(m=pn.match(/^(.+?)\s+(\d{1,5})$/))){var n2=norm(m[1]);for(var i2=0;i2<(RX.PARTS||[]).length;i2++)if(RX.PARTS[i2]._n===n2){p=RX.PARTS[i2];pn=m[1];qty=+m[2];break}}
      var how='Matched',note='';if(!p){var xh=RX.XREF&&(RX.XREF[n]||RX.XREF[norm(RX.stripBrand(pn))]);if(xh&&xh.length){p=RX.find(xh[0].rexnordPN);note='via '+xh[0].brand+' '+xh[0].competitorPN;how='Cross-reference from '+xh[0].brand+' '+xh[0].competitorPN}}
      /* "SKF 6205": no interchange entry, but the same standard number exists as a Rexnord part — match it and say so */
      if(!p){var sb=RX.stripBrand(pn);if(sb!==pn){var ns=norm(sb);for(var j=0;j<(RX.PARTS||[]).length;j++)if(RX.PARTS[j]._n===ns){p=RX.PARTS[j];note='same number as '+pn;how='Same standard number as '+pn;break}}}
      out.push({pn:p?p.partNumber:pn,qty:Math.max(1,qty||1),known:!!p,note:note,how:p?how:'Not in catalog — kept, our team will check'})});return out};
  RX.addBOM=function(text){var rows=RX.parseBOM(text);if(!rows.length){RX.toast('Paste at least one part number');return rows}rows.forEach(function(r){RX.rfq.add(r.pn,r.qty,{note:r.note})});var u=rows.filter(function(r){return!r.known}).length;
    RX.toast('Added '+rows.length+' line'+(rows.length>1?'s':'')+(u?' · <span style="color:var(--ambert)">'+u+' flagged for our engineers</span>':''));return rows};
  RX.readBOMFile=function(f,cb){if(!f)return;var r=new FileReader();r.onload=function(){var rows=RX.addBOM(String(r.result));if(cb)cb(rows)};r.readAsText(f)};

  /* ---------- RFQ panel: same markup in the slide-over drawer and on rfq.html ---------- */
  RX.rfqPanelHTML=function(inline){return'<div class="dtop"><div class="tabs" role="tablist"><button type="button" role="tab" data-dtab="list" aria-selected="true">Selected parts</button><button type="button" role="tab" data-dtab="bulk" aria-selected="false">Paste / import BOM</button></div><div class="dtools"><button data-csv title="Download as CSV">CSV</button><button data-copyrfq title="Copy as text">Copy</button><button data-clear title="Clear list">Clear</button></div></div>'+
    '<div class="dbody"><div data-dpane="list"><ul class="lines" data-lines></ul><p class="dempty" data-dempty>Your list is empty. Search a part and click <b style="color:var(--ambert)">+ Quote</b>, or paste a BOM.</p></div>'+
    '<div data-dpane="bulk" hidden><textarea class="field bomta" data-bulk placeholder="6205 x 4&#10;SB-22210, 2&#10;SKF 6205 x 10"></textarea><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn btn-p btn-sm" data-bulkadd>Add to list</button><label class="btn btn-o btn-sm" style="cursor:pointer">Import CSV / TXT<input type="file" accept=".csv,.txt" data-bulkfile hidden></label></div><p style="font-size:.76rem;color:var(--mute);margin-top:8px">Quantities like <span class="mono">6205 x 4</span> are understood. Competitor numbers are matched through the interchange. Unknown numbers are kept and flagged for our engineers.</p></div>'+
    '<form class="dform" data-form novalidate><h3>Your details</h3><div class="g"><label class="full">Name *<input class="field" name="name" autocomplete="name" required></label><label class="full">Business email *<input class="field" name="email" type="email" autocomplete="email" required></label><label>Phone (10 digits) *<input class="field mono" name="phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="98XXXXXXXX" required></label><label>Company name<input class="field" name="company" autocomplete="organization"></label><label class="full">Delivery location (city / plant)<input class="field" name="location" autocomplete="address-level2"></label><label>GSTIN <span>(optional)</span><input class="field mono" name="gstin" style="text-transform:uppercase" pattern="[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]"></label><label>Needed by <span>(optional)</span><input class="field" name="needby" placeholder="e.g. 2 weeks, urgent"></label><label class="full">Notes<textarea class="field" name="notes" rows="2" style="min-height:56px" placeholder="Application, drawing reference, clearance class…"></textarea></label></div><div class="msg" data-msg role="alert"></div></form>'+
    '<div class="done" data-done hidden><div class="ok">✓</div><h3 style="font-size:1.05rem">RFQ sent</h3><p style="color:var(--mute);font-size:.88rem;margin-top:6px">We received <b data-donen></b> line item(s). Your reference: <b class="mono" data-ticket></b>. The Nagdevi sales desk will reply to your email within one business day.</p></div></div>'+
    '<div class="dfoot"><div class="sla">'+I(IC.badge,16)+'<span>Official commercial quote dispatched within 1 business day <span class="mute">(Mon–Sat, 9:30 AM – 6:30 PM IST · Nagdevi Sales Desk)</span>. No prices online.</span></div><div class="row"><button class="btn btn-a" data-send>Send RFQ</button><a class="btn btn-o" data-mail href="#" title="Open in your email app with the list prefilled">'+I(IC.mail,16)+'Email</a></div>'+(inline?'':'<p class="fine">Your list is saved on this device until you send it.</p>')+'</div>'};
  RX.rfqRender=function(el){var a=rfqLoad(),ul=el.querySelector('[data-lines]'),em=el.querySelector('[data-dempty]');if(!ul)return;em.hidden=a.length>0;el.querySelectorAll('[data-dcount]').forEach(function(c){c.textContent=a.length});
    ul.innerHTML=a.map(function(l){return'<li><div class="r"><a class="t" href="'+(l.known?'part.html?pn='+encodeURIComponent(l.pn):'#')+'"'+(l.known?'':' onclick="return false"')+'><span class="pn">'+esc(l.pn)+'</span><span class="ds">'+(l.known?esc([l.type,l.brand].filter(Boolean).join(' · ')):'<span class="un">Not in catalog — our engineers will check</span>')+(l.note&&l.known?' · '+esc(l.note):'')+'</span></a>'+
      '<div class="qty"><button data-q="'+esc(l.pn)+'|-1" aria-label="Decrease">−</button><input data-qty="'+esc(l.pn)+'" value="'+esc(l.qty)+'" inputmode="numeric" aria-label="Quantity"><button data-q="'+esc(l.pn)+'|1" aria-label="Increase">+</button></div><button class="rm" data-rm="'+esc(l.pn)+'" aria-label="Remove">✕</button></div>'+
      '<input class="nt" data-note="'+esc(l.pn)+'" value="'+esc(l.known?'':l.note)+'" placeholder="Note for this line (shaft size, urgency, drawing ref…)"></li>'}).join('');
    if(RX.motion&&RX.motion.lines)RX.motion.lines(ul,a);
    var sb=el.querySelector('[data-send]');if(sb)sb.disabled=!a.length;var ml=el.querySelector('[data-mail]');if(ml)ml.href=a.length?'mailto:'+MAIL+'?subject='+encodeURIComponent('RFQ — '+a.length+' Rexnord part'+(a.length>1?'s':''))+'&body='+encodeURIComponent('Please quote:\n\n'+RX.rfq.text()+'\n\nCompany:\nGSTIN:\nDelivery location:\n'):'#'};
  RX.rfqWire=function(el){el.setAttribute('data-rfq-panel','');RX.rfqRender(el);RX.motion.pill(el.querySelector('.dtop .tabs'));
    el.addEventListener('click',function(ev){var t=ev.target,b;
      if((b=t.closest('[data-dtab]'))){el.querySelectorAll('[data-dtab]').forEach(function(x){x.setAttribute('aria-selected',x===b)});RX.motion.pill(b.parentNode);el.querySelectorAll('[data-dpane]').forEach(function(p){p.hidden=p.getAttribute('data-dpane')!==b.getAttribute('data-dtab')});return}
      if((b=t.closest('[data-q]'))){var s=b.getAttribute('data-q').split('|'),l=rfqLoad().filter(function(x){return x.pn===s[0]})[0];if(l){var nq=(parseInt(l.qty)||1)+Number(s[1]);if(nq<1)RX.motion.fold(b.closest('li'),function(){RX.rfq.remove(s[0])});else RX.rfq.setQty(s[0],nq)}return}
      if((b=t.closest('[data-rm]'))){var rp=b.getAttribute('data-rm');RX.motion.fold(b.closest('li'),function(){RX.rfq.remove(rp)});return}
      if(t.closest('[data-csv]')){if(!rfqLoad().length)return RX.toast('List is empty');var a=D.createElement('a');a.href=URL.createObjectURL(new Blob([RX.rfq.csv()],{type:'text/csv'}));a.download='rfq-rexnord.csv';a.click();RX.toast('CSV downloaded');return}
      if(t.closest('[data-copyrfq]')){if(!rfqLoad().length)return RX.toast('List is empty');RX.copy(RX.rfq.text(),'RFQ list copied');return}
      if(t.closest('[data-clear]')){var n=rfqLoad().length;if(!n)return;var mm=RX.modal('<div class="mhd"><h2>Clear the RFQ list?</h2><button class="ibtn" data-mclose aria-label="Close">'+I(IC.x,16)+'</button></div><div class="mbody"><p style="font-size:.9rem;color:var(--mute)">This removes all <b style="color:var(--ink)">'+n+'</b> line'+(n>1?'s':'')+' and their notes from this device. It cannot be undone.</p><div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end"><button class="btn btn-o" data-mclose>Keep list</button><button class="btn" style="background:var(--err);border-color:var(--err);color:#fff" data-yes>Clear all</button></div></div>',true);mm.querySelector('[data-yes]').onclick=function(){RX.rfq.clear();RX.modalClose();RX.toast('RFQ list cleared')};return}
      if(t.closest('[data-bulkadd]')){var ta=el.querySelector('[data-bulk]');var rows=RX.addBOM(ta.value);if(rows.length){ta.value='';el.querySelector('[data-dtab="list"]').click()}return}
      if((b=t.closest('[data-mail]'))&&!rfqLoad().length){ev.preventDefault();RX.toast('List is empty');return}
      if(t.closest('[data-send]')){ev.preventDefault();RX.rfqSend(el);return}});
    el.addEventListener('change',function(ev){var i=ev.target;if(i.hasAttribute('data-qty'))RX.rfq.setQty(i.getAttribute('data-qty'),i.value);if(i.hasAttribute('data-note'))RX.rfq.setNote(i.getAttribute('data-note'),i.value);if(i.hasAttribute('data-bulkfile')){RX.readBOMFile(i.files[0],function(){el.querySelector('[data-dtab="list"]').click()});i.value=''}});
    ['dragover','drop'].forEach(function(evn){el.addEventListener(evn,function(e){e.preventDefault();if(evn==='drop')RX.readBOMFile(e.dataTransfer.files[0],function(){el.querySelector('[data-dtab="list"]').click()})})})};
  /* honest send: one payload, success only after the request actually went out; error + retry otherwise */
  RX.rfqSend=function(el){var f=el.querySelector('[data-form]'),msg=el.querySelector('[data-msg]'),btn=el.querySelector('[data-send]'),a=rfqLoad();msg.className='msg';
    if(!a.length){msg.textContent='Your RFQ list is empty — add at least one part.';msg.className='msg err';return}
    var g=function(n){return(f.elements[n]&&f.elements[n].value||'').trim()},name=g('name'),em=g('email'),gst=g('gstin').toUpperCase(),ph=g('phone').replace(/\D/g,'').replace(/^(91|0)(?=\d{10}$)/,'');
    if(!name||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){msg.innerHTML='<b>Please enter your name and a valid email</b> so we can reply.';msg.className='msg err';(name?f.elements.email:f.elements.name).focus();return}
    if(!/^\d{10}$/.test(ph)){msg.textContent='Please enter a 10-digit phone number (India). We call only if a specification needs confirming.';msg.className='msg err';f.elements.phone.focus();return}
    if(gst&&!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gst)){msg.textContent='GSTIN format looks wrong (15 characters, e.g. 27AAAAA0000A1Z5). Leave it blank if unsure.';msg.className='msg err';f.elements.gstin.focus();return}
    var lines=a.map(function(x){return x.pn+' × '+x.qty+(x.note?' ('+x.note+')':'')+(x.known?'':' [not in catalog]')}).join('\n');
    /* inquiry reference the buyer can quote back: RFQ-YYMMDD-XXXX (the backend records it with the row) */
    var ticket='RFQ-'+new Date().toISOString().slice(2,10).replace(/-/g,'')+'-'+Math.random().toString(36).slice(2,6).toUpperCase();
    var d={name:name,company:g('company'),email:em,phone:ph,gstin:gst,location:g('location'),needby:g('needby'),ticket:ticket,partNumber:a[0].pn+(a.length>1?' +'+(a.length-1)+' more':''),qty:a.reduce(function(s,x){return s+(parseInt(x.qty)||0)},0),
      message:'RFQ '+ticket+' — '+a.length+' line item(s):\n'+lines+(g('location')?'\n\nDelivery: '+g('location'):'')+(g('needby')?'\nNeeded by: '+g('needby'):'')+(g('notes')?'\n\nNotes: '+g('notes'):''),lines:JSON.stringify(a.map(function(x){return{pn:x.pn,qty:x.qty,note:x.note||'',known:x.known}})),page:location.pathname,source:'rfq-v5'};
    btn.disabled=true;btn.textContent='Sending…';
    fetch(QEP,{method:'POST',mode:'no-cors',body:new URLSearchParams(d)}).then(function(){var n=a.length;RX.rfq.clear();el.querySelector('[data-donen]').textContent=n;el.querySelector('[data-ticket]').textContent=ticket;el.querySelector('[data-done]').hidden=false;f.hidden=true;RX.doneBearing(el.querySelector('[data-done]'));el.querySelector('[data-dpane="list"]').hidden=true;el.querySelector('[data-dpane="bulk"]').hidden=true;btn.textContent='Sent ✓';
        setTimeout(function(){if(el._d3){el._d3.destroy();el._d3=null}el.querySelector('[data-done]').hidden=true;f.hidden=false;el.querySelector('[data-dtab="list"]').click();btn.textContent='Send RFQ';RX.rfqRender(el)},6000)})
      .catch(function(){msg.innerHTML='<b>We couldn\'t submit your request.</b> Please check your connection and try again, or email <a href="mailto:'+MAIL+'">'+MAIL+'</a>.';msg.className='msg err';btn.textContent='Retry'})
      .finally(function(){btn.disabled=false;if(btn.textContent==='Sending…')btn.textContent='Send RFQ'})};
  var DR=null,OV=null,lastF=null;
  RX.rfqOpen=function(focus){if(!DR)return;lastF=D.activeElement;OV.classList.add('show');DR.classList.add('open');requestAnimationFrame(function(){OV.classList.add('in')});D.body.style.overflow='hidden';if(focus!==false)setTimeout(function(){var c=DR.querySelector('.dclose');c&&c.focus()},300)};
  RX.rfqClose=function(){if(!DR||!DR.classList.contains('open'))return;OV.classList.remove('in');DR.classList.remove('open');D.body.style.overflow='';setTimeout(function(){OV.classList.remove('show')},230);if(lastF&&lastF.focus)lastF.focus()};
  RX.quote=function(pn){if(pn){RX.rfq.add(pn,1);RX.toast('Added <b class="mono">'+esc(pn)+'</b> to quote')}RX.rfqOpen()};
  D.addEventListener('click',function(e){var b=e.target.closest('[data-quote]');if(!b)return;e.preventDefault();RX.quote(b.getAttribute('data-quote'))});

  /* ---------- compare (up to 3 parts, this device) ---------- */
  RX.cmp={all:function(){return(store('rx_cmp')||[]).slice(0,3)},has:function(pn){return RX.cmp.all().indexOf(pn)>=0},
    toggle:function(pn,on){var a=RX.cmp.all();if(on){if(a.indexOf(pn)>=0)return true;if(a.length>=3){RX.toast('Compare holds 3 parts. Remove one first.');D.querySelectorAll('[data-cmp="'+pn.replace(/"/g,'\\"')+'"]').forEach(function(c){c.checked=false});return false}a.push(pn)}else a=a.filter(function(x){return x!==pn});
      store('rx_cmp',a);RX.cmp.sync();return true},clear:function(){store('rx_cmp',[]);RX.cmp.sync()},
    sync:function(){var a=RX.cmp.all();D.querySelectorAll('[data-cmp-count]').forEach(function(el){el.textContent=String(a.length)});D.querySelectorAll('.icon-btn.cmp').forEach(function(el){el.classList.toggle('has',a.length>0)});D.querySelectorAll('[data-cmp]').forEach(function(c){c.checked=a.indexOf(c.getAttribute('data-cmp'))>=0});D.querySelectorAll('[data-cmpt]').forEach(function(b){var on=a.indexOf(b.getAttribute('data-cmpt'))>=0;b.classList.toggle('on',on);b.innerHTML=on?'✓ Comparing':(b.classList.contains('pbtn')?I(IC.cmp,15):'')+'Compare'})},
    open:function(){var a=RX.cmp.all();if(!a.length)return RX.toast('Tick “compare” on parts in the results first');
      Promise.all([RX.parts(),RX.specs(),RX.manifest(),RX.xref()]).then(function(){var ps=a.map(RX.find).filter(Boolean),keys=[];ps.forEach(function(p){RX.specRows(p.partNumber).forEach(function(r){if(keys.indexOf(r[0])<0)keys.push(r[0])})});
        var h='<div class="mhd"><div><h2>Compare parts</h2><p>Differences are highlighted. Values are as printed in the manufacturer catalogs.</p></div><div style="display:flex;gap:6px"><button class="btn btn-o btn-sm" data-ccopy>Copy table</button><button class="btn btn-o btn-sm" data-cclear>Clear</button><button class="ibtn" data-mclose aria-label="Close">'+I(IC.x,16)+'</button></div></div><div class="mbody"><table class="cmpt"><thead><tr><th style="font-size:.66rem;letter-spacing:.1em;text-transform:uppercase;color:var(--mute)">Spec</th>'+
          ps.map(function(p){return'<th><a class="pn" href="part.html?pn='+encodeURIComponent(p.partNumber)+'">'+esc(p.partNumber)+'</a><div class="ds">'+esc(p.type||'')+' · '+esc(p.brand||'')+'</div><div class="mini"><button data-add="'+esc(p.partNumber)+'" data-qty="1" data-keep>+ Quote</button><button data-crm="'+esc(p.partNumber)+'">remove</button></div></th>'}).join('')+'</tr></thead><tbody>'+
          keys.map(function(k){var vals=ps.map(function(p){var sp=RX.specOf(p.partNumber);return sp&&RX.clean(sp[k])||''});var set={};vals.forEach(function(v){if(v)set[v]=1});var diff=Object.keys(set).length>1;
            return'<tr'+(diff?' class="diff"':'')+'><td class="k">'+esc(k)+(diff?' <span style="color:var(--brandt);font-size:.7rem">≠</span>':'')+'</td>'+vals.map(function(v){return'<td>'+(v?RX.units(k,esc(v)):'<span class="mute">—</span>')+'</td>'}).join('')+'</tr>'}).join('')+
          '<tr><td class="k">Source catalog</td>'+ps.map(function(p){var s=RX.source(p.partNumber);return'<td style="font-family:var(--sans);font-size:.78rem">'+(s?'<a href="'+esc(s.url)+'" target="_blank" rel="noopener" style="color:var(--brandt)">'+esc(s.title)+(s.page?' p.'+s.page:'')+'</a>':'')+'</td>'}).join('')+'</tr></tbody></table>'+(keys.length?'':'<p class="mute" style="padding:12px 0;font-size:.88rem">No structured specifications for these parts yet — the source catalogs are authoritative.</p>')+'</div>';
        var m=RX.modal(h);m.querySelector('[data-cclear]').onclick=function(){RX.cmp.clear();RX.modalClose()};
        /* true relative size: every bearing with bore, outside diameter and width in its catalogue, drawn at one shared scale */
        var tv=ps.map(function(p){return{p:p,d:RX.dims3d(p)}}).filter(function(x){return x.d});
        if(tv.length&&RX.can3d())RX.load3d().then(function(R3){var fs=tv.map(function(x){return{x:x,f:R3.forPart(x.p,x.d)}}).filter(function(o){return o.f&&o.f.exact});if(!fs.length||!m.isConnected)return;
          var R=Math.max.apply(null,fs.map(function(o){return o.f.model.R})),box=D.createElement('div');box.className='cmp3';
          box.innerHTML='<p class="cmp3-h">True relative size — drawn to each catalogue’s bore, outside diameter and width</p><div class="cmp3-g">'+fs.map(function(o){var d=o.x.d;return'<figure><div class="cmp3-s"></div><figcaption><b>'+esc(o.x.p.partNumber)+'</b>'+d.d+' × '+d.D+' × '+(Math.round(d.B*10)/10)+' mm</figcaption></figure>'}).join('')+'</div>';
          var mb=m.querySelector('.mbody');mb.insertBefore(box,mb.firstChild);var hs=box.querySelectorAll('.cmp3-s');
          fs.forEach(function(o,i){var d=o.x.d;RX.modal3d(R3.turntable(hs[i],{model:o.f.model,R:R,view:[-.55,-.6],full:{title:o.x.p.partNumber+' — '+o.f.what+', true size',caption:'Bore '+d.d+' · outside diameter '+d.D+' · width '+(Math.round(d.B*10)/10)+' mm from the catalogue; rolling elements and cage are illustrative.'}}))})}).catch(function(){});
        m.querySelector('[data-ccopy]').onclick=function(){RX.copy(['Spec\t'+ps.map(function(p){return p.partNumber}).join('\t')].concat(keys.map(function(k){return k+'\t'+ps.map(function(p){var sp=RX.specOf(p.partNumber);return sp&&RX.clean(sp[k])||''}).join('\t')})).join('\n'),'Table copied (paste into Excel)')};
        m.addEventListener('click',function(e){var r=e.target.closest('[data-crm]');if(r){RX.cmp.toggle(r.getAttribute('data-crm'),false);if(RX.cmp.all().length)RX.cmp.open();else RX.modalClose()}})})}};
  var MO=null,M3=[];
  /* 3D views inside a pop-up free their graphics context when the pop-up changes or closes */
  RX.modal3d=function(t){if(t)M3.push(t);return t};function kill3d(){M3.forEach(function(t){try{t.destroy()}catch(e){}});M3=[]}
  RX.modal=function(html,small){kill3d();if(RX.box)RX.box.stop();if(!MO){MO=D.createElement('div');MO.className='mov';MO.innerHTML='<div class="modal" role="dialog" aria-modal="true"></div>';D.body.appendChild(MO);if(RX.motion&&RX.motion.dragModal)RX.motion.dragModal(MO);MO.addEventListener('click',function(e){if(e.target===MO||e.target.closest('[data-mclose]'))RX.modalClose()})}
    var m=MO.firstChild;m.className='modal'+(small?' sm':'');m.innerHTML=html;MO.classList.add('show');requestAnimationFrame(function(){MO.classList.add('in')});D.body.style.overflow='hidden';return m};
  RX.modalClose=function(){if(!MO||!MO.classList.contains('show'))return;kill3d();
    /* a quick look opened from a card closes back into its box (RX.box); otherwise it fades */
    if(RX.box&&RX.box.close(function(){MO.classList.remove('in','show');D.body.style.overflow=''}))return;MO.classList.remove('in');D.body.style.overflow='';setTimeout(function(){MO.classList.remove('show')},200)};
  RX.keysHelp=function(){RX.modal('<div class="mhd"><h2>Keyboard shortcuts</h2><button class="ibtn" data-mclose aria-label="Close">'+I(IC.x,16)+'</button></div><div class="mbody"><dl class="keys"><dt><span class="kbd">Ctrl K</span></dt><dd>Focus search</dd><dt><span class="kbd">↑ ↓ Enter</span></dt><dd>Move in suggestions, open</dd><dt><span class="kbd">R</span></dt><dd>Open RFQ list</dd><dt><span class="kbd">C</span></dt><dd>Open compare</dd><dt><span class="kbd">T</span></dt><dd>Toggle light / dark</dd><dt><span class="kbd">Esc</span></dt><dd>Close anything</dd></dl></div>',true)};

  /* ---------- omnibar: mode tabs · input · suggestions · BOM paste ---------- */
  RX.omni=function(host,o){o=o||{};var mode=o.mode||'pn',sel=-1,timer;
    host.innerHTML='<div class="tabs" role="tablist" aria-label="Search mode"'+(o.bare?' hidden':'')+'><button role="tab" data-tab="pn">Part Number</button><button role="tab" data-tab="xref">Competitor Cross-Ref <span class="mute" style="font-weight:400">(SKF, Dodge, etc.)</span></button><button role="tab" data-tab="bom">Paste BOM List</button></div>'+
      '<div class="omni" data-omni><div class="sbar">'+I(IC.search,20)+'<input type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="search" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-label="Search parts" placeholder="Type a part number, e.g. 6205"><button class="sclear" type="button" data-qclear aria-label="Clear search" hidden>'+I(IC.x,16)+'</button><span class="kbd">Ctrl K</span><button class="btn btn-p primary" type="button" data-go aria-label="Search">'+(o.bare?I(IC.search,18):'Search')+'</button></div><div class="sugs" role="listbox"></div></div>'+
      '<div data-xb class="chips" hidden>Brand:</div><div data-bom hidden><textarea class="field bomta" placeholder="One line per part. Quantities like  6205 x 4   or   SB-22210, 2   are understood. Competitor numbers are matched too."></textarea><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px"><button class="btn btn-p" data-bomadd>Add list to RFQ</button><label class="btn btn-o" style="cursor:pointer">Import CSV / TXT<input type="file" accept=".csv,.txt" data-bomfile hidden></label><span class="mute" style="font-size:.78rem">Unknown numbers are kept and flagged for our engineers.</span></div></div>'+
      (o.chips!==false?'<div class="chips">Try: <button class="chipbtn" data-try="6205">6205</button><button class="chipbtn" data-try="SB-22210">SB-22210</button><button class="chipbtn" data-try="SKF 6205" data-mode="xref">SKF 6205</button><button class="chipbtn" data-try="Wrapflex coupling">Wrapflex coupling</button><button class="chipbtn" data-try="Falk 1040T10">Falk 1040T10</button></div>':'');
    var q=host.querySelector('input[type=text]'),sugs=host.querySelector('.sugs'),om=host.querySelector('[data-omni]'),bom=host.querySelector('[data-bom]'),xb=host.querySelector('[data-xb]');
    function setMode(m){mode=m;host.querySelectorAll('[data-tab]').forEach(function(b){b.setAttribute('aria-selected',b.getAttribute('data-tab')===m)});om.hidden=m==='bom';bom.hidden=m!=='bom';xb.hidden=m!=='xref';if(m==='xref')brandChips();RX.motion.pill(host.querySelector('.tabs'));
      q.placeholder=m==='xref'?'Competitor number, e.g. SKF 6205 or Dodge P2B-SC-100':(o.placeholder||'Type a part number, description or competitor number');if(m!=='bom'&&o.autofocus!==false)q.focus();if(o.onMode)o.onMode(m)}
    function hide(){sugs.classList.remove('open');q.setAttribute('aria-expanded','false');sel=-1}
    function row(h,sub,right,attrs){return'<div role="option" class="sug" '+attrs+'><div class="t"><span class="pn">'+h+'</span><span class="ds">'+sub+'</span></div>'+(right||'')+'</div>'}
    function hl(pn,v){var r=new RegExp('('+v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','i');return esc(pn).replace(r,'<mark>$1</mark>')}
    /* the catalogue loads on first use of the box (pages like home do not load it up front) */
    function load(){Promise.all([RX.parts(),RX.xref()]).then(function(){if(q.value.trim())suggest()})}
    q.addEventListener('focus',load,{once:true});
    function suggest(){var v=q.value.trim();if(!RX.PARTS){load();return}
      if(v.length<2){var rc=RX.recent();if(rc.length){sugs.innerHTML='<div class="sh">Recent searches</div>'+rc.map(function(r){return row('<span style="font-family:var(--sans);font-weight:500">'+esc(r)+'</span>','',I(IC.hist,16),'data-recent="'+esc(r)+'"')}).join('');sugs.classList.add('open')}else hide();return}
      var s=RX.suggest(v),h='';if(s.corr)h+='<div class="pe">Showing results for <b style="color:var(--ink)">'+esc(s.corr)+'</b></div>';
      if(mode!=='xref'&&s.parts.length)h+='<div class="sh">Rexnord parts</div>'+s.parts.map(function(p){var b=RX.bore(p);return row(hl(p.partNumber,RX.stripBrand(v)),esc((p.type||'')+' · '+(p.brand||''))+(b?' · bore '+esc(b):''),'<button class="addb" data-add="'+esc(p.partNumber)+'">+ Quote</button>','data-go="'+esc(p.partNumber)+'"')}).join('');
      if(s.xref.length)h+='<div class="sh">Competitor cross-reference</div>'+s.xref.map(function(x){var p=RX.find(x.rexnordPN);return row(esc(x.brand+' '+x.competitorPN)+' <span class="mute">→</span> '+esc(x.rexnordPN),esc((p?(p.type||'')+' · '+(p.brand||'')+' · ':'')+(x.note||'Verified cross-reference')),'<span class="chip ok">Verified</span>','data-go="'+esc(x.rexnordPN)+'"')}).join('');
      if(mode==='xref'&&s.parts.length&&!s.xref.length)h+='<div class="sh">Rexnord parts</div>'+s.parts.map(function(p){return row(hl(p.partNumber,v),esc((p.type||'')+' · '+(p.brand||'')),'','data-go="'+esc(p.partNumber)+'"')}).join('');
      if(s.cats.length)h+='<div class="sh">Catalog PDFs</div>'+s.cats.map(function(c){return row('<span style="font-family:var(--sans);font-weight:500">'+esc(c.title)+'</span>','Opens the manufacturer catalog · '+c.mb+' MB',I(IC.dl,16),'data-pdf="'+esc(c.file)+'"')}).join('');
      if(!h)h='<div class="pe">No match yet — press <b style="color:var(--ink)">Enter</b> to search the full catalog.</div>';else h+='<div class="pe" style="border-top:1px solid var(--hair)">Press <b style="color:var(--ink)">Enter</b> for all results</div>';
      sugs.innerHTML=h;sugs.classList.add('open');q.setAttribute('aria-expanded','true');sel=-1}
    function go(){var v=q.value.trim();hide();if(!v)return;RX.remember(v);if(o.onSubmit)o.onSubmit(v,mode);else location.href='search.html?q='+encodeURIComponent(v)+(mode==='xref'?'&mode=xref':'')}
    host.querySelectorAll('[data-tab]').forEach(function(b){b.onclick=function(){setMode(b.getAttribute('data-tab'))}});
    var qc=host.querySelector('[data-qclear]');function qcSync(){qc.hidden=!q.value}
    q.addEventListener('input',function(){qcSync();clearTimeout(timer);timer=setTimeout(suggest,120)});
    qc.addEventListener('click',function(){q.value='';qcSync();hide();q.focus();q.dispatchEvent(new Event('input',{bubbles:true}));if(o.onClear)o.onClear()});q.addEventListener('focus',function(){if(q.value.trim().length>=2||RX.recent().length)suggest()});
    D.addEventListener('click',function(e){if(!om.contains(e.target))hide()});
    q.addEventListener('keydown',function(e){var it=sugs.querySelectorAll('.sug');if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!it.length)return;e.preventDefault();sel=(sel+(e.key==='ArrowDown'?1:-1)+it.length)%it.length;it.forEach(function(x,i){x.setAttribute('aria-selected',i===sel)});it[sel].scrollIntoView({block:'nearest'});RX.motion.sugPill(sugs,it[sel])}
      else if(e.key==='Enter'){e.preventDefault();if(sel>=0&&it[sel])it[sel].click();else go()}else if(e.key==='Escape')hide()});
    sugs.addEventListener('click',function(e){if(e.target.closest('[data-add]'))return;var r=e.target.closest('[data-go],[data-pdf],[data-recent]');if(!r)return;
      if(r.hasAttribute('data-recent')){q.value=r.getAttribute('data-recent');go();return}if(r.hasAttribute('data-pdf')){W.open(r.getAttribute('data-pdf'),'_blank','noopener');hide();return}RX.remember(q.value.trim());location.href='part.html?pn='+encodeURIComponent(r.getAttribute('data-go'))});
    host.querySelector('[data-go]').onclick=go;
    host.querySelectorAll('[data-try]').forEach(function(c){c.onclick=function(){setMode(c.getAttribute('data-mode')||'pn');q.value=c.getAttribute('data-try');go()}});
    host.querySelector('[data-bomadd]').onclick=function(){var ta=bom.querySelector('textarea');var rows=RX.addBOM(ta.value);if(rows.length){ta.value='';RX.rfqOpen(false)}};
    host.querySelector('[data-bomfile]').onchange=function(){RX.readBOMFile(this.files[0],function(){RX.rfqOpen(false)});this.value=''};
    /* competitor brand chips: only when the cross-reference tab is used (the 12k-line list is not needed before) */
    function brandChips(){if(xb._done)return;xb._done=1;RX.xref().then(function(){var bs=Object.keys(RX.XREF_BRANDS||{}).sort(function(a,b){return RX.XREF_BRANDS[b]-RX.XREF_BRANDS[a]}).slice(0,8);xb.insertAdjacentHTML('beforeend',bs.map(function(b){return'<button class="chipbtn" data-xbr="'+esc(b)+'">'+esc(b)+'</button>'}).join(''))})}
    xb.addEventListener('click',function(e){var b=e.target.closest('[data-xbr]');if(b){q.value=b.getAttribute('data-xbr')+' ';q.focus()}});
    setMode(mode);if(o.value){q.value=o.value}qcSync();
    return{input:q,setMode:setMode,mode:function(){return mode},hide:hide,sync:qcSync}};

  /* ---------- catalogue pictures · type drawings · saved · product cards (GROZ catalogue language) ----------
     Pictures are honest: the photo printed on the catalogue page the part is listed on (tools/catalog_pictures.py),
     labelled "Catalogue picture". A page without a photo gets a plain drawing of the product TYPE, labelled as such. */
  RX.src=function(p){var s=p&&p._si!=null&&RX.INDEX&&RX.INDEX.sources&&RX.INDEX.sources[p._si];return s?{title:s[1],file:s[0],url:s[0]+(p._pg?'#page='+p._pg:''),page:p._pg||null}:null};
  RX.pic=function(p){var x=p&&p._si!=null&&RX.INDEX&&RX.INDEX.pics&&RX.INDEX.pics[p._si+'#'+(p._pg||0)];return x?{id:x[0],w:x[1],h:x[2],thumb:'images/cat/thumb/'+x[0]+'.webp?u=2',full:'images/cat/full/'+x[0]+'.webp?u=2'}:null};
  RX.kind=function(p){var t=String(p&&p.type||'').toLowerCase(),c=p&&p.category;if(c==='Motors')return'motor';if(c==='Chains')return'chain';if(c==='Couplings')return'coupling';
    if(/cam|track roller|yoke/.test(t))return'cam';if(/rod end/.test(t))return'rod';if(/flange|cartridge/.test(t))return'flange';if(/pillow|mounted|unit|take-up|block/.test(t))return'pillow';return'bearing'};
  var ART={bearing:'<circle cx="60" cy="45" r="34"/><circle cx="60" cy="45" r="15"/><circle cx="60" cy="21" r="5"/><circle cx="77" cy="28" r="5"/><circle cx="84" cy="45" r="5"/><circle cx="77" cy="62" r="5"/><circle cx="60" cy="69" r="5"/><circle cx="43" cy="62" r="5"/><circle cx="36" cy="45" r="5"/><circle cx="43" cy="28" r="5"/>',
    pillow:'<path d="M12 74h96M20 74v-9h80v9"/><path d="M33 65V45a27 27 0 0154 0v20"/><circle cx="60" cy="45" r="16"/><circle cx="60" cy="45" r="8"/><circle cx="27" cy="70" r="2.2"/><circle cx="93" cy="70" r="2.2"/><path d="M60 18v-6"/>',
    flange:'<rect x="24" y="11" width="72" height="68" rx="13"/><circle cx="60" cy="45" r="21"/><circle cx="60" cy="45" r="10"/><circle cx="35" cy="22" r="3.2"/><circle cx="85" cy="22" r="3.2"/><circle cx="35" cy="68" r="3.2"/><circle cx="85" cy="68" r="3.2"/>',
    cam:'<circle cx="42" cy="45" r="27"/><circle cx="42" cy="45" r="15"/><path d="M69 39h40v12H69"/><path d="M80 39v12M89 39v12M98 39v12"/>',
    rod:'<circle cx="36" cy="45" r="23"/><circle cx="36" cy="45" r="11"/><path d="M57 36h50v18H57"/><path d="M84 36v18M93 36v18M102 36v18"/>',
    coupling:'<rect x="12" y="27" width="34" height="36" rx="4"/><rect x="74" y="27" width="34" height="36" rx="4"/><rect x="45" y="19" width="30" height="52" rx="6"/><path d="M2 45h10M108 45h10M54 19v52M66 19v52"/>',
    chain:'<rect x="6" y="31" width="42" height="28" rx="14"/><rect x="39" y="31" width="42" height="28" rx="14"/><rect x="72" y="31" width="42" height="28" rx="14"/><circle cx="20" cy="45" r="4"/><circle cx="53" cy="45" r="4"/><circle cx="86" cy="45" r="4"/><circle cx="100" cy="45" r="4"/><circle cx="34" cy="45" r="4"/><circle cx="67" cy="45" r="4"/>',
    motor:'<rect x="16" y="24" width="66" height="44" rx="8"/><path d="M82 39h24v14H82M26 68v7h46v-7M30 24v44M41 24v44M52 24v44M63 24v44"/><rect x="40" y="14" width="22" height="10" rx="2"/>'};
  RX.art=function(p){return'<svg class="art" viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ART[RX.kind(p)]+'</svg>'};

  /* saved parts (heart) — this device only */
  RX.saved={all:function(){return store('rx_saved')||[]},has:function(pn){return RX.saved.all().indexOf(pn)>=0},
    toggle:function(pn){var a=RX.saved.all(),i=a.indexOf(pn);if(i>=0)a.splice(i,1);else a.unshift(pn);store('rx_saved',a.slice(0,300));RX.saved.sync();return i<0},
    sync:function(){var a=RX.saved.all();D.querySelectorAll('[data-saved-count]').forEach(function(el){el.textContent=a.length;el.hidden=!a.length});
      D.querySelectorAll('[data-save]').forEach(function(b){var pn=b.getAttribute('data-save'),on=a.indexOf(pn)>=0;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');b.setAttribute('aria-label',(on?'Remove '+pn+' from saved':'Save '+pn))})}};
  D.addEventListener('click',function(e){var b=e.target.closest('[data-save]');if(!b)return;e.preventDefault();var pn=b.getAttribute('data-save'),on=RX.saved.toggle(pn);
    if(!reduce){restart(b,'pop');setTimeout(function(){b.classList.remove('pop')},400)}RX.toast(on?'Saved <b class="mono">'+esc(pn)+'</b> · <a href="search.html?saved=1">View saved →</a>':'Removed <b class="mono">'+esc(pn)+'</b> from saved');if(RX.BROWSER&&RX.BROWSER.state.saved)RX.BROWSER.render()});
  /* compare tick boxes on cards */
  D.addEventListener('change',function(e){var c=e.target;if(c.hasAttribute&&c.hasAttribute('data-cmp'))RX.cmp.toggle(c.getAttribute('data-cmp'),c.checked)});

  RX.card=function(p){var pn=p.partNumber,u='part.html?pn='+encodeURIComponent(pn),pic=RX.pic(p),s=RX.src(p),inQ=RX.rfq.has(pn),sv=RX.saved.has(pn),bs=RX.boreDual(p),os=RX.odDual(p),spec=[];
    if(bs)spec.push(['Bore',bs]);if(os)spec.push([p.od_src==='pn'?'Roller OD':'OD',os]);if(!spec.length)spec.push(['Range',esc(p.category||'')]);
    var media=pic?'<img src="'+pic.thumb+'" width="'+pic.w+'" height="'+pic.h+'" loading="lazy" decoding="async" alt="Catalogue picture'+(s?' from '+esc(s.title):'')+'"><span class="img-tag">Catalogue picture</span>':RX.art(p)+'<span class="img-tag muted">Type drawing</span>';
    return'<article class="product" data-pn="'+esc(pn)+'"><button class="product-image" type="button" data-detail="'+esc(pn)+'" aria-label="Quick look: '+esc(pn)+'">'+media+'</button>'+
      '<button class="heart'+(sv?' on':'')+'" type="button" data-save="'+esc(pn)+'" aria-pressed="'+sv+'" aria-label="'+(sv?'Remove '+esc(pn)+' from saved':'Save '+esc(pn))+'">'+I(IC.heart,18)+'</button>'+
      '<p class="ptitle">'+esc(p.type||p.category||'')+'</p><h3><a href="'+u+'">'+esc(pn)+'</a>'+(RX.hasXref(p)?' <span class="xm" title="Cross-reference available">⇄</span>':'')+RX.labelTag(p)+'</h3>'+
      '<p class="sku"><b>'+esc(p.brand||'')+'</b>'+(s?'<span class="sku-sep"> · </span><span class="sku-src">'+esc(s.title)+(s.page?' · p.'+s.page:'')+'</span>':'')+'</p>'+
      '<dl class="spec">'+spec.map(function(r){return'<div><dt>'+r[0]+'</dt><dd>'+r[1]+'</dd></div>'}).join('')+'</dl>'+
      '<div class="product-actions"><button class="btn primary'+(inQ?' in is-added':'')+'" type="button" data-add="'+esc(pn)+'" data-label="Add to quote" data-label-in="✓ In quote">'+(inQ?'✓ In quote':'Add to quote')+'</button>'+
      '<label class="compare-check"><input type="checkbox" data-cmp="'+esc(pn)+'"'+(RX.cmp.has(pn)?' checked':'')+'> Compare</label></div></article>'};
  RX.cardSkeleton=function(){return RX.loader('Loading parts…')};

  /* quick look (GROZ "details" pop-up) — uses only the normalized catalog, so it opens instantly */
  RX.details=function(pn){var p=RX.find(pn);if(!p)return;var pic=RX.pic(p),s=RX.src(p),bs=RX.boreDual(p),os=RX.odDual(p),rows=[];
    if(bs)rows.push(['Bore',bs]);if(os)rows.push([p.od_src==='pn'?'Roller OD (from part number)':'Outside diameter',os]);if(p.weight)rows.push(['Weight',esc(p.weight)+' (as printed)']);rows.push(['Brand',esc(p.brand||'')],['Range',esc(p.category||'')]);
    var m=RX.modal('<div class="qv"><div class="qv-media'+(pic?'':' none')+'">'+(pic?'<img src="'+pic.full+'" width="'+pic.w+'" height="'+pic.h+'" alt="Catalogue picture'+(s?' from '+esc(s.title):'')+'">':RX.art(p))+
      '<span class="img-tag'+(pic?'':' muted')+'">'+(pic?'Catalogue picture'+(s&&s.page?' · p.'+s.page:''):'Type drawing')+'</span></div>'+
      '<div class="qv-body"><button class="icon-btn qv-x" type="button" data-mclose aria-label="Close">'+I(IC.x,18)+'</button><p class="ptitle">'+esc(p.type||p.category||'')+'</p><h2>'+esc(pn)+'</h2>'+(p._label?'<p class="ulab-note">'+RX.LABEL_NOTE+'</p>':'')+
      '<dl class="spec big">'+rows.map(function(r){return'<div><dt>'+r[0]+'</dt><dd>'+r[1]+'</dd></div>'}).join('')+'</dl>'+
      (s?'<a class="qv-src" href="'+esc(s.url)+'" target="_blank" rel="noopener">'+I(IC.file,16)+'<span><small>Source catalogue</small>'+esc(s.title)+(s.page?' · page '+s.page:'')+'</span>'+I(IC.ext,14)+'</a>':'')+
      '<div class="qv-act"><button class="btn primary" type="button" data-add="'+esc(pn)+'" data-label="Add to quote" data-label-in="✓ In quote">'+(RX.rfq.has(pn)?'✓ In quote':'Add to quote')+'</button><a class="btn soft" href="part.html?pn='+encodeURIComponent(pn)+'">Full specifications</a><button class="heart inline" type="button" data-save="'+esc(pn)+'">'+I(IC.heart,18)+'</button></div>'+
      '<p class="qv-note">'+(pic?'Printed on the catalogue page this part is listed on. The picture shows the product family — check the catalogue table for this exact part.':'The catalogue page has no product photo, so a plain drawing of the product type is shown instead.')+'</p></div></div>');
    m.classList.add('qvm');RX.saved.sync();RX.rfq.sync();
    /* no catalogue photo: a 3D drawing of the product type (drawn to the part's own sizes for bearings when they are known) */
    if(!pic&&RX.can3d())RX.load3d().then(function(R3){var fp=R3.forPart(p,RX.SPECS?RX.dims3d(p):null),media=m.querySelector('.qv-media');if(!fp||!media||!m.isConnected)return;
      var host=D.createElement('div');host.className='qv3';media.appendChild(host);var t=RX.modal3d(R3.turntable(host,{model:fp.model,intro:'build',full:{title:pn+' — 3D '+fp.what,caption:fp.exact?'Drawn to this part’s catalogue bore, outside diameter and width; rolling elements and cage are illustrative.':'A 3D drawing of the product type — not this exact part.'}}));if(!t){host.remove();return}
      media.classList.add('has3d');var tag=media.querySelector('.img-tag');if(tag)tag.textContent=fp.exact?'3D · drawn to catalogue sizes':'3D type drawing';
      var nt=m.querySelector('.qv-note');if(nt)nt.textContent=fp.exact?'Drawn to this part’s catalogue bore, outside diameter and width; balls and cage are illustrative. Drag to turn it.':'The catalogue page has no product photo, so a 3D drawing of the product type is shown — not this exact part. Drag to turn it.'}).catch(function(){})};
  D.addEventListener('click',function(e){var b=e.target.closest('[data-detail]');if(!b)return;e.preventDefault();var pn=b.getAttribute('data-detail');RX.details(pn);if(RX.box)RX.box.open(b.classList.contains('product-image')?b:null,pn)});

  /* ---------- products browser: "Refine results" sidebar · Cards | Table · chips · show more (home + search page) ---------- */
  var CAT_ORDER=['Bearings','Couplings','Chains','Motors'];
  RX.browser=function(host,o){o=o||{};var U=new URLSearchParams(o.url?location.search:''),list=[],xh=null,SV={},io=null;
    var S={q:U.get('q')||o.q||'',cats:U.get('cat')?U.get('cat').split(','):[],brands:U.get('brand')?U.get('brand').split(/[,|]/):[],types:U.get('type')?U.get('type').split('|'):[],
      bmin:U.get('bmin')||'',bmax:U.get('bmax')||'',pic:U.get('pic')==='1',saved:U.get('saved')==='1',sort:U.get('sort')||'',view:U.get('view')||store('rx_view')||'cards',n:24,moreB:false,moreT:false};
    host.innerHTML='<div class="catalog-layout"><aside class="filters" data-filters aria-label="Filters"><div class="filter-head"><span>Refine results</span><span class="filter-head-actions"><button type="button" data-freset>Reset</button><button class="filters-close" type="button" data-fclose aria-label="Close filters">'+I(IC.x,18)+'</button></span></div><div data-fbody></div><button class="btn primary filters-done" type="button" data-fclose>Show results</button></aside>'+
      '<div class="results"><div class="results-bar"><div class="results-top"><div class="count" data-count tabindex="-1" aria-live="polite">Loading the catalogue…</div><div class="results-tools"><button class="btn outline filters-toggle" type="button" data-fopen aria-expanded="false">Filters <span class="filter-badge" data-fbadge hidden></span></button>'+
      '<select data-sort aria-label="Sort parts"><option value="">Best match</option><option value="pic">Pictures first</option><option value="pn">Part number A–Z</option><option value="bore">Bore: small to large</option><option value="bored">Bore: large to small</option></select>'+
      '<div class="segmented" role="group" aria-label="Result view"><button type="button" data-view="cards">Cards</button><button type="button" data-view="table">Table</button></div></div></div><div class="chips" data-chips></div></div>'+
      '<h2 class="sr-only">Parts</h2><div data-xnote></div><div data-grid>'+RX.cardSkeleton(6)+'</div><div class="more" data-more></div></div></div><div class="sheet-scrim" data-scrim></div>';
    var $=function(s){return host.querySelector(s)},F=$('[data-filters]');
    function base(){var r=RX.search({q:S.q,bmin:S.bmin,bmax:S.bmax,sort:S.sort==='pn'?'pn':(S.sort==='bore'||S.sort==='bored')?'dim':'',dir:S.sort==='bored'?'desc':'asc'});xh=r.xhits;return r.rows}
    function pass(p,skip){if(skip!=='c'&&S.cats.length&&S.cats.indexOf(p.category)<0)return false;if(skip!=='b'&&S.brands.length&&S.brands.indexOf(p.brand)<0)return false;
      if(skip!=='t'&&S.types.length&&S.types.indexOf(p.type)<0)return false;if(skip!=='p'&&S.pic&&!RX.pic(p))return false;if(skip!=='s'&&S.saved&&!SV[p.partNumber])return false;return true}
    function opt(f,v,label,n,on){return'<label class="filter-option'+(n||on?'':' zero')+'"><input type="checkbox" data-f="'+f+'" value="'+esc(v)+'"'+(on?' checked':'')+'><span>'+esc(label)+'</span><span class="n">'+RX.fmt(n)+'</span></label>'}
    function counts(rows,skip,key){var c={};rows.forEach(function(p){if(pass(p,skip)){var k=key(p);if(k)c[k]=(c[k]||0)+1}});return c}
    function filters(rows){var cc=counts(rows,'c',function(p){return p.category}),bc=counts(rows,'b',function(p){return p.brand}),h='';
      h+='<fieldset class="filter-group"><legend>Category</legend>'+CAT_ORDER.map(function(c){return opt('c',c,c,cc[c]||0,S.cats.indexOf(c)>=0)}).join('')+'</fieldset>';
      var bl=Object.keys(bc).concat(S.brands.filter(function(b){return!bc[b]})).sort(function(a,b){return(bc[b]||0)-(bc[a]||0)||(a<b?-1:1)}),bshow=S.moreB?bl:bl.slice(0,8);S.brands.forEach(function(b){if(bshow.indexOf(b)<0)bshow.push(b)});
      h+='<fieldset class="filter-group"><legend>Brand</legend>'+bshow.map(function(b){return opt('b',b,b,bc[b]||0,S.brands.indexOf(b)>=0)}).join('')+(bl.length>8?'<button class="filter-more" type="button" data-fmore="b">'+(S.moreB?'Show fewer':'Show all '+bl.length+' brands')+'</button>':'')+'</fieldset>';
      if(S.cats.length||S.q){var tc=counts(rows,'t',function(p){return p.type}),tl=Object.keys(tc).concat(S.types.filter(function(t){return!tc[t]})).sort(function(a,b){return(tc[b]||0)-(tc[a]||0)||(a<b?-1:1)}),tshow=S.moreT?tl:tl.slice(0,8);S.types.forEach(function(t){if(tshow.indexOf(t)<0)tshow.push(t)});
        if(tl.length>1||S.types.length)h+='<fieldset class="filter-group"><legend>Product type</legend>'+tshow.map(function(t){return opt('t',t,t,tc[t]||0,S.types.indexOf(t)>=0)}).join('')+(tl.length>8?'<button class="filter-more" type="button" data-fmore="t">'+(S.moreT?'Show fewer':'Show all '+tl.length+' types')+'</button>':'')+'</fieldset>'}
      else h+='<fieldset class="filter-group"><legend>Product type</legend><p class="filter-hint">Pick a category to see its product types.</p></fieldset>';
      h+='<fieldset class="filter-group"><legend>Bore (mm)</legend><div class="range"><input type="number" inputmode="decimal" min="0" step="any" placeholder="Min" data-bmin value="'+esc(S.bmin)+'" aria-label="Minimum bore in mm"><span>–</span><input type="number" inputmode="decimal" min="0" step="any" placeholder="Max" data-bmax value="'+esc(S.bmax)+'" aria-label="Maximum bore in mm"></div><p class="filter-hint">Only parts whose catalogue states the bore with a unit.</p></fieldset>';
      var pc=0,sc=0;rows.forEach(function(p){if(pass(p,'p')&&RX.pic(p))pc++;if(pass(p,'s')&&SV[p.partNumber])sc++});
      h+='<fieldset class="filter-group"><legend>Show</legend>'+opt('p','1','With a catalogue picture',pc,S.pic)+opt('s','1','Saved parts only',sc,S.saved)+'</fieldset>';
      $('[data-fbody]').innerHTML=h;var nf=S.cats.length+S.brands.length+S.types.length+(S.bmin||S.bmax?1:0)+(S.pic?1:0)+(S.saved?1:0),fb=$('[data-fbadge]');fb.textContent=nf;fb.hidden=!nf}
    function chips(){var c=[],x=function(k,v,l){c.push('<button class="chip" type="button" data-chip="'+k+'" data-v="'+esc(v)+'">'+esc(l)+' <span aria-hidden="true">✕</span><span class="sr-only">Remove filter</span></button>')};
      if(S.q)x('q','','“'+S.q+'”');S.cats.forEach(function(v){x('c',v,v)});S.brands.forEach(function(v){x('b',v,v)});S.types.forEach(function(v){x('t',v,v)});
      if(S.bmin||S.bmax)x('bore','','Bore '+(S.bmin||'0')+'–'+(S.bmax||'∞')+' mm');if(S.pic)x('p','','With picture');if(S.saved)x('s','','Saved');
      $('[data-chips]').innerHTML=c.length?c.join('')+(c.length>1?'<button class="chip clear" type="button" data-freset>Clear all</button>':''):''}
    function sync(){if(!o.url)return;var u=new URLSearchParams();if(S.q)u.set('q',S.q);if(S.cats.length)u.set('cat',S.cats.join(','));if(S.brands.length)u.set('brand',S.brands.join(','));if(S.types.length)u.set('type',S.types.join('|'));
      if(S.bmin)u.set('bmin',S.bmin);if(S.bmax)u.set('bmax',S.bmax);if(S.pic)u.set('pic','1');if(S.saved)u.set('saved','1');if(S.sort)u.set('sort',S.sort);if(S.view!=='cards')u.set('view',S.view);
      var qs=u.toString();try{history.replaceState(null,'',location.pathname+(qs?'?'+qs:'')+location.hash)}catch(e){}}
    function page(from){var sl=list.slice(from,S.n),g=$('[data-grid]');
      if(S.view==='table'){g.innerHTML=RX.table(list.slice(0,S.n),{sort:S.sort==='pn'?'pn':S.sort==='bore'||S.sort==='bored'?'dim':'',dir:S.sort==='bored'?'desc':'asc'});RX.selSync();RX.motion.stagger(Array.prototype.slice.call(g.querySelectorAll('tbody tr'),from))}
      else{var old=from?null:RX.motion.measure(g);if(!from)g.innerHTML='<div class="products">'+sl.map(RX.card).join('')+'</div>';else g.firstChild.insertAdjacentHTML('beforeend',sl.map(RX.card).join(''));RX.motion.stagger(Array.prototype.slice.call(g.firstChild.children,from));if(old)RX.motion.flip(g,old)}
      var left=list.length-S.n,mb=$('[data-more]');mb.innerHTML=left>0?'<button class="btn soft" type="button" data-moreload>Show more parts <span class="muted-on">('+RX.fmt(left)+' more)</span></button>':(list.length>24?'<p class="end">That’s all '+RX.fmt(list.length)+' parts.</p>':'');
      if(io){io.disconnect();var b=mb.querySelector('[data-moreload]');if(b&&S.n<240)io.observe(b)}}
    /* o.lazy (home page): the catalogue loads when the browser comes near the screen or the visitor uses it — not on page load */
    var ready=false,started=false;function start(){if(started)return;started=true;Promise.all([RX.parts(),RX.xref()]).then(function(){ready=true;render()})}
    function render(){if(!ready){start();return}SV={};RX.saved.all().forEach(function(pn){SV[pn]=1});var rows=base();list=rows.filter(function(p){return pass(p)});
      /* browsing without a query: a varied gallery — one part per catalogue picture, categories taken in turn, then the rest */
      if(!S.q&&!S.sort){var seenP={},firsts={},rest=[],nopic=[];list.forEach(function(p){var pc=RX.pic(p);if(!pc){nopic.push(p);return}if(seenP[pc.id]){rest.push(p);return}seenP[pc.id]=1;(firsts[p.category]=firsts[p.category]||[]).push(p)});
        var out=[],cs=CAT_ORDER.filter(function(c){return firsts[c]}),i=0,more=true;while(more){more=false;cs.forEach(function(c){if(firsts[c][i]){out.push(firsts[c][i]);more=true}});i++}list=out.concat(rest,nopic)}
      if(S.sort==='pic')list=list.map(function(p,i){return[p,i]}).sort(function(a,b){return(RX.pic(b[0])?1:0)-(RX.pic(a[0])?1:0)||a[1]-b[1]}).map(function(x){return x[0]});
      filters(rows);chips();S.n=Math.max(24,Math.min(S.n,24));$('[data-sort]').value=S.sort;host.querySelectorAll('[data-view]').forEach(function(b){var on=b.getAttribute('data-view')===S.view;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)});RX.motion.pill(host.querySelector('.segmented'));
      var n=list.length,ce=$('[data-count]'),n0=ce._n;ce._n=n;ce.innerHTML='<strong>'+RX.fmt(n0!=null?n0:n)+'</strong> part'+(n===1?'':'s')+(S.q?' for “'+esc(S.q)+'”':'')+(n?'':'');if(n0!=null)RX.motion.roll(ce.querySelector('strong'),n0,n);
      var xn=$('[data-xnote]');xn.innerHTML=xh&&xh.length?'<div class="xnote">'+I(IC.xref,16)+'<span><b>'+esc(xh[0].brand+' '+xh[0].competitorPN)+'</b> cross-references to Rexnord '+xh.slice(0,3).map(function(x){return'<a href="part.html?pn='+encodeURIComponent(x.rexnordPN)+'">'+esc(x.rexnordPN)+'</a>'}).join(', ')+' — verified interchange.</span></div>':'';
      if(!n){var dm=S.q?RX.didYouMean(norm(S.q)):[];$('[data-grid]').innerHTML='<div class="empty-g"><h3>No parts match.</h3><p>'+(dm.length?'Did you mean '+dm.map(function(d){return'<a href="#" data-dym="'+esc(d)+'">'+esc(d)+'</a>'}).join(', ')+'? ':'')+'Loosen a filter, or send us the number — our engineers check the manufacturer catalogues for you.</p><div class="row"><button class="btn soft" type="button" data-freset>Reset filters</button>'+(S.q?'<button class="btn primary" type="button" data-quote="'+esc(S.q)+'">Ask for “'+esc(S.q)+'”</button>':'<a class="btn primary" href="rfq.html">Ask our engineers</a>')+'</div></div>';$('[data-more]').innerHTML='';sync();if(o.onRender)o.onRender(S,list);return}
      page(0);sync();if(o.onRender)o.onRender(S,list)}
    function reset(){S.q=o.keepQ?S.q:'';S.cats=[];S.brands=[];S.types=[];S.bmin='';S.bmax='';S.pic=false;S.saved=false;S.n=24;render()}
    function sheet(on){F.classList.toggle('open',on);$('[data-scrim]').classList.toggle('show',on);$('[data-fopen]').setAttribute('aria-expanded',on);D.body.classList.toggle('sheet-open',on)}
    host.addEventListener('change',function(e){var t=e.target,f=t.getAttribute('data-f');
      if(f){var v=t.value,arr=f==='c'?S.cats:f==='b'?S.brands:f==='t'?S.types:null;if(arr){var i=arr.indexOf(v);if(t.checked&&i<0)arr.push(v);if(!t.checked&&i>=0)arr.splice(i,1);if(f==='c')S.types=[]}else if(f==='p')S.pic=t.checked;else if(f==='s')S.saved=t.checked;S.n=24;render();return}
      if(t.hasAttribute('data-bmin')||t.hasAttribute('data-bmax')){S.bmin=$('[data-bmin]').value;S.bmax=$('[data-bmax]').value;S.n=24;render();return}
      if(t.hasAttribute('data-sort')){S.sort=t.value;S.n=24;render()}});
    host.addEventListener('click',function(e){var t=e.target,b;
      if((b=t.closest('[data-view]'))){var nv=b.getAttribute('data-view');if(nv===S.view)return;S.view=nv;store('rx_view',S.view);RX.motion.swap(render);return}
      if((b=t.closest('[data-fmore]'))){if(b.getAttribute('data-fmore')==='b')S.moreB=!S.moreB;else S.moreT=!S.moreT;render();return}
      if(t.closest('[data-freset]')){reset();return}
      if(t.closest('[data-fopen]')){sheet(true);return}if(t.closest('[data-fclose]')||t.closest('[data-scrim]')){sheet(false);return}
      if((b=t.closest('[data-moreload]'))){var from=S.n;S.n+=24;page(from);return}
      if((b=t.closest('[data-dym]'))){e.preventDefault();S.q=b.getAttribute('data-dym');render();return}
      if((b=t.closest('th[data-sort]'))){var k=b.getAttribute('data-sort');S.sort=k==='pn'?'pn':(S.sort==='bore'?'bored':'bore');render();return}
      if((b=t.closest('[data-chip]'))){var k2=b.getAttribute('data-chip'),v=b.getAttribute('data-v');if(k2==='q')S.q='';else if(k2==='c')S.cats.splice(S.cats.indexOf(v),1);else if(k2==='b')S.brands.splice(S.brands.indexOf(v),1);else if(k2==='t')S.types.splice(S.types.indexOf(v),1);
        else if(k2==='bore'){S.bmin='';S.bmax=''}else if(k2==='p')S.pic=false;else if(k2==='s')S.saved=false;S.n=24;render();if(o.onQuery&&k2==='q')o.onQuery('')}});
    /* auto-load only where the results are the whole page (search); on the home page the sections below must stay reachable */
    if(o.autoload&&'IntersectionObserver' in W)io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){var b=en.target;io.unobserve(b);var from=S.n;S.n+=24;page(from)}})},{rootMargin:'400px 0px'});
    var api={state:S,render:render,set:function(k,v){S[k]=v;S.n=24;render()},query:function(q){S.q=q;S.n=24;render()},cats:function(c){S.cats=c;S.types=[];S.n=24;render()}};
    RX.motion.drag({host:F,sheet:function(){return F},scroller:function(){return F},scrim:function(){return $('[data-scrim]')},active:function(){return F.classList.contains('open')},close:function(){sheet(false)}});
    if(o.lazy&&'IntersectionObserver' in W){var lz=new IntersectionObserver(function(es){if(es.some(function(en){return en.isIntersecting})){lz.disconnect();start()}},{rootMargin:'200px 0px'});
      /* measured once pictures and fonts have settled — earlier the page is shorter and the browser looks closer than it is */
      if(D.readyState==='complete')lz.observe(host);else W.addEventListener('load',function(){lz.observe(host)},{once:true})}else start();
    return api};

  /* ---------- motion (GROZ-style, plain): intro · hero entrance + parallax · scroll progress · reveals · fly-to-quote ----------
     Only when motion is welcome (html.mo). Nothing is ever left hidden: reveals have a failsafe, the intro has a CSS
     failsafe and a Skip button, and with reduced motion none of this runs. */
  var MO_OK=!reduce;if(MO_OK)D.documentElement.classList.add('mo');
  RX.motion={};
  RX.motion.intro=function(){var de=D.documentElement;if(!de.classList.contains('intro'))return;
    var balls='';for(var k=0;k<8;k++){var a=k*Math.PI/4;balls+='<circle class="ib-b" style="--k:'+k+'" cx="'+(60+38*Math.cos(a)).toFixed(1)+'" cy="'+(60+38*Math.sin(a)).toFixed(1)+'" r="7.5"/>'}
    var ov=D.createElement('div');ov.className='intro-ov';ov.setAttribute('aria-hidden','true');
    ov.innerHTML='<div class="intro-c"><svg class="intro-bear" viewBox="0 0 120 120"><circle class="ib-o" cx="60" cy="60" r="52"/><g class="ib-g">'+balls+'</g><circle class="ib-i" cx="60" cy="60" r="24"/><circle class="ib-h" cx="60" cy="60" r="13"/></svg>'+
      '<div class="intro-word">'+'REXNORD'.split('').map(function(c,i){return'<span style="--k:'+i+'">'+c+'</span>'}).join('')+'</div><div class="intro-tag">Genuine Regal Rexnord · in India since 1993</div></div><button class="intro-skip" type="button">Skip intro →</button>';
    D.body.appendChild(ov);var done=false;
    function end(){if(done)return;done=true;ov.classList.add('out');de.classList.remove('intro');setTimeout(function(){ov.remove()},700)}
    ov.querySelector('.intro-skip').onclick=end;D.addEventListener('keydown',function k(e){if(e.key==='Escape'||e.key===' '){end();D.removeEventListener('keydown',k)}});setTimeout(end,2500)};
  /* reveal on scroll: section heads, tiles, rows. Failsafe: if the observer never reports, show everything. */
  RX.motion.reveal=function(root){if(!MO_OK)return;var els=[],groups=['.trust-item','.section-head','.cat','.quote-card','.catalogue-row','.about-g .box','.shead-g','.gfoot-in'];
    groups.forEach(function(sel){(root||D).querySelectorAll(sel).forEach(function(el,i){if(el.closest('.ghero')||el.classList.contains('rv'))return;el.classList.add('rv');el.style.setProperty('--d',Math.min(i,7)*70+'ms');els.push(el)})});
    if(!('IntersectionObserver' in W)){els.forEach(function(e){e.classList.add('in')});return}
    var seen=0,io=new IntersectionObserver(function(es){seen++;es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target)}})},{rootMargin:'0px 0px -8% 0px'});
    els.forEach(function(e){io.observe(e)});setTimeout(function(){if(!seen)els.forEach(function(e){e.classList.add('in')})},3000)};
  /* cards and table rows come in one after another */
  RX.motion.stagger=function(nodes){if(!MO_OK)return;Array.prototype.forEach.call(nodes,function(n,i){n.style.setProperty('--ad',Math.min(i,12)*38+'ms')})};
  /* seamless changes: pages cross-fade under a header that stays put (CSS @view-transition); on one page, Cards ↔ Table
     and light ↔ dark cross-fade (RX.motion.swap). Browsers without View Transitions simply switch as before. */
  RX.motion.swap=function(fn){var de=D.documentElement;if(!MO_OK||!D.startViewTransition||D.visibilityState!=='visible'){fn();return}
    var t,off=function(){de.classList.remove('vt-x')};de.classList.add('vt-x');try{t=D.startViewTransition(fn)}catch(e){off();fn();return}t.finished.then(off,off)};
  /* an open window or sheet fades away with the page, so the header must not jump above it */
  W.addEventListener('pageswap',function(e){var top=D.querySelector('.top');if(!e.viewTransition||!top)return;
    if((MO&&MO.classList.contains('show'))||D.querySelector('.drawer.open')||D.body.classList.contains('sheet-open'))top.style.viewTransitionName='none'});
  W.addEventListener('pagereveal',function(e){var top=D.querySelector('.top');if(top)top.style.viewTransitionName='';if(e.viewTransition&&!top)e.viewTransition.skipTransition()});
  /* pictures fade in once they have loaded instead of popping in (CSS keeps them hidden only inside the results grid) */
  ['load','error'].forEach(function(ev){D.addEventListener(ev,function(e){var t=e.target;if(t&&t.tagName==='IMG')t.classList.add('ld')},true)});
  /* ---------- motion, round 2: everything here only smooths a change that already happens; nothing waits on it ---------- */
  var EASE='cubic-bezier(.2,.8,.2,1)';
  function inView(el,pad){var r=el&&el.getBoundingClientRect();pad=pad||0;return!!r&&r.width>0&&r.bottom>-pad&&r.top<W.innerHeight+pad}
  /* the picture glides between the results (or the quick look) and the part's own page, both ways: the old page
     names its picture "rx-pic" on pageswap, the new page names the same part's picture on pagereveal */
  function pnOf(url){try{var u=new URL(url,location.href);return/\/part(\.html)?$/.test(u.pathname)?u.searchParams.get('pn'):null}catch(e){return null}}
  function picFor(pn,any){if(!pn)return null;var qs='"'+pn.replace(/["\\]/g,'\\$&')+'"',c=[];
    if(MO&&MO.classList.contains('show')&&MO.querySelector('[data-add='+qs+']'))c.push(MO.querySelector('.qv-media img'));
    c.push(D.querySelector('.product[data-pn='+qs+'] .product-image img'));if(pnOf(location.href)===pn)c.push(D.querySelector('.pfig img'));
    for(var i=0;i<c.length;i++){var m=c[i];if(m&&(any||(m.complete&&m.naturalWidth))&&inView(m))return m}return null}
  var named=null,vtDone=Promise.resolve();
  function unname(){if(named){named.style.viewTransitionName='';named=null}}
  W.addEventListener('pageswap',function(e){unname();try{sessionStorage.removeItem('rx_pic')}catch(x){}if(!e.viewTransition)return;
    var to=e.activation&&e.activation.entry&&e.activation.entry.url,pn=pnOf(to)||pnOf(location.href),img=picFor(pn);
    if(img){named=img;img.style.viewTransitionName='rx-pic';try{sessionStorage.setItem('rx_pic',JSON.stringify({pn:pn,src:img.currentSrc||img.src}))}catch(x){}}});
  W.addEventListener('pagereveal',function(e){unname();var st=null;try{st=JSON.parse(sessionStorage.getItem('rx_pic')||'null');sessionStorage.removeItem('rx_pic')}catch(x){}
    if(!e.viewTransition)return;var done=e.viewTransition.finished.catch(function(){});vtDone=Promise.race([done,new Promise(function(r){setTimeout(r,900)})]);
    var img=st&&picFor(st.pn,true);if(img){named=img;img.style.viewTransitionName='rx-pic';done.then(unname)}});
  /* the part page holds its full render until the page change has finished, so the picture is not swapped mid-glide */
  RX.motion.settled=function(){return new Promise(function(r){requestAnimationFrame(function(){r()})}).then(function(){return vtDone})};

  /* results rearrange: parts that stay slide to their new place, parts that go fade out, new ones fade in */
  RX.motion.measure=function(g){if(!MO_OK)return null;var m={},n=0;g.querySelectorAll('.products>.product:not(.sk)').forEach(function(el){if(n>40||!inView(el,120))return;var pn=el.getAttribute('data-pn');if(!pn)return;m[pn]={r:el.getBoundingClientRect(),el:el.cloneNode(true)};n++});return n?m:null};
  RX.motion.flip=function(g,old){if(!old||!D.body.animate)return;var keep={},layer=null;
    g.querySelectorAll('.products>.product').forEach(function(el){var o=old[el.getAttribute('data-pn')];if(!o)return;keep[el.getAttribute('data-pn')]=1;el.style.animation='none';
      var r=el.getBoundingClientRect(),dx=o.r.left-r.left,dy=o.r.top-r.top;if((dx||dy)&&Math.abs(dy)<W.innerHeight*1.5)el.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:420,easing:EASE})});
    Object.keys(old).forEach(function(pn){if(keep[pn])return;var o=old[pn];if(!layer){layer=D.createElement('div');layer.className='flip-out';layer.setAttribute('aria-hidden','true');D.body.appendChild(layer)}
      var c=o.el;c.style.cssText='position:fixed;margin:0;left:'+o.r.left+'px;top:'+o.r.top+'px;width:'+o.r.width+'px;height:'+o.r.height+'px;animation:none';layer.appendChild(c);
      c.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.94)'}],{duration:240,easing:EASE,fill:'forwards'})});
    if(layer)setTimeout(function(){layer.remove()},300)};

  /* sliding highlight under the selected option of a segmented control or tab row */
  function pillPlace(box,anim){var p=box.querySelector(':scope>.mpill'),on=box.querySelector(':scope>.active,:scope>[aria-selected="true"]');if(!p)return;
    if(!on||!on.offsetWidth){p.style.opacity='0';p._at=0;return}var fresh=!anim||!p._at;if(fresh)p.style.transition='none';
    p.style.opacity='';p.style.width=on.offsetWidth+'px';p.style.height=on.offsetHeight+'px';p.style.transform='translate('+on.offsetLeft+'px,'+on.offsetTop+'px)';
    if(fresh){void p.offsetWidth;p.style.transition=''}p._at=1}
  RX.motion.pill=function(box){if(!box)return;var p=box.querySelector(':scope>.mpill');
    if(!p){p=D.createElement('span');p.className='mpill';p.setAttribute('aria-hidden','true');box.insertBefore(p,box.firstChild);box.classList.add('has-pill');
      /* first placement waits for the browser's own layout (the observer reports after it) — never forces one while the page is building */
      if(W.ResizeObserver){new ResizeObserver(function(){pillPlace(box,false)}).observe(box);return}}
    pillPlace(box,true)};

  /* a number rolls to its new value */
  RX.motion.roll=function(el,from,to){if(!el)return;if(!MO_OK||from===to){el.textContent=RX.fmt(to);return}var t0=performance.now(),id=(el._roll=(el._roll||0)+1);
    (function step(now){if(el._roll!==id)return;var k=Math.min(1,(now-t0)/450),e=1-Math.pow(1-k,3);el.textContent=RX.fmt(Math.round(from+(to-from)*e));if(k<1)requestAnimationFrame(step)})(t0);
    setTimeout(function(){if(el._roll===id)el.textContent=RX.fmt(to)},520)};

  /* quote list: new lines slide in, removed lines fold away, a changed quantity rolls */
  RX.motion.lines=function(ul,a){var prev=ul._q,now={};a.forEach(function(l){now[l.pn]=String(l.qty)});ul._q=now;if(!prev||!MO_OK||!D.body.animate)return;var k=0;
    ul.querySelectorAll(':scope>li').forEach(function(li){var inp=li.querySelector('[data-qty]'),pn=inp&&inp.getAttribute('data-qty');if(!pn)return;
      if(!(pn in prev)){if(inView(li))li.animate([{opacity:0,transform:'translateX(22px)'},{opacity:1,transform:'none'}],{duration:320,easing:EASE,delay:Math.min(k++,6)*45,fill:'backwards'})}
      else if(prev[pn]!==now[pn]){var up=(parseInt(now[pn])||0)>(parseInt(prev[pn])||0);inp.animate([{transform:'translateY('+(up?'70%':'-70%')+')',opacity:0},{transform:'none',opacity:1}],{duration:220,easing:EASE})}})};
  RX.motion.fold=function(li,done){var once=false,fin=function(){if(!once){once=true;done()}};if(!li||!MO_OK||!li.animate||!inView(li)){fin();return}
    var h=li.offsetHeight;li.style.overflow='hidden';li.style.pointerEvents='none';
    li.animate([{height:h+'px',opacity:1,transform:'none'},{height:'0px',opacity:0,transform:'translateX(26px)',paddingTop:'0px',paddingBottom:'0px',borderTopWidth:'0px',borderBottomWidth:'0px',marginTop:'-8px'}],{duration:260,easing:EASE,fill:'forwards'}).onfinish=fin;setTimeout(fin,450)};

  /* search suggestions: the keyboard highlight glides from row to row */
  RX.motion.sugPill=function(box,row){if(!box||!row)return;var p=box.querySelector(':scope>.sugpill');
    if(!p){p=D.createElement('span');p.className='sugpill';p.setAttribute('aria-hidden','true');box.insertBefore(p,box.firstChild);box.classList.add('has-sp');p.style.transition='none'}
    p.style.top=row.offsetTop+'px';p.style.height=row.offsetHeight+'px';if(p.style.transition==='none'){void p.offsetWidth;p.style.transition=''}};

  /* phones: drag a sheet or window down to close it (follows the finger; let go past a third of the way, or flick) */
  RX.motion.drag=function(o){var el,y0=0,t0=0,dy=0,on=false,dead=false;
    o.host.addEventListener('touchstart',function(e){el=o.sheet();if(!el||e.touches.length!==1||!o.active()||!D.body.animate)return;var sc=o.scroller();if(sc&&sc.scrollTop>0)return;
      if(e.target.closest('input,textarea,select,.range'))return;y0=e.touches[0].clientY;t0=performance.now();dy=0;on=false;dead=false},{passive:true});
    o.host.addEventListener('touchmove',function(e){if(!el||dead||!t0)return;var d=e.touches[0].clientY-y0;
      if(!on){if(d<-4){dead=true;return}var sc=o.scroller();if(d>8&&!(sc&&sc.scrollTop>0)){on=true;el.style.transition='none';el.getAnimations&&el.getAnimations().forEach(function(a){a.cancel()})}else return}
      e.preventDefault();dy=Math.max(0,d-8);el.style.transform='translateY('+dy+'px)';if(o.scrim){var s=o.scrim();if(s)s.style.opacity=String(Math.max(.15,1-dy/(el.offsetHeight*1.1)))}},{passive:false});
    o.host.addEventListener('touchend',function(){if(!el||!on){t0=0;return}var v=dy/Math.max(1,performance.now()-t0);t0=0;on=false;var s=o.scrim&&o.scrim(),h=el.offsetHeight,cur=dy,x=el;
      if(dy>Math.min(140,h/3)||(v>.6&&dy>30)){x.animate([{transform:'translateY('+cur+'px)'},{transform:'translateY('+(W.innerHeight)+'px)'}],{duration:220,easing:'cubic-bezier(.3,0,.8,.6)',fill:'forwards'}).onfinish=function(){o.close();x.getAnimations().forEach(function(a){a.cancel()});x.style.transform='';x.style.transition='';if(s){s.style.opacity='';s.style.transition=''}};if(s){s.style.transition='opacity .22s';s.style.opacity='0'}}
      else{x.style.transform='';x.style.transition='';x.animate([{transform:'translateY('+cur+'px)'},{transform:'none'}],{duration:320,easing:EASE});if(s){s.style.transition='opacity .3s';s.style.opacity=''}}});
    o.host.addEventListener('touchcancel',function(){if(el&&on){el.style.transform='';el.style.transition='';var s=o.scrim&&o.scrim();if(s)s.style.opacity=''}on=false;t0=0})};
  RX.motion.dragModal=function(mo){RX.motion.drag({host:mo,sheet:function(){return mo.firstChild},scroller:function(){return mo},scrim:function(){return null},
    active:function(){return mo.classList.contains('show')&&W.matchMedia('(pointer:coarse)').matches},
    close:function(){if(RX.box)RX.box.stop();mo.classList.remove('in','show');mo.style.opacity='';D.body.style.overflow=''}})};

  /* catalogues open like a book: the cover swings open, then the PDF opens in a new tab */
  D.addEventListener('click',function(ev){var a=ev.target.closest('a.catalogue-row,.cl a[target="_blank"]:not([download])');
    if(!a||!MO_OK||ev.defaultPrevented||ev.button||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey||!D.body.animate)return;
    var row=a.closest('.catalogue-row,.cl')||a,from=row.querySelector('.cover')||row.querySelector('.pi')||a,r=from.getBoundingClientRect();if(!inView(from))return;ev.preventDefault();
    var url=a.href,ci=row.querySelector('.cover img'),src=ci&&ci.complete&&ci.naturalWidth?(ci.currentSrc||ci.src):'',title=((row.querySelector('b')||{}).textContent||'').trim();
    var H=Math.round(Math.min(300,W.innerHeight*.46)),Wd=Math.round(H*.74),L=(W.innerWidth-Wd)/2,T=(W.innerHeight-H)/2,opened=false;
    function open(){if(opened)return;opened=true;var w=W.open(url,'_blank');if(w){try{w.opener=null}catch(x){}}else location.href=url}
    var lay=D.createElement('div');lay.className='book';lay.setAttribute('aria-hidden','true');
    lay.innerHTML='<div class="bk-veil"></div><div class="bk" style="left:'+L+'px;top:'+T+'px;width:'+Wd+'px;height:'+H+'px"><div class="bk-pages"><span class="bk-t">'+esc(title)+'</span><i></i><i></i><i></i><i></i><i style="width:60%"></i></div>'+
      '<div class="bk-cover"><span class="bk-f">'+(src?'<img src="'+esc(src)+'" alt="">':'<span class="bk-brand"><span class="brand-mark">R</span>REXNORD</span><span class="bk-ct">'+esc(title)+'</span>')+'</span><span class="bk-in"></span></div></div>';
    D.body.appendChild(lay);var bk=lay.querySelector('.bk'),cv=lay.querySelector('.bk-cover'),s=Math.max(.08,r.width/Wd),dx=r.left+r.width/2-(L+Wd/2),dy=r.top+r.height/2-(T+H/2);
    lay.querySelector('.bk-veil').animate([{opacity:0,easing:'ease-out'},{opacity:1,offset:.25},{opacity:1,offset:.74,easing:'ease-in'},{opacity:0}],{duration:1000,fill:'forwards'});
    bk.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+s+')',opacity:1,easing:EASE},{transform:'none',opacity:1,offset:.34},{transform:'none',opacity:1,offset:.74,easing:'ease-in'},{transform:'scale(1.1)',opacity:0}],{duration:1000,fill:'forwards'});
    cv.animate([{transform:'rotateY(0deg)'},{transform:'rotateY(0deg)',offset:.3,easing:'cubic-bezier(.45,.05,.25,1)'},{transform:'rotateY(-158deg)',offset:.7},{transform:'rotateY(-158deg)'}],{duration:1000,fill:'forwards'});
    setTimeout(open,700);setTimeout(function(){lay.remove()},1100)});

  /* bearing loading sign (used where the page really waits for data) */
  RX.loader=function(label){var b='';for(var k=0;k<8;k++){var an=k*Math.PI/4;b+='<circle cx="'+(24+15*Math.cos(an)).toFixed(1)+'" cy="'+(24+15*Math.sin(an)).toFixed(1)+'" r="3.6"/>'}
    return'<div class="rxload" role="status"><svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true"><circle class="o" cx="24" cy="24" r="21.5"/><g class="b">'+b+'</g><circle class="i" cx="24" cy="24" r="8.5"/></svg><span>'+esc(label||'Loading…')+'</span></div>'};
  /* thin progress line + hero parallax (rAF-throttled, passive) */
  RX.motion.scroll=function(){var bar=D.createElement('div');bar.className='scroll-progress';bar.setAttribute('aria-hidden','true');D.body.appendChild(bar);
    var tiles=D.querySelectorAll('.ghero-tile'),copy=D.querySelector('.ghero-copy'),cue=D.querySelector('.scroll-cue'),F=[.05,.11,.08,.14],tk=false;
    function f(){tk=false;var y=W.scrollY,h=D.documentElement.scrollHeight-W.innerHeight;bar.style.transform='scaleX('+(h>0?Math.min(1,y/h):0)+')';
      if(MO_OK&&y<900){tiles.forEach(function(t,i){t.style.translate='0 '+(-y*F[i%4]).toFixed(1)+'px'});if(copy)copy.style.translate='0 '+(y*.04).toFixed(1)+'px'}
      if(cue)cue.classList.toggle('gone',y>40)}
    W.addEventListener('scroll',function(){if(!tk){tk=true;requestAnimationFrame(f)}},{passive:true});tk=true;requestAnimationFrame(f)};
  /* add to quote: the card's picture flies into the Quote button, which bounces when it lands */
  D.addEventListener('click',function(ev){var b=ev.target.closest('[data-add]');if(!b||!MO_OK||b.classList.contains('flash'))return;var pn=b.getAttribute('data-add');if(RX.rfq.has(pn)&&!b.hasAttribute('data-qty'))return;
    var box=b.closest('.product,.qv,.pgrid'),img=box&&box.querySelector('.product-image img,.product-image .art,.qv-media img,.qv-media .art,.pfig img,.pfig .art');
    var tg=[D.getElementById('rfqBtn'),D.querySelector('.mobile-quote')].filter(function(t){return t&&t.offsetParent})[0];if(!img||!tg||!img.animate)return;
    var a=img.getBoundingClientRect(),z=tg.getBoundingClientRect();if(!a.width)return;var c=img.cloneNode(true);c.setAttribute('class','fly');
    c.style.cssText='position:fixed;left:'+a.left+'px;top:'+a.top+'px;width:'+a.width+'px;height:'+a.height+'px;z-index:120;pointer-events:none;object-fit:contain;color:#8a8a92';D.body.appendChild(c);
    var dx=z.left+z.width/2-(a.left+a.width/2),dy=z.top+z.height/2-(a.top+a.height/2),s=Math.max(.08,24/Math.max(a.width,a.height));
    var an=c.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:'translate('+dx*.55+'px,'+(dy*.55-60)+'px) scale('+(.5+s/2)+')',opacity:.95,offset:.55},{transform:'translate('+dx+'px,'+dy+'px) scale('+s+')',opacity:.2}],{duration:720,easing:'cubic-bezier(.5,0,.3,1)'});
    an.onfinish=function(){c.remove();RX.cartPop();restart(tg,'got');setTimeout(function(){tg.classList.remove('got')},450)}},true);

  /* ---------- open / close box (GROZ unboxing) ----------
     Opening a part from its card picture: the picture tile becomes a Rexnord carton that tilts toward you and opens
     its flaps, the part rises out and flies to its place in the quick look, and the specs fade up. Closing plays it
     backwards into the card. Everything is measured once, then runs on Web Animations (transform and opacity only).
     Skipped without motion, for cards off screen, and on any error (the quick look then opens and closes as usual). */
  RX.box=(function(){
    var U={lift:320,rise:160,out:420,fly:340,specs:520,step:30,spec:260,max:6},
        C={fly:0,flyDur:300,modal:40,modalDur:260,back:120,backDur:280,boxIn:0,boxInDur:140,sink:300,sinkDur:200,flaps:420,flapsDur:240,land:520,landDur:240,out:700,outDur:160},
        EO='cubic-bezier(.2,.8,.2,1)',cur=null,shut=null,lastPn=null;
    function seen(r){return r.width>0&&r.bottom>40&&r.top<W.innerHeight-40}
    function endAt(anims){return Math.max.apply(null,anims.map(function(a){return a.effect.getComputedTiming().endTime}))}
    /* start together once the picture copies are decoded (at most ~150 ms) */
    function go(anims,layer,ok){anims.forEach(function(a){a.pause()});
      var imgs=[].slice.call(layer.querySelectorAll('img')),wait=new Promise(function(res){setTimeout(res,150)});
      Promise.race([Promise.all(imgs.map(function(i){return i.decode?i.decode().catch(function(){}):0})),wait]).then(function(){if(ok())anims.forEach(function(a){a.play()})})}
    /* the carton over the card's picture tile (rect r), with two copies of the quick-look picture: one inside the box,
       one that flies between the box and the quick look */
    function carton(r,stage,small){var sr=stage.getBoundingClientRect(),h=r.height,w=Math.min(r.width,Math.round(h*1.25)),d=Math.round(Math.min(w,h)*.55),left=r.left+(r.width-w)/2;
      var layer=D.createElement('div');layer.className='unbox';layer.setAttribute('aria-hidden','true');
      layer.innerHTML='<div class="ub-stage" style="left:'+left+'px;top:'+r.top+'px;width:'+w+'px;height:'+h+'px;--d:'+d+'px;--h:'+h+'px"><div class="ub-box">'+
        '<div class="ub-face ub-back"></div><div class="ub-face ub-left"></div><div class="ub-face ub-right"></div><div class="ub-glow"></div>'+
        '<div class="ub-face ub-front"><span class="brand-mark">R</span><span>REXNORD</span></div><div class="ub-flap ub-flap-f"></div><div class="ub-flap ub-flap-b"></div></div></div>';
      var bs=layer.firstChild,box=bs.firstChild;
      function copy(cls){var el=stage.cloneNode(true);el.classList.add(cls);el.style.width=sr.width+'px';el.style.height=sr.height+'px';
        el.querySelectorAll('.img-tag').forEach(function(x){x.remove()});el.querySelectorAll('img').forEach(function(i){i.alt='';i.removeAttribute('loading');if(small)i.src=small});return el}
      var item=copy('ub-item'),k=Math.min(w*.72/sr.width,h*.8/sr.height);item.style.left=(w-sr.width)/2+'px';item.style.top=(h-sr.height)/2+'px';box.insertBefore(item,box.querySelector('.ub-front'));
      var fly=copy('ub-fly');fly.style.left=sr.left+'px';fly.style.top=sr.top+'px';layer.appendChild(fly);D.body.appendChild(layer);
      var turn='rotateY(18deg) rotateX(-24deg)'; /* undoes the box's tilt: the part faces you */
      var c={layer:layer,bs:bs,box:box,item:item,fly:fly,d:d,mouth:{x:left+w/2,y:r.top+h*.25},
        flapF:box.querySelector('.ub-flap-f'),flapB:box.querySelector('.ub-flap-b'),glow:box.querySelector('.ub-glow'),
        boxStart:'translateY(0px) translateZ(0px) rotateX(0deg) rotateY(0deg) scale(.94)',
        boxEnd:'translateY('+h*.12+'px) translateZ(10px) rotateX(24deg) rotateY(-18deg) scale(.86)',
        itemStart:'translateZ('+(-d/2)+'px) translateY('+h*.2+'px) '+turn+' scale('+k*.85+')',
        itemEnd:'translateZ('+d*.3+'px) translateY('+(-(h*.5+sr.height*k*.6))+'px) '+turn+' scale('+k+')'};
      /* where the part is when it is just out of the box */
      box.style.transform=c.boxEnd;item.style.transform=c.itemEnd;var ir=item.getBoundingClientRect();box.style.transform=item.style.transform='';
      c.atBox='translate('+(ir.left-sr.left)+'px,'+(ir.top-sr.top)+'px) scale('+ir.width/sr.width+')';return c}
    function endOpen(u,settled){cur=null;clearTimeout(u.timer);u.anims.forEach(function(a){a.cancel()});u.c.layer.remove();u.tileAnim.cancel();
      if(settled&&u.tile.isConnected)u.tile.animate({opacity:[0,1]},{duration:220});u.modal.style.transformOrigin=''}
    function stop(){if(cur)endOpen(cur,false);if(shut)shut()}
    function open(tile,pn){stop();lastPn=pn;var modal=MO&&MO.firstChild,stage=modal&&modal.querySelector('.qv-media');
      if(!MO_OK||!tile||!stage||!tile.animate||!modal.classList.contains('qvm'))return;var r=tile.getBoundingClientRect();if(!seen(r))return;
      modal.classList.add('ubx'); /* replaces the quick look's own pop-in (kept until the next open, so it never replays) */
      var mr=modal.getBoundingClientRect(),img=tile.querySelector('img'),c=carton(r,stage,img&&(img.currentSrc||img.src)),u={c:c,tile:tile,modal:modal,anims:[]};cur=u;
      function run(el,f,o){if(!o.fill)o.fill='backwards';var a=el.animate(f,o);u.anims.push(a);return a}
      u.tileAnim=tile.animate({opacity:[1,0]},{duration:120,fill:'forwards'});
      /* 1. the carton lifts and tilts, the flaps open, light comes from inside */
      run(c.bs,{opacity:[0,1]},{duration:120});
      run(c.box,{transform:[c.boxStart,c.boxEnd]},{duration:U.lift,easing:EO,fill:'both'});
      run(c.flapF,{transform:['rotateX(-90deg)','rotateX(-300deg)']},{delay:60,duration:300,easing:'cubic-bezier(.3,.7,.2,1.1)',fill:'both'});
      run(c.flapB,{transform:['translateZ('+(-c.d)+'px) rotateX(90deg)','translateZ('+(-c.d)+'px) rotateX(212deg)']},{delay:100,duration:300,easing:'cubic-bezier(.3,.7,.2,1.1)',fill:'both'});
      run(c.glow,{opacity:[0,1]},{delay:120,duration:220,fill:'both'});
      /* 2. the part rises out of the box... */
      run(c.item,[{opacity:0,transform:c.itemStart},{opacity:1,offset:.25},{opacity:1,transform:c.itemEnd}],{delay:U.rise,duration:U.out-U.rise,easing:'cubic-bezier(.2,.7,.3,1)',fill:'both'});
      run(c.item,{opacity:[0,0]},{delay:U.out,duration:1,fill:'forwards'});
      /* 3. ...and its copy flies to the quick-look picture while the box sinks away; the real picture shows as it lands */
      var land=U.out+U.fly;
      run(c.fly,{opacity:[0,0]},{duration:U.out});
      run(c.fly,{transform:[c.atBox,'translate(0px,0px) scale(1)']},{delay:U.out,duration:U.fly,easing:'cubic-bezier(.45,0,.2,1)'});
      run(c.fly,{opacity:[0,0]},{delay:land,duration:1,fill:'forwards'});
      run(stage,{opacity:[0,0]},{duration:land});
      run(c.bs,{opacity:[1,0],transform:['translateY(0px) scale(1)','translateY(16px) scale(.94)']},{delay:U.out+20,duration:200,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});
      /* 4. the specs fade up one after another */
      [].slice.call(modal.querySelectorAll('.qv-body .spec>div')).filter(function(el){var b=el.getBoundingClientRect();return b.bottom>mr.top+8&&b.top<mr.bottom-8}).slice(0,U.max).forEach(function(el,i){
        run(el,{opacity:[0,1],transform:['translateY(10px)','none']},{delay:U.specs+i*U.step,duration:U.spec,easing:EO})});
      /* the quick look grows from the box (started last: its starting scale would change every rect measured) */
      modal.style.transformOrigin=(c.mouth.x-mr.left)+'px '+(c.mouth.y-mr.top)+'px';
      run(modal,{opacity:[0,1],transform:['scale(.94)','scale(1)']},{delay:U.out-80,duration:340,easing:EO});
      go(u.anims.concat([u.tileAnim]),c.layer,function(){return cur===u});
      Promise.all(u.anims.map(function(a){return a.finished})).then(function(){if(cur===u)endOpen(u,true)},function(){});
      u.timer=setTimeout(function(){if(cur===u)endOpen(u,true)},endAt(u.anims)+1200)} /* a hidden tab still ends up showing the quick look */
    /* closing, backwards: the picture flies into the carton, the quick look shrinks toward it, the flaps close and the
       carton settles back onto the card. hide() runs at the end. Returns false when there is no card to box into. */
    function close(hide){if(shut)return true;var modal=MO&&MO.firstChild,pn=lastPn;lastPn=null;if(cur)endOpen(cur,false);
      if(!MO_OK||!pn||!modal||!modal.classList.contains('qvm'))return false;
      var card=D.querySelector('.product[data-pn="'+pn.replace(/["\\]/g,'\\$&')+'"]'),tile=card&&card.querySelector('.product-image'),stage=modal.querySelector('.qv-media');
      if(!tile||!stage||!tile.animate)return false;
      D.body.style.overflow=''; /* the page scrollbar comes back first, so the card is measured where it will be */
      var r=tile.getBoundingClientRect(),sr=stage.getBoundingClientRect(),mr=modal.getBoundingClientRect();
      if(!seen(r)||sr.bottom<Math.max(mr.top,0)+60||sr.top>Math.min(mr.bottom,W.innerHeight)-60)return false; /* card off screen or picture scrolled away */
      modal.classList.add('ubx');var c=carton(r,stage,(tile.querySelector('img')||{}).currentSrc||''),anims=[],over=false;
      function run(el,f,o){if(!o.fill)o.fill='both';var a=el.animate(f,o);anims.push(a);return a}
      run(stage,{opacity:[0,0]},{duration:1,fill:'forwards'});
      run(c.fly,{transform:['translate(0px,0px) scale(1)',c.atBox]},{delay:C.fly,duration:C.flyDur,easing:'cubic-bezier(.55,0,.25,1)'});
      run(c.fly,{opacity:[1,0]},{delay:C.sink,duration:1,fill:'forwards'});
      run(c.item,[{opacity:1,transform:c.itemEnd},{opacity:1,offset:.55},{opacity:0,transform:c.itemStart}],{delay:C.sink,duration:C.sinkDur,easing:'cubic-bezier(.5,0,.75,0)'});
      run(c.item,{opacity:[0,0]},{duration:C.sink,fill:'none'});
      modal.style.transformOrigin=(c.mouth.x-mr.left)+'px '+(c.mouth.y-mr.top)+'px';
      run(modal,{opacity:[1,0],transform:['scale(1)','scale(.92)']},{delay:C.modal,duration:C.modalDur,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});
      run(MO,{opacity:[1,0]},{delay:C.back,duration:C.backDur,easing:'ease-in-out',fill:'forwards'});
      run(c.bs,{opacity:[0,1]},{delay:C.boxIn,duration:C.boxInDur});
      run(c.glow,{opacity:[1,0]},{delay:C.flaps,duration:200});
      run(c.flapF,{transform:['rotateX(-300deg)','rotateX(-90deg)']},{delay:C.flaps,duration:C.flapsDur,easing:'cubic-bezier(.5,0,.4,1)'});
      run(c.flapB,{transform:['translateZ('+(-c.d)+'px) rotateX(212deg)','translateZ('+(-c.d)+'px) rotateX(90deg)']},{delay:C.flaps+60,duration:C.flapsDur,easing:'cubic-bezier(.5,0,.4,1)'});
      run(c.box,{transform:[c.boxEnd,c.boxStart]},{delay:C.land,duration:C.landDur,easing:'cubic-bezier(.4,0,.2,1)'});
      run(tile,{opacity:[1,0]},{delay:C.boxIn+C.boxInDur,duration:100});
      run(c.bs,{opacity:[1,0]},{delay:C.out,duration:C.outDur,fill:'forwards'}); /* the carton fades into the card's own picture */
      run(tile,{opacity:[0,1]},{delay:C.out,duration:C.outDur,fill:'forwards'});
      function clean(){anims.forEach(function(a){a.cancel()});c.layer.remove();modal.style.transformOrigin=''}
      /* hide first, then drop the animations, in the same task: no frame shows the quick look again */
      function end(){if(over)return;over=true;shut=null;clearTimeout(t);hide();clean()}
      shut=function(){if(over)return;over=true;shut=null;clearTimeout(t);clean()};
      go(anims,c.layer,function(){return !over});
      Promise.all(anims.map(function(a){return a.finished})).then(end,function(){});
      var t=setTimeout(end,endAt(anims)+1200);return true}
    return{
      open:function(tile,pn){try{open(tile,pn)}catch(e){if(cur)endOpen(cur,false);D.querySelectorAll('.unbox').forEach(function(l){l.remove()})}},
      close:function(hide){try{return close(hide)}catch(e){if(shut)shut();D.querySelectorAll('.unbox').forEach(function(l){l.remove()});return false}},
      stop:stop}})();

  /* ---------- shell ---------- */
  var page=W.PAGE||'';
  var CATS=[['Bearings','Ball, roller and mounted bearings','bear'],['Couplings','Grid, disc, gear and elastomeric','link'],['Chains','Engineered, roller and tabletop chain','chain'],['Motors','LEESON and Marathon electric motors','motor']];
  RX.CATS=CATS;
  function nl(href,label,key){return'<a href="'+href+'"'+(page===key?' class="on" aria-current="page"':'')+'>'+label+'</a>'}

  D.addEventListener('DOMContentLoaded',function(){
    /* the page's own content moves into <main> as it is (no innerHTML round trip: nothing is re-parsed, pictures already
       loading keep loading, and the browser keeps the layout it has done) */
    var main=D.createElement('main');main.className='main';while(D.body.firstChild)main.appendChild(D.body.firstChild);
    var nav=D.createElement('header');nav.className='top site-header';
    nav.innerHTML='<nav class="gnav" aria-label="Main"><a class="brand" href="index.html" aria-label="Rexnord in India — home"><span class="brand-mark lg" aria-hidden="true">R</span><span class="brand-word">REXNORD<small>in India · Jinharsh</small></span></a>'+
      '<div class="links">'+nl('index.html#products','Products','home')+'<div class="nav-cats"><button class="nav-link" type="button" id="catBtn" aria-expanded="false" aria-controls="catMenu">Categories'+I(IC.chev,14)+'</button><div class="cat-menu" id="catMenu" hidden>'+
        CATS.map(function(c){return'<a href="search.html?cat='+c[0]+'"><span class="cm-ic">'+I(IC[c[2]],18)+'</span><span><b>'+c[0]+'</b><small>'+c[1]+'</small></span></a>'}).join('')+'</div></div>'+
        nl('search.html','Search','search')+nl('library.html','Catalogues','library')+nl('cross-reference.html','Cross-reference','xref')+nl('contact.html','Contact','contact')+'</div>'+
      '<form class="nav-search" id="navSearch" role="search" action="search.html">'+I(IC.search,16)+'<input name="q" type="search" enterkeyhint="search" aria-label="Search parts" placeholder="Search parts…" autocomplete="off" spellcheck="false"></form>'+
      '<button class="icon-btn" id="theme" type="button" aria-label="Toggle light / dark" title="Theme (T)"></button>'+
      '<a class="icon-btn saved-btn" href="search.html?saved=1" aria-label="Saved parts" title="Saved parts">'+I(IC.heart,19)+'<span class="badge-count" data-saved-count hidden>0</span></a>'+
      '<button class="icon-btn cmp" id="cmpBtn" type="button" title="Compare (C)" aria-label="Compare parts">'+I(IC.cmp,18)+'<span class="badge-count" data-cmp-count>0</span></button>'+
      '<button class="icon-btn mobile-quote" type="button" data-openquote aria-label="Quote list">'+I(IC.file,19)+'<span class="badge-count" data-rfq-count>0</span></button>'+
      '<button class="btn primary nav-quote" id="rfqBtn" type="button" aria-haspopup="dialog" title="Quote list (R)">Quote <span class="pill-count" data-rfq-count>0</span></button>'+
      '<button class="icon-btn menu-btn" id="burger" type="button" aria-label="Menu" aria-expanded="false" aria-controls="mnav">'+I(IC.menu,20)+'</button></nav>';
    D.body.appendChild(nav);
    var mn=D.createElement('div');mn.className='mnav';mn.id='mnav';
    mn.innerHTML='<a href="index.html">'+I(IC.home,16)+'Home</a><a href="search.html">'+I(IC.search,16)+'Search parts</a>'+CATS.map(function(c){return'<a class="sub" href="search.html?cat='+c[0]+'">'+I(IC[c[2]],16)+c[0]+'</a>'}).join('')+
      '<a href="library.html">'+I(IC.book,16)+'Catalogues</a><a href="cross-reference.html">'+I(IC.xref,16)+'Cross-reference</a><a href="search.html?saved=1">'+I(IC.heart,16)+'Saved parts</a><a href="contact.html">'+I(IC.mail,16)+'Contact</a><a href="'+PHONE_HREF+'">'+I(IC.phone,16)+PHONE+'</a><button type="button" data-mtheme>'+I(IC.sun,16)+'Light / dark theme</button>';
    D.body.appendChild(mn);
    D.body.appendChild(main);
    var ft=D.createElement('footer');ft.className='gfoot';
    ft.innerHTML='<div class="gfoot-in"><div class="gf-brand"><a class="brand" href="index.html"><span class="brand-mark lg" aria-hidden="true">R</span><span class="brand-word">REXNORD<small>in India · Jinharsh</small></span></a><p>Jinharsh Industrial Solutions Pvt. Ltd. — authorized Regal Rexnord channel partner in India since 1993.<br>76/78 Nagdevi Street, Masjid Bunder, Mumbai 400003</p><p><a href="'+PHONE_HREF+'">'+PHONE+'</a> · <a href="mailto:'+MAIL+'">'+MAIL+'</a></p></div>'+
      '<nav aria-label="Footer"><div><h2>Parts</h2>'+CATS.map(function(c){return'<a href="search.html?cat='+c[0]+'">'+c[0]+'</a>'}).join('')+'</div><div><h2>Tools</h2><a href="search.html">Search</a><a href="cross-reference.html">Cross-reference</a><a href="library.html">Catalogues</a><a href="rfq.html">Quote list</a></div><div><h2>Company</h2><a href="index.html#about">About</a><a href="contact.html">Contact</a><a href="privacy.html">Privacy</a></div></nav></div>'+
      '<p class="tm">© '+new Date().getFullYear()+' Jinharsh Industrial Solutions Pvt. Ltd. Rexnord®, Falk®, Link-Belt®, Rex®, Sealmaster®, McGill®, Rollway®, Browning®, Dodge®, LEESON®, Marathon®, CENTA® and other marks are trademarks of Regal Rexnord Corporation or its affiliates, used to identify genuine products supplied by an authorized distributor. Pictures are reproduced from the manufacturer catalogues they cite.</p>';
    D.body.appendChild(ft);
    /* RFQ drawer */
    OV=D.createElement('div');OV.className='ov';D.body.appendChild(OV);
    DR=D.createElement('div');DR.className='drawer';DR.setAttribute('role','dialog');DR.setAttribute('aria-modal','true');DR.setAttribute('aria-label','Request for Quotation');
    DR.innerHTML='<div class="dhd"><div><h2>Your quote list</h2><p><span data-dcount>0</span> line items · saved on this device</p></div><button class="ibtn dclose" aria-label="Close">'+I(IC.x,16)+'</button></div>'+RX.rfqPanelHTML(false);
    D.body.appendChild(DR);RX.rfqWire(DR);DR.querySelector('.dclose').onclick=RX.rfqClose;OV.onclick=RX.rfqClose;
    /* batch action dock for selected rows */
    var dock=D.createElement('div');dock.id='dock';dock.className='dock';dock.inert=true;dock.setAttribute('aria-hidden','true');dock.setAttribute('role','region');dock.setAttribute('aria-label','Selected parts');
    dock.innerHTML='<span class="dn"><b data-dn>0</b> <span data-dw>parts</span> selected</span><button class="btn btn-a btn-sm" data-daddall>'+I(IC.file,14)+'Add all to quote</button><button class="btn btn-o btn-sm" data-dcmp disabled>'+I(IC.cmp,14)+'Compare</button><button class="btn btn-o btn-sm" data-dclear>Deselect all</button>';D.body.appendChild(dock);
    /* wiring */
    var tb=D.getElementById('theme');var ti=function(){tb.innerHTML=RX.theme()==='dark'?I(IC.sun,17):I(IC.moon,17)};ti();tb.onclick=function(){RX.motion.swap(function(){RX.setTheme(RX.theme()==='dark'?'light':'dark');ti()})};
    D.getElementById('burger').onclick=function(){var o=mn.classList.toggle('open');this.setAttribute('aria-expanded',o)};
    mn.querySelector('[data-mtheme]').onclick=function(){tb.click()};
    D.getElementById('rfqBtn').onclick=function(){RX.rfqOpen()};D.getElementById('cmpBtn').onclick=RX.cmp.open;nav.querySelector('[data-openquote]').onclick=function(){RX.rfqOpen()};
    var cb=D.getElementById('catBtn'),cm=D.getElementById('catMenu');function cmSet(on){cm.hidden=!on;cb.setAttribute('aria-expanded',on)}
    cb.onclick=function(e){e.stopPropagation();cmSet(cm.hidden)};D.addEventListener('click',function(e){if(!cm.hidden&&!e.target.closest('.nav-cats'))cmSet(false)});cm.addEventListener('keydown',function(e){if(e.key==='Escape'){cmSet(false);cb.focus()}});
    /* header search: on a page with a products browser it filters in place, elsewhere it opens the search page */
    var ns=D.getElementById('navSearch');ns.addEventListener('submit',function(e){var v=ns.q.value.trim();if(RX.BROWSER){e.preventDefault();RX.BROWSER.query(v);var t=D.getElementById('products');if(t&&t.scrollIntoView)t.scrollIntoView({behavior:reduce?'auto':'smooth'})}else if(!v)e.preventDefault()});
    D.addEventListener('keydown',function(e){var typing=/INPUT|TEXTAREA|SELECT/.test((D.activeElement||{}).tagName||'');
      if(e.key==='Escape'){RX.rfqClose();RX.modalClose();mn.classList.remove('open');cmSet(false);return}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){var q=D.querySelector('[data-omni] input')||ns.q;if(q){e.preventDefault();q.focus();q.select()}return}
      if(typing||e.ctrlKey||e.metaKey||e.altKey)return;var k=e.key.toLowerCase();
      if(e.key==='?')RX.keysHelp();else if(k==='r')RX.rfqOpen();else if(k==='c')RX.cmp.open();else if(k==='t')tb.click()});
    RX.rfq.sync();RX.cmp.sync();RX.saved.sync();
    W.addEventListener('storage',function(ev){if(ev.key===RFQ_KEY)RX.rfq.sync();if(ev.key==='rx_cmp')RX.cmp.sync();if(ev.key==='rx_saved')RX.saved.sync()});
    if(LOGO){D.querySelectorAll('.brand .lg').forEach(function(s){s.outerHTML='<img class="lgimg" src="'+LOGO+'" alt="Rexnord">'});var fav=D.querySelector('link[rel=icon]')||D.head.appendChild(D.createElement('link'));fav.rel='icon';fav.href=LOGO}
    /* header elevation: frosted + shadow once the page scrolls (rAF-throttled, passive) */
    var ticking=false;function onScroll(){if(ticking)return;ticking=true;requestAnimationFrame(function(){nav.classList.toggle('scrolled',W.scrollY>8);ticking=false})}
    W.addEventListener('scroll',onScroll,{passive:true});onScroll();
    RX.motion.intro();RX.motion.scroll();RX.motion.reveal();
    D.dispatchEvent(new CustomEvent('rx-ready'));
  });
})();
