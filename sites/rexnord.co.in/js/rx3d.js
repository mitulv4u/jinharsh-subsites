/* RX3D — real-time 3D for the site, hand-written WebGL (no library). Loaded on demand by RX.load3d() (app.js), never
   during first load. One engine, four models, three ways to show them:
     RX3D.mount(section)          home "Inside a ball bearing": scroll takes it apart and puts it back together
     RX3D.turntable(host, opts)   part page / product lines / quick look / compare / quote sent / 404: drag to turn,
                                  optional "take apart" button, optional build-in or roll-in on arrival
   Rules everywhere: draws only while on screen and the tab is visible; turns for a few seconds after the visitor last
   touched it, then settles and stops drawing; never reads layout per frame; reduced motion = still frames.
   Models are illustrations of the product type. A bearing drawn from a part's own catalogue sizes uses those sizes for
   bore, outside diameter and width only — balls, rollers and cage are illustrative (the page says so). */
(function(W,D){'use strict';
var RX3D=W.RX3D={},PI=Math.PI;
/* ---------- matrices (column-major) ---------- */
function id(){var o=new Float32Array(16);o[0]=o[5]=o[10]=o[15]=1;return o}
function mul(a,b){var o=new Float32Array(16);for(var c=0;c<4;c++)for(var r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function m3(){var o=arguments[0];for(var i=1;i<arguments.length;i++)o=mul(o,arguments[i]);return o}
function persp(fov,asp,n,f){var t=1/Math.tan(fov/2),o=new Float32Array(16);o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o}
function tr(x,y,z){var o=id();o[12]=x;o[13]=y;o[14]=z;return o}
function sc(x,y,z){var o=id();o[0]=x;o[5]=y==null?x:y;o[10]=z==null?x:z;return o}
function rx(t){var o=id(),c=Math.cos(t),s=Math.sin(t);o[5]=c;o[6]=s;o[9]=-s;o[10]=c;return o}
function ry(t){var o=id(),c=Math.cos(t),s=Math.sin(t);o[0]=c;o[2]=-s;o[8]=s;o[10]=c;return o}
function rz(t){var o=id(),c=Math.cos(t),s=Math.sin(t);o[0]=c;o[1]=s;o[4]=-s;o[5]=c;return o}
function nm(m){return new Float32Array([m[0],m[1],m[2],m[4],m[5],m[6],m[8],m[9],m[10]])}
function ss(a,b,x){x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
var ease=function(x){return 1-Math.pow(1-Math.max(0,Math.min(1,x)),3)};

/* ---------- geometry ---------- */
function G(){return{p:[],n:[],i:[]}}
function add(g,h,M){var base=g.p.length/3,k;for(k=0;k<h.p.length;k+=3){var x=h.p[k],y=h.p[k+1],z=h.p[k+2],a=h.n[k],b=h.n[k+1],c=h.n[k+2];
    if(M){g.p.push(M[0]*x+M[4]*y+M[8]*z+M[12],M[1]*x+M[5]*y+M[9]*z+M[13],M[2]*x+M[6]*y+M[10]*z+M[14]);g.n.push(M[0]*a+M[4]*b+M[8]*c,M[1]*a+M[5]*b+M[9]*c,M[2]*a+M[6]*b+M[10]*c)}
    else{g.p.push(x,y,z);g.n.push(a,b,c)}}
  for(k=0;k<h.i.length;k++)g.i.push(h.i[k]+base);return g}
/* lathe: profile strips in (r,z) revolved about z, from angle a0 to a1. Straight edges carry one normal, arcs one per point. */
function lathe(strips,N,a0,a1){a0=a0||0;a1=a1==null?2*PI:a1;var g=G();strips.forEach(function(s){var base=g.p.length/3,k=s.p.length,i,j;
  for(i=0;i<=N;i++){var a=a0+(a1-a0)*i/N,c=Math.cos(a),si=Math.sin(a);for(j=0;j<k;j++){var q=s.p[j],n=s.n[j]||s.n[0];g.p.push(q[0]*c,q[0]*si,q[1]);g.n.push(n[0]*c,n[0]*si,n[1])}}
  for(i=0;i<N;i++)for(j=0;j<k-1;j++){var v=base+i*k+j,w=v+k;g.i.push(v,w,v+1,v+1,w,w+1)}});return g}
function seg(a,b,n){return{p:[a,b],n:[n]}}
function arc(cr,cz,rad,z0,z1,side,steps){var p=[],n=[];for(var i=0;i<=steps;i++){var z=z0+(z1-z0)*i/steps,r=cr+Math.sqrt(Math.max(0,rad*rad-(z-cz)*(z-cz)))*side;p.push([r,z]);n.push([(cr-r)/rad,(cz-z)/rad])}return{p:p,n:n}}
function ring(r0,r1,z0,z1,N,a0,a1){return lathe([seg([r1,z0],[r1,z1],[1,0]),seg([r1,z1],[r0,z1],[0,1]),seg([r0,z1],[r0,z0],[-1,0]),seg([r0,z0],[r1,z0],[0,-1])],N||64,a0,a1)}
function sphere(r,a,b){var g=G(),i,j;for(i=0;i<=b;i++){var v=i/b*PI;for(j=0;j<=a;j++){var u=j/a*2*PI,x=Math.sin(v)*Math.cos(u),y=Math.sin(v)*Math.sin(u),z=Math.cos(v);g.p.push(x*r,y*r,z*r);g.n.push(x,y,z)}}
  for(i=0;i<b;i++)for(j=0;j<a;j++){var q=i*(a+1)+j;g.i.push(q,q+a+1,q+1,q+1,q+a+1,q+a+2)}return g}
/* extrude a counter-clockwise outline (star-shaped from its centre) along z */
function extrude(poly,z0,z1){var g=G(),n=poly.length,cx=0,cy=0;poly.forEach(function(q){cx+=q[0]/n;cy+=q[1]/n});
  [[z1,1],[z0,-1]].forEach(function(c){var base=g.p.length/3;g.p.push(cx,cy,c[0]);g.n.push(0,0,c[1]);poly.forEach(function(q){g.p.push(q[0],q[1],c[0]);g.n.push(0,0,c[1])});
    for(var k=0;k<n;k++){var a=base+1+k,b=base+1+(k+1)%n;if(c[1]>0)g.i.push(base,a,b);else g.i.push(base,b,a)}});
  for(var k=0;k<n;k++){var A=poly[k],B=poly[(k+1)%n],ex=B[0]-A[0],ey=B[1]-A[1],l=Math.hypot(ex,ey)||1,nx=ey/l,ny=-ex/l,base=g.p.length/3;
    g.p.push(A[0],A[1],z0,B[0],B[1],z0,B[0],B[1],z1,A[0],A[1],z1);for(var m=0;m<4;m++)g.n.push(nx,ny,0);g.i.push(base,base+1,base+2,base,base+2,base+3)}return g}
function box(x0,x1,y0,y1,z0,z1){return extrude([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],z0,z1)}
function stadium(L,r,n){var p=[],i,a;for(i=0;i<=n;i++){a=-PI/2+PI*i/n;p.push([L/2+r*Math.cos(a),r*Math.sin(a)])}for(i=0;i<=n;i++){a=PI/2+PI*i/n;p.push([-L/2+r*Math.cos(a),r*Math.sin(a)])}return p}
function star(N,pts){var p=[];for(var k=0;k<N;k++)pts.forEach(function(q){var a=(k+q[1])*2*PI/N;p.push([q[0]*Math.cos(a),q[0]*Math.sin(a)])});return p}

/* materials: [r,g,b, metal 0..1, shininess] — plain, no glow */
var STEEL=[.78,.8,.84,.85,60],POLISH=[.9,.91,.93,1,140],CAGE=[.55,.58,.62,.6,30],RUBBER=[.17,.18,.2,.12,18],PAINT=[.24,.31,.4,.18,40],LAM=[.36,.38,.42,.55,36],DARKST=[.42,.45,.5,.7,50];

/* ---------- models. Each: {parts:[{g,m,n?,at(S,k)}], labels:[{t,at(S)->[matrix,x,y,z]}], R, view:[tilt,yaw]} ---------- */
/* deep-groove ball / cylindrical roller / needle bearing from bore d, outside diameter D and width B (any unit) */
RX3D.bearing=function(o){var RO=o.D/2,RB=o.d/2,h=o.B/2,sect=RO-RB,RP=(RO+RB)/2,kind=o.kind||'ball',s=o.B,outer,inner,el,NB,er,ez,rIn,rOut;
  if(kind==='ball'){var BR=Math.min(sect*.3,h*1.05),RG=BR*1.04;rOut=RP+BR*.62;rIn=RP-BR*.62;var ZG=Math.min(h*.96,Math.sqrt(Math.max(0,RG*RG-(rOut-RP)*(rOut-RP))));
    outer=lathe([seg([RO,-h],[RO,h],[1,0]),seg([RO,h],[rOut,h],[0,1]),seg([rOut,h],[rOut,ZG],[-1,0]),arc(RP,0,RG,ZG,-ZG,1,22),seg([rOut,-ZG],[rOut,-h],[-1,0]),seg([rOut,-h],[RO,-h],[0,-1])],112);
    inner=lathe([seg([RB,h],[RB,-h],[-1,0]),seg([RB,-h],[rIn,-h],[0,-1]),seg([rIn,-h],[rIn,-ZG],[1,0]),arc(RP,0,RG,-ZG,ZG,-1,22),seg([rIn,ZG],[rIn,h],[1,0]),seg([rIn,h],[RB,h],[0,1])],112);
    el=sphere(BR,28,20);er=BR;ez=BR*.62;NB=Math.max(6,Math.min(28,Math.floor(2*PI*RP/(BR*2*1.55))))}
  else{er=kind==='needle'?Math.min(sect*.24,h*.32):Math.min(sect*.3,h*.5);var rl=(kind==='needle'?.82:.64)*s;rOut=RP+er;rIn=RP-er;
    outer=ring(rOut,RO,-h,h,112);inner=ring(RB,rIn,-h,h,112);el=ring(0,er,-rl/2,rl/2,28);ez=rl/2+s*.03;NB=Math.max(8,Math.min(64,Math.floor(2*PI*RP/(er*2*1.22))))}
  var cw=er*.45,cage=ring(RP-cw,RP+cw,-s*.025,s*.025,96),shield=ring(rIn+sect*.03,rOut+sect*.06,-s*.022,s*.022,96),sh=o.shields;
  function E(S){return S.e}
  var parts=[{g:outer,m:STEEL,at:function(S){return tr(0,0,-E(S)*s*1.15)}},{g:inner,m:STEEL,at:function(S){return m3(tr(0,0,E(S)*s*1.15),rz(S.spin))}},
    {g:el,m:kind==='ball'?POLISH:STEEL,n:NB,at:function(S,k){var a=S.spin*.4+k/NB*2*PI,r=RP+E(S)*sect*.8;return m3(tr(Math.cos(a)*r,Math.sin(a)*r,E(S)*s*.15),rz(a))}},
    {g:cage,m:CAGE,at:function(S){return m3(tr(0,0,ez+E(S)*s*.55),rz(S.spin*.4))}},{g:cage,m:CAGE,at:function(S){return m3(tr(0,0,-ez-E(S)*s*.55),rz(S.spin*.4))}}];
  if(sh)parts.push({g:shield,m:RUBBER,at:function(S){return tr(0,0,h-s*.05+E(S)*s*1.65)}},{g:shield,m:RUBBER,at:function(S){return tr(0,0,-(h-s*.05+E(S)*s*1.65))}});
  var labels=[{t:'Outer ring',at:function(S){return[tr(0,0,-E(S)*s*1.15),RO,0,0]}},{t:'Inner ring',at:function(S){return[tr(0,0,E(S)*s*1.15),-rIn,0,h]}},
    {t:kind==='ball'?'Ball':kind==='needle'?'Needle roller':'Roller',at:function(S){var a=S.spin*.4+PI*1.25,r=RP+E(S)*sect*.8;return[tr(Math.cos(a)*r,Math.sin(a)*r,E(S)*s*.15),0,0,er]}},
    {t:'Cage',at:function(S){return[tr(0,0,-ez-E(S)*s*.55),0,-RP,0]}}];
  if(sh)labels.push({t:'Shield',at:function(S){return[tr(0,0,h-s*.05+E(S)*s*1.65),0,rOut+sect*.06,0]}});
  return{parts:parts,labels:labels,R:Math.max(RO*1.18,Math.hypot(RO,h+s*1.75)*.92),view:[-.62,-.5]}};

/* Falk-style grid coupling: two toothed hubs, the serpentine grid spring, a horizontally split cover */
RX3D.coupling=function(){var NT=40,hub=G(),grid=G(),i;
  function hubGeo(){var g=G();add(g,ring(15,28,-41.5,-13.5,64));add(g,ring(15,44,-13.5,-1.5,80));var w=2*PI*47/NT*.5;
    for(i=0;i<NT;i++)add(g,box(43.5,50,-w/2,w/2,-13.5,-1.5),rz(i/NT*2*PI));return g}
  hub=hubGeo();
  for(i=0;i<NT;i++){var a=(i+.5)/NT*2*PI;add(grid,box(44.6,50.6,-.8,.8,-12.6,12.6),rz(a));
    var z=i%2?12.6:-14.2,b=(i+1)/NT*2*PI;add(grid,box(49.4,51.2,-2*PI*50/NT/2-.8,2*PI*50/NT/2+.8,z,z+1.6),rz(b))}
  var cv=[seg([58,-19],[58,19],[1,0]),seg([58,19],[30,19],[0,1]),seg([30,19],[30,17],[-1,0]),seg([30,17],[56,17],[0,-1]),seg([56,17],[56,-17],[-1,0]),seg([56,-17],[30,-17],[0,1]),seg([30,-17],[30,-19],[-1,0]),seg([30,-19],[58,-19],[0,-1])];
  var top=lathe(cv,64,0,PI),bot=lathe(cv,64,PI,2*PI),flip=sc(1,1,-1);
  return{parts:[{g:hub,m:STEEL,at:function(S){return m3(tr(0,0,-S.e*34),rz(S.spin))}},{g:hub,m:STEEL,at:function(S){return m3(tr(0,0,S.e*34),flip,rz(S.spin))}},
      {g:grid,m:DARKST,at:function(S){return m3(rz(S.spin),sc(1+S.e*.22))}},
      {g:top,m:PAINT,at:function(S){return tr(0,S.e*46,0)}},{g:bot,m:PAINT,at:function(S){return tr(0,-S.e*46,0)}}],
    labels:[{t:'Hub',at:function(S){return[tr(0,0,-S.e*34),0,-30,-38]}},{t:'Grid spring',at:function(S){return[sc(1+S.e*.22),51,0,0]}},{t:'Cover',at:function(S){return[tr(0,S.e*46,0),0,58,0]}}],
    R:88,view:[-.42,-.9]}};

/* roller chain running over a sprocket: plates, pins and rollers, the sprocket turning with the chain */
RX3D.chain=function(){var P=19.05,N=17,Rp=P*N/(2*PI),Ls=70,S0=2*Ls+PI*Rp;
  var spr=G();add(spr,extrude(star(N,[[Rp-6.4,0],[Rp-5.6,.13],[Rp-.4,.3],[Rp+5.4,.47],[Rp+5.4,.53],[Rp-.4,.7],[Rp-5.6,.87]]),-4.6,4.6));   // a roller seat at every pitch, a tooth betweenadd(spr,ring(11,22,-14,14,48));
  var roller=ring(3.4,6,-5.7,5.7,28),pin=ring(0,3.2,-11.2,11.2,20),plate=extrude(stadium(P,8.3,10),-.9,.9);
  function pos(s){if(s<Ls)return[Rp,-Ls+s];if(s<Ls+PI*Rp){var a=(s-Ls)/Rp;return[Rp*Math.cos(a),Rp*Math.sin(a)]}return[-Rp,-(s-Ls-PI*Rp)]}
  var NL=Math.floor(S0/P)+1,lift=tr(0,4,0);
  function link(S,k){var s0=S.travel%P,s=s0+k*P;return s<=S0?pos(s):null}
  function plateAt(S,k,outer,side){var a=link(S,k),b=link(S,k+1);if(!a||!b)return null;var idx=k+Math.floor(S.travel/P);if((idx%2===0)!==outer)return null;
    var z=(outer?9:7)+S.e*(outer?16:8);return m3(lift,tr((a[0]+b[0])/2,(a[1]+b[1])/2,side*z),rz(Math.atan2(b[1]-a[1],b[0]-a[0])))}
  return{parts:[{g:spr,m:STEEL,at:function(S){return m3(lift,tr(0,0,-S.e*20),rz((S.travel-Ls)/Rp))}},
      {g:roller,m:POLISH,n:NL,at:function(S,k){var a=link(S,k);return a?m3(lift,tr(a[0],a[1],0)):null}},
      {g:pin,m:DARKST,n:NL,at:function(S,k){var a=link(S,k);return a?m3(lift,tr(a[0],a[1],S.e*22)):null}},
      {g:plate,m:STEEL,n:NL,at:function(S,k){return plateAt(S,k,true,1)}},{g:plate,m:STEEL,n:NL,at:function(S,k){return plateAt(S,k,true,-1)}},
      {g:plate,m:CAGE,n:NL,at:function(S,k){return plateAt(S,k,false,1)}},{g:plate,m:CAGE,n:NL,at:function(S,k){return plateAt(S,k,false,-1)}}],
    labels:[{t:'Sprocket',at:function(S){return[m3(lift,tr(0,0,-S.e*20)),0,-24,0]}},{t:'Roller',at:function(S){var a=link(S,3)||[Rp,0];return[m3(lift,tr(a[0],a[1],0)),6,0,0]}},
      {t:'Pin',at:function(S){var a=link(S,NL-5)||[-Rp,0];return[m3(lift,tr(a[0],a[1],S.e*22)),0,0,11]}},{t:'Link plate',at:function(S){var a=link(S,Math.floor(NL/2))||[0,Rp];return[m3(lift,tr(a[0],a[1],9+S.e*16)),0,8,0]}}],
    R:92,view:[-.28,-.55]}};

/* electric motor: finned frame, end shields, rotor on its shaft, fan and fan cover, terminal box, feet */
RX3D.motor=function(){var frame=G();
  add(frame,ring(33,40,-40,30,64));for(var f=0;f<28;f++)add(frame,box(39.5,47,-1.3,1.3,-40,30),rz(f/28*2*PI));   // hollow finned frame: the rotor slides out of itadd(frame,box(-14,14,44,58,-14,16));add(frame,box(-36,-20,-50,-38,-32,24));add(frame,box(20,36,-50,-38,-32,24));
  var shieldF=G();add(shieldF,ring(8,42,30,37,64));add(shieldF,ring(8,17,37,45,40));
  var shieldR=G();add(shieldR,ring(8,42,-47,-40,64));add(shieldR,ring(8,17,-55,-47,40));
  var rotor=G();add(rotor,ring(8,31,-36,26,64));add(rotor,ring(0,7,-70,84,32));
  var fan=G();add(fan,extrude(star(8,[[10,-.12],[34,-.02],[34,.16],[10,.2]]),-66,-61));add(fan,ring(6,12,-68,-58,24));
  var cover=lathe([seg([42,-55],[42,-90],[1,0]),seg([42,-90],[0,-90],[0,-1]),seg([0,-88],[39.5,-88],[0,1]),seg([39.5,-88],[39.5,-55],[-1,0]),seg([39.5,-55],[42,-55],[0,1])],64);
  var lid=box(-15,15,58,61,-15,17);
  return{parts:[{g:frame,m:PAINT,at:function(){return id()}},{g:lid,m:PAINT,at:function(S){return tr(0,S.e*26,0)}},
      {g:shieldF,m:PAINT,at:function(S){return tr(0,0,S.e*46)}},{g:shieldR,m:PAINT,at:function(S){return tr(0,0,-S.e*26)}},
      {g:rotor,m:LAM,at:function(S){return m3(tr(0,0,S.e*96),rz(S.spin*2))}},{g:fan,m:RUBBER,at:function(S){return m3(tr(0,0,-S.e*42),rz(S.spin*2))}},
      {g:cover,m:PAINT,at:function(S){return tr(0,0,-S.e*66)}}],
    labels:[{t:'Frame',at:function(){return[id(),0,-47,0]}},{t:'Rotor & shaft',at:function(S){return[tr(0,0,S.e*96),0,31,0]}},{t:'End shield',at:function(S){return[tr(0,0,S.e*46),0,-42,33]}},
      {t:'Fan',at:function(S){return[tr(0,0,-S.e*42),0,34,-63]}},{t:'Fan cover',at:function(S){return[tr(0,0,-S.e*66),0,-42,-72]}}],
    R:104,view:[-.32,-1.05]}};

/* ---------- engine: one WebGL canvas drawing one model ---------- */
var VS='attribute vec3 p;attribute vec3 n;uniform mat4 M,VP;uniform mat3 NM;varying vec3 vN,vP;void main(){vec4 w=M*vec4(p,1.);vP=w.xyz;vN=NM*n;gl_Position=VP*w;}';
var FS='precision mediump float;varying vec3 vN,vP;uniform vec3 C,SKY,GND;uniform float MET,EYE,SH;'+
  'void main(){vec3 N=normalize(vN);vec3 V=normalize(vec3(0.,0.,EYE)-vP);if(dot(N,V)<0.)N=-N;vec3 L=normalize(vec3(.45,.75,.55)),L2=normalize(vec3(-.75,-.1,.45));'+
  'float d=max(dot(N,L),0.)*.78+max(dot(N,L2),0.)*.22;vec3 R=reflect(-V,N);'+
  'vec3 env=mix(GND,SKY,smoothstep(-.55,.75,R.y))+vec3(.9)*smoothstep(.93,.995,dot(R,L))+vec3(.35)*smoothstep(.95,1.,dot(R,L2));'+
  'float s=pow(max(dot(N,normalize(L+V)),0.),SH);float F=.04+.96*pow(1.-max(dot(N,V),0.),5.);'+
  'vec3 c=mix(C*(.2+.8*d),C*env*(.6+.4*d),MET)+vec3(s)*(.35+.5*MET)+env*F*.18;gl_FragColor=vec4(c,1.);}';
function Engine(cv,model,o){o=o||{};
  var gl=cv.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'})||cv.getContext('experimental-webgl');if(!gl)return null;
  function sh(t,src){var s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);return s}
  var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return null;
  gl.useProgram(pr);var U={};['M','VP','NM','C','SKY','GND','MET','EYE','SH'].forEach(function(k){U[k]=gl.getUniformLocation(pr,k)});
  var aP=gl.getAttribLocation(pr,'p'),aN=gl.getAttribLocation(pr,'n');gl.enableVertexAttribArray(aP);gl.enableVertexAttribArray(aN);
  gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  var cache=[];function up(g){for(var i=0;i<cache.length;i++)if(cache[i].g===g)return cache[i];var b=gl.createBuffer(),nb=gl.createBuffer(),ib=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.p),gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.n),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.i),gl.STATIC_DRAW);var m={g:g,b:b,nb:nb,ib:ib,c:g.i.length};cache.push(m);return m}
  model.parts.forEach(function(p){p._m=up(p.g)});
  var FOV=.42,w=0,hh=0,EYE=200,VP,R=o.R||model.R;
  function size(){var dpr=Math.min(W.devicePixelRatio||1,cv.clientWidth<520?1.75:2),cw=Math.max(1,Math.round(cv.clientWidth*dpr)),ch=Math.max(1,Math.round(cv.clientHeight*dpr));
    if(cw!==w||ch!==hh){w=cv.width=cw;hh=cv.height=ch;gl.viewport(0,0,w,hh);var asp=w/hh;EYE=R*(o.fit||1)/(Math.tan(FOV/2)*Math.min(1,asp));VP=mul(persp(FOV,asp,Math.max(1,EYE-R*2.2),EYE+R*2.2),tr(0,0,-EYE))}}
  function draw(m,M,mat){gl.uniformMatrix4fv(U.M,false,M);gl.uniformMatrix3fv(U.NM,false,nm(M));gl.uniform3f(U.C,mat[0],mat[1],mat[2]);gl.uniform1f(U.MET,mat[3]);gl.uniform1f(U.SH,mat[4]);
    gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.vertexAttribPointer(aP,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,m.nb);gl.vertexAttribPointer(aN,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,m.c,gl.UNSIGNED_SHORT,0)}
  return{gl:gl,size:size,
    render:function(S,V,env){size();gl.uniform3fv(U.SKY,env[0]);gl.uniform3fv(U.GND,env[1]);gl.uniform1f(U.EYE,EYE);gl.uniformMatrix4fv(U.VP,false,VP);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      model.parts.forEach(function(p){for(var k=0;k<(p.n||1);k++){var L=p.at(S,k);if(L)draw(p._m,mul(V,L),p.m)}})},
    project:function(M,x,y,z){var T=mul(VP,M),o4=[0,0,0,0];for(var r=0;r<4;r++)o4[r]=T[r]*x+T[4+r]*y+T[8+r]*z+T[12+r];return[(o4[0]/o4[3]*.5+.5)*cv.clientWidth,(.5-o4[1]/o4[3]*.5)*cv.clientHeight]},
    destroy:function(){var x=gl.getExtension('WEBGL_lose_context');if(x)x.loseContext()}}}
function envFor(kind){var dark=(D.documentElement.getAttribute('data-theme')||'')==='dark';
  if(kind==='brand')return[[.95,.97,1],[.12,.22,.42]];return dark?[[.62,.66,.72],[.16,.17,.19]]:[[1,1,1],[.62,.64,.68]]}
var reduceQ=W.matchMedia?W.matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
function lite(){var n=navigator;return!!((n.connection&&n.connection.saveData)||(n.deviceMemory&&n.deviceMemory<=2))}
function mkLabels(host,model){return model.labels.map(function(l){var s=D.createElement('span');s.className='r3-lbl';s.textContent=l.t;s.setAttribute('aria-hidden','true');host.appendChild(s);return{el:s,at:l.at}})}
function placeLabels(L,eng,V,S,op){L.forEach(function(l){var a=l.at(S),q=eng.project(mul(V,a[0]),a[1],a[2],a[3]);l.el.style.transform='translate('+q[0].toFixed(1)+'px,'+q[1].toFixed(1)+'px)';l.el.style.opacity=op.toFixed(3)})}

/* ---------- home: scroll-driven "Inside a ball bearing" ---------- */
RX3D.mount=function(sec){var cv=sec.querySelector('canvas'),stage=sec.querySelector('.ins-stage'),steps=[].slice.call(sec.querySelectorAll('[data-step]'));
  var model=RX3D.bearing({d:25,D:52,B:15,kind:'ball',shields:true}),eng=cv&&Engine(cv,model);if(!eng){sec.classList.add('no3d');return}
  var labels=mkLabels(stage,model),reduce=reduceQ.matches,lt=lite();
  var secTop=0,secRun=1;function measure(){var r=sec.getBoundingClientRect();secTop=r.top+W.scrollY;secRun=r.height-W.innerHeight}
  function progress(){return secRun>0?Math.max(0,Math.min(1,(W.scrollY-secTop)/secRun)):.5}
  var S={e:0,spin:0,travel:0},t0=performance.now(),sway=0,last=t0,lastInput=t0,on=false,raf=0,pS=-1,lastStep=-1;
  function frame(now){raf=0;var dt=Math.min(.05,(now-last)/1000);last=now;
    var p=reduce?.55:progress(),spd=reduce||lt?0:1-ss(3500,5500,now-lastInput);S.e=reduce?1:ss(.14,.42,p)*(1-ss(.76,.94,p));S.spin+=dt*.9*spd;sway+=dt*spd;
    var V=mul(rx(-1.05+ss(.3,.7,p)*.62-(1-ss(0,.2,p))*.1),ry(-.55+p*1.1+Math.sin(sway/4.2)*.08));
    eng.render(S,V,envFor());placeLabels(labels,eng,V,S,ss(.55,.9,S.e));
    var st=reduce?-1:p<.2?0:p<.5?1:p<.76?2:3;if(st!==lastStep){lastStep=st;steps.forEach(function(s,i){s.classList.toggle('on',st<0||i===st)})}
    var moving=spd>.001||Math.abs(p-pS)>.0002;pS=p;if(on&&moving)raf=requestAnimationFrame(frame)}
  function want(){if(!raf)raf=requestAnimationFrame(frame)}
  function wake(){lastInput=last=performance.now();want()}
  measure();if(W.ResizeObserver)new ResizeObserver(function(){measure();want()}).observe(D.body);
  new IntersectionObserver(function(es){on=es[0].isIntersecting&&!D.hidden;if(on)wake()},{rootMargin:'100px 0px'}).observe(sec);
  D.addEventListener('visibilitychange',function(){if(D.hidden){on=false;return}var r=sec.getBoundingClientRect();on=r.bottom>0&&r.top<W.innerHeight;if(on)wake()});
  W.addEventListener('scroll',function(){if(on)wake()},{passive:true});W.addEventListener('resize',function(){measure();want()},{passive:true});
  D.addEventListener('rx-theme',want);cv.addEventListener('webglcontextlost',function(e){e.preventDefault();sec.classList.add('no3d')});
  sec.classList.add('ready3d');want()};

/* ---------- turntable: drag to turn, optional take-apart button, optional build-in / roll-in on arrival ----------
   opts: model, labels(bool), env('brand'), explodeBtn(el), intro('build'|'roll'|null), R(shared scale), view([tilt,yaw]), fit */
RX3D.turntable=function(host,o){var cv=D.createElement('canvas');cv.className='r3-cv';host.appendChild(cv);host.classList.add('r3-host');
  var model=o.model,eng=Engine(cv,model,{R:o.R,fit:o.fit});if(!eng){cv.remove();host.classList.remove('r3-host');return null}
  var labels=o.labels?mkLabels(host,model):[],reduce=reduceQ.matches,lt=lite(),v=o.view||model.view,tilt=v[0],yaw=v[1];
  var S={e:o.intro==='build'&&!reduce?1:0,spin:0,travel:0},eT=0,t0=performance.now(),last=t0,lastInput=t0,on=false,raf=0,drag=null,dead=false,rollX=o.intro==='roll'&&!reduce?1:0;
  function frame(now){raf=0;if(dead)return;var dt=Math.min(.05,(now-last)/1000);last=now;
    var spd=reduce||lt?0:1-ss(4500,6500,now-lastInput),intro=now-t0;
    if(o.intro==='build'&&!reduce&&intro<1900)S.e=1-ease((intro-300)/1600);else{var k=reduce?1:Math.min(1,dt*5);S.e+=(eT-S.e)*k;if(Math.abs(eT-S.e)<.001)S.e=eT}
    if(!drag)yaw+=dt*.35*spd;S.spin+=dt*1.4*spd;S.travel+=dt*26*spd;
    var V=mul(rx(tilt),ry(yaw));
    if(rollX>0){var rt=ease(intro/1700);rollX=1-rt;var x=-rollX*model.R*2.6;V=m3(tr(x,0,0),rx(-.08),ry(.32),rz(-x/(model.R*.62)*1.0))}
    eng.render(S,V,envFor(o.env));if(labels.length)placeLabels(labels,eng,V,S,ss(.5,.9,S.e));
    var moving=spd>.001||Math.abs(eT-S.e)>.0005||drag||rollX>0||(o.intro==='build'&&intro<1900);if(on&&moving&&!reduce)raf=requestAnimationFrame(frame)}
  function want(){if(!raf&&!dead)raf=requestAnimationFrame(frame)}
  function wake(){lastInput=last=performance.now();want()}
  /* drag to turn (horizontal turns, vertical tilts); the page still scrolls vertically on touch (touch-action: pan-y) */
  cv.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY,t:tilt,w:yaw};try{cv.setPointerCapture(e.pointerId)}catch(x){}wake()});
  cv.addEventListener('pointermove',function(e){if(!drag)return;yaw=drag.w+(e.clientX-drag.x)*.012;tilt=Math.max(-1.45,Math.min(.6,drag.t+(e.clientY-drag.y)*.008));wake()});
  ['pointerup','pointercancel','lostpointercapture'].forEach(function(t){cv.addEventListener(t,function(){if(drag){drag=null;wake()}})});
  if(o.explodeBtn)o.explodeBtn.addEventListener('click',function(){eT=eT?0:1;o.explodeBtn.setAttribute('aria-pressed',!!eT);o.explodeBtn.textContent=eT?(o.explodeBtn.getAttribute('data-on')||'Put back together'):(o.explodeBtn.getAttribute('data-off')||'Take apart');wake()});
  var io=new IntersectionObserver(function(es){on=es[0].isIntersecting&&!D.hidden;if(on)want()},{rootMargin:'60px 0px'});io.observe(host);
  function vis(){if(D.hidden){on=false;return}var r=host.getBoundingClientRect();on=r.bottom>0&&r.top<W.innerHeight;if(on)want()}D.addEventListener('visibilitychange',vis);
  var ro=W.ResizeObserver?new ResizeObserver(want):null;if(ro)ro.observe(host);D.addEventListener('rx-theme',want);
  cv.addEventListener('webglcontextlost',function(e){e.preventDefault()});
  requestAnimationFrame(function(){host.classList.add('r3-ready')});want();
  return{canvas:cv,explode:function(b){eT=b?1:0;wake()},
    destroy:function(){dead=true;io.disconnect();if(ro)ro.disconnect();D.removeEventListener('visibilitychange',vis);D.removeEventListener('rx-theme',want);eng.destroy();cv.remove();labels.forEach(function(l){l.el.remove()})}}};

/* the model for a catalogue part: bearings drawn to their own sizes when bore, outside diameter and width are all printed
   (deep-groove ball, cylindrical roller and needle types only — other bearing types are not guessed); other lines get
   their type model. Returns {model, true:bool, kind} or null. */
RX3D.forPart=function(p,dims){var pn=String(p.partNumber||'').toUpperCase(),cat=p.category||'',t=(p.type||'').toLowerCase();
  /* a type model only where it is the same kind of product: grid couplings, industrial (roller / steel) chain, motors */
  if(cat==='Couplings')return/grid/.test(t)?{model:RX3D.coupling(),exact:false,what:'grid coupling'}:null;
  if(cat==='Chains')return/industrial chain/.test(t)?{model:RX3D.chain(),exact:false,what:'roller chain'}:null;
  if(cat==='Motors')return{model:RX3D.motor(),exact:false,what:'motor'};
  if(cat!=='Bearings')return null;
  /* types recognised from the designation: deep-groove ball (60xx–64xx, 6xxxx, 16xxx, 618xx, 619xx), cylindrical roller (NU, NJ, NUP, NF, N), needle (by type) */
  var b=pn.replace(/\s+/g,''),kind=/needle/.test(t)?'needle':/^(NU|NJ|NUP|NF|N)\d/.test(b)?'roller':/^(6[0-4]\d{2,3}|16\d{3}|61[89]\d{2,3})(?!\d)/.test(b)?'ball':null;
  if(dims&&kind)return{model:RX3D.bearing({d:dims.d,D:dims.D,B:dims.B,kind:kind,shields:/(ZZ|2Z|2RS|RS1|RSH|LLU|DDU|\bZ\b|-Z)/.test(pn)}),exact:true,kind:kind,what:{ball:'ball bearing',roller:'cylindrical roller bearing',needle:'needle bearing'}[kind]};
  if(!kind)return null;                                                   // spherical, tapered, angular contact …: not guessed
  return{model:RX3D.bearing({d:25,D:52,B:15,kind:kind,shields:false}),exact:false,kind:kind,what:{ball:'ball bearing',roller:'cylindrical roller bearing',needle:'needle bearing'}[kind]}};
})(window,document);
