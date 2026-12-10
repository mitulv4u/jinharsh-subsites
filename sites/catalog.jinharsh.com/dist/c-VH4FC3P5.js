import{d as s}from"./c-KKMBVR7R.js";import{a as m}from"./c-6WDO4NTJ.js";import{b as n}from"./c-WNMU65L5.js";import{a as v,d as u,f as b,h as g,j as k}from"./c-PBPOUMJS.js";var x=(a,l)=>{let r=m(a);return l>1?`${r}${r.includes("?")?"&":"?"}page=${l}`:r};function S(a,l=null){let r=[a.cover||a.thumb,...a.peek||[]].filter(Boolean),o=document.createElement("div");o.className="ju-overlay",o.innerHTML=`<div class="ju-sheet wide peek-sheet" role="dialog" aria-modal="true" aria-label="Quick look: ${s(a.title)}">
    <button class="ju-icon close-x" type="button" data-x aria-label="Close">${n("x")}</button>
    <div class="ju-eyebrow">${n("eye")}Quick look</div>
    <h2>${s(a.title)}</h2>
    <div class="peek-wrap">
      <button class="ju-icon peek-nav prev" type="button" data-step="-1" aria-label="Previous page">${n("chevron-right")}</button>
      <div class="peek-strip" tabindex="0">
        ${r.map((e,t)=>`<a class="peek-page" href="${s(x(a.code,t+1))}" aria-label="Open at page ${t+1}">
          <img src="${s(e)}" alt="Page ${t+1}" decoding="async"${t>1?' loading="lazy"':""}><span class="pno">${t+1}</span></a>`).join("")}
      </div>
      <button class="ju-icon peek-nav next" type="button" data-step="1" aria-label="Next page">${n("chevron-right")}</button>
    </div>
    <div class="peek-dots" aria-hidden="true">${r.map((e,t)=>`<i${t?"":' class="on"'}></i>`).join("")}</div>
    <div class="btns">
      <a class="ju-btn primary" href="${s(m(a.code))}">${n("book-open")}${a.pages>1?`Read all ${a.pages} pages`:"Read it"}</a>
      <button class="ju-btn" type="button" data-ask data-code="${s(a.code)}" data-title="${s(a.title)}">${n("message-square-text")}Ask about it</button>
    </div>
  </div>`,document.body.appendChild(o),document.body.style.overflow="hidden";let c=o.querySelector(".peek-sheet"),i=o.querySelector(".peek-strip");l?k(c,l):u(c,[{opacity:0,transform:"translateY(16px) scale(.98)"},{opacity:1,transform:"none"}],{duration:340,easing:"cubic-bezier(.2,.9,.3,1)"}),g(o.querySelectorAll(".peek-page"),{delay:120,step:60,y:14});let h=[...o.querySelectorAll(".peek-dots i")],$=()=>{let e=i.firstElementChild?.offsetWidth||1;return Math.round(i.scrollLeft/(e+14))};i.addEventListener("scroll",()=>{let e=$();h.forEach((t,w)=>t.classList.toggle("on",w===e))},{passive:!0});let p=e=>{let t=i.firstElementChild?.offsetWidth||0;i.scrollBy({left:e*(t+14),behavior:v()?"auto":"smooth"})},y=!1,d=()=>{y||(y=!0,document.removeEventListener("keydown",f),u(c,[{opacity:1,transform:"none"},{opacity:0,transform:"translateY(14px) scale(.98)"}],{duration:220,easing:"ease-in"}).then(()=>{o.remove(),document.body.style.overflow=""}))},f=e=>{e.key==="Escape"&&d(),e.key==="ArrowRight"&&p(1),e.key==="ArrowLeft"&&p(-1)};document.addEventListener("keydown",f),o.addEventListener("click",e=>{if(e.target===o||e.target.closest("[data-x]"))return d();let t=e.target.closest("[data-step]");if(t){p(+t.dataset.step),b(t,1.1);return}e.target.closest("[data-ask]")&&d()}),i.focus({preventScroll:!0})}export{x as a,S as b};
