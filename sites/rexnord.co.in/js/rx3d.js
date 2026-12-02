/* RX3D — real-time 3D for the site, hand-written WebGL (no library). Loaded on demand by RX.load3d() (app.js), never
   during first load.
     RX3D.mount(section)        home "Inside a ball bearing": scroll takes it apart and puts it back together
     RX3D.turntable(host, o)    part page, product lines, quick look, compare, quote sent, 404: drag to turn, take apart,
                                optional full-screen button, build-in / roll-in on arrival
     RX3D.full(model, o)        full screen: turn, pinch / scroll to zoom, take apart, reset, close (Esc)
     RX3D.forPart(p, dims)      the right model for a catalogue part (or null — nothing is guessed)
   Rules everywhere: draws only while on screen and the tab is visible; turns for a few seconds after the visitor last
   touched it, then settles and stops drawing; never reads layout per frame; reduced motion = still frames.
   Models are drawings of the product TYPE. A bearing drawn from a part's own catalogue sizes uses them for bore, outside
   diameter and width only; rolling elements, cage and housings are illustrative — every page says which. */
(function(W,D){'use strict';
var RX3D=W.RX3D={},PI=Math.PI,TAU=PI*2;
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
function ease(x){return 1-Math.pow(1-Math.max(0,Math.min(1,x)),3)}

/* ---------- geometry ---------- */
function G(){return{p:[],n:[],i:[]}}
function add(g,h,M){var base=g.p.length/3,k;for(k=0;k<h.p.length;k+=3){var x=h.p[k],y=h.p[k+1],z=h.p[k+2],a=h.n[k],b=h.n[k+1],c=h.n[k+2];
    if(M){g.p.push(M[0]*x+M[4]*y+M[8]*z+M[12],M[1]*x+M[5]*y+M[9]*z+M[13],M[2]*x+M[6]*y+M[10]*z+M[14]);var nx=M[0]*a+M[4]*b+M[8]*c,ny=M[1]*a+M[5]*b+M[9]*c,nz=M[2]*a+M[6]*b+M[10]*c,l=Math.hypot(nx,ny,nz)||1;g.n.push(nx/l,ny/l,nz/l)}
    else{g.p.push(x,y,z);g.n.push(a,b,c)}}
  for(k=0;k<h.i.length;k++)g.i.push(h.i[k]+base);return g}
function merge(){var g=G();for(var i=0;i<arguments.length;i++){var a=arguments[i];if(a)add(g,a[0]||a,a[1])}return g}
/* lathe: strips in (r,z) revolved about z, from angle a0 to a1 */
function lathe(strips,N,a0,a1){a0=a0||0;a1=a1==null?TAU:a1;var g=G();strips.forEach(function(s){var base=g.p.length/3,k=s.p.length,i,j;
  for(i=0;i<=N;i++){var a=a0+(a1-a0)*i/N,c=Math.cos(a),si=Math.sin(a);for(j=0;j<k;j++){var q=s.p[j],n=s.n[j]||s.n[0];g.p.push(q[0]*c,q[0]*si,q[1]);g.n.push(n[0]*c,n[0]*si,n[1])}}
  for(i=0;i<N;i++)for(j=0;j<k-1;j++){var v=base+i*k+j,w=v+k;g.i.push(v,w,v+1,v+1,w,w+1)}});return g}
function arc(cr,cz,rad,z0,z1,side,steps){var p=[],n=[];for(var i=0;i<=steps;i++){var z=z0+(z1-z0)*i/steps,r=cr+Math.sqrt(Math.max(0,rad*rad-(z-cz)*(z-cz)))*side;p.push([r,z]);n.push([(cr-r)/rad,(cz-z)/rad])}return{p:p,n:n}}
function outArc(cr,cz,rad,z0,z1,steps){var p=[],n=[];for(var i=0;i<=steps;i++){var z=z0+(z1-z0)*i/steps,r=cr+Math.sqrt(Math.max(0,rad*rad-(z-cz)*(z-cz)));p.push([r,z]);n.push([(r-cr)/rad,(z-cz)/rad])}return{p:p,n:n}}
/* profile: a closed counter-clockwise list of [r,z] points and arc strips; straight edges get their own outward normal */
function prof(items,N,a0,a1){var strips=[],first=null,cur=null;function segTo(q){if(cur){var dr=q[0]-cur[0],dz=q[1]-cur[1],l=Math.hypot(dr,dz);if(l>1e-9)strips.push({p:[cur,q],n:[[dz/l,-dr/l]]})}cur=q;if(!first)first=q}
  items.forEach(function(it){if(it.p){segTo(it.p[0]);strips.push(it);cur=it.p[it.p.length-1]}else segTo(it)});segTo(first);return lathe(strips,N||96,a0,a1)}
function crect(r0,r1,z0,z1,c){c=c==null?Math.min(r1-r0,z1-z0)*.12:c;return r0<=0?[[r1,z0+c],[r1,z1-c],[r1-c,z1],[0,z1],[0,z0],[r1-c,z0]]:[[r1,z0+c],[r1,z1-c],[r1-c,z1],[r0+c,z1],[r0,z1-c],[r0,z0+c],[r0+c,z0],[r1-c,z0]]}
function ring(r0,r1,z0,z1,N,c,a0,a1){return prof(crect(r0,r1,z0,z1,c),N||72,a0,a1)}
function sphere(r,a,b){var g=G(),i,j;for(i=0;i<=b;i++){var v=i/b*PI;for(j=0;j<=a;j++){var u=j/a*TAU,x=Math.sin(v)*Math.cos(u),y=Math.sin(v)*Math.sin(u),z=Math.cos(v);g.p.push(x*r,y*r,z*r);g.n.push(x,y,z)}}
  for(i=0;i<b;i++)for(j=0;j<a;j++){var q=i*(a+1)+j;g.i.push(q,q+a+1,q+1,q+1,q+a+1,q+a+2)}return g}
/* extrude a counter-clockwise outline (star-shaped from its centre) along z */
function extrude(poly,z0,z1){var g=G(),n=poly.length,cx=0,cy=0;poly.forEach(function(q){cx+=q[0]/n;cy+=q[1]/n});
  [[z1,1],[z0,-1]].forEach(function(c){var base=g.p.length/3;g.p.push(cx,cy,c[0]);g.n.push(0,0,c[1]);poly.forEach(function(q){g.p.push(q[0],q[1],c[0]);g.n.push(0,0,c[1])});
    for(var k=0;k<n;k++)g.i.push(base,base+1+k,base+1+(k+1)%n)});
  for(var k=0;k<n;k++){var A=poly[k],B=poly[(k+1)%n],ex=B[0]-A[0],ey=B[1]-A[1],l=Math.hypot(ex,ey)||1,nx=ey/l,ny=-ex/l,base=g.p.length/3;
    g.p.push(A[0],A[1],z0,B[0],B[1],z0,B[0],B[1],z1,A[0],A[1],z1);for(var m=0;m<4;m++)g.n.push(nx,ny,0);g.i.push(base,base+1,base+2,base,base+2,base+3)}return g}
function box(x0,x1,y0,y1,z0,z1){return extrude([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],z0,z1)}
function rbox(x0,x1,y0,y1,z0,z1,r){var p=[],cs=[[x1-r,y0+r,-PI/2],[x1-r,y1-r,0],[x0+r,y1-r,PI/2],[x0+r,y0+r,PI]];cs.forEach(function(c){for(var i=0;i<=4;i++){var a=c[2]+i/4*PI/2;p.push([c[0]+r*Math.cos(a),c[1]+r*Math.sin(a)])}});return extrude(p,z0,z1)}
function stadium(L,r,n){var p=[],i,a;for(i=0;i<=n;i++){a=-PI/2+PI*i/n;p.push([L/2+r*Math.cos(a),r*Math.sin(a)])}for(i=0;i<=n;i++){a=PI/2+PI*i/n;p.push([-L/2+r*Math.cos(a),r*Math.sin(a)])}return p}
function star(N,pts){var p=[];for(var k=0;k<N;k++)pts.forEach(function(q){var a=(k+q[1])*TAU/N;p.push([q[0]*Math.cos(a),q[0]*Math.sin(a)])});return p}
function hull(pts){pts=pts.slice().sort(function(a,b){return a[0]-b[0]||a[1]-b[1]});function cr(o,a,b){return(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])}
  var lo=[],up=[],i;for(i=0;i<pts.length;i++){while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],pts[i])<=0)lo.pop();lo.push(pts[i])}
  for(i=pts.length-1;i>=0;i--){while(up.length>=2&&cr(up[up.length-2],up[up.length-1],pts[i])<=0)up.pop();up.push(pts[i])}up.pop();lo.pop();return lo.concat(up)}
function circ(r,cx,cy,n){var p=[];for(var i=0;i<n;i++){var a=i/n*TAU;p.push([cx+r*Math.cos(a),cy+r*Math.sin(a)])}return p}
function rayPoly(poly,a){var dx=Math.cos(a),dy=Math.sin(a),best=1e9;for(var k=0;k<poly.length;k++){var A=poly[k],B=poly[(k+1)%poly.length],ex=B[0]-A[0],ey=B[1]-A[1],den=dx*ey-dy*ex;if(Math.abs(den)<1e-12)continue;
    var t=(A[0]*ey-A[1]*ex)/den,u=(A[0]*dy-A[1]*dx)/den;if(t>0&&u>=-1e-9&&u<=1+1e-9&&t<best)best=t}return best}
/* a plate with a round hole: outline = convex polygon around the origin, extruded between z0 and z1 */
function plate(poly,rIn,z0,z1,N){N=N||144;var g=G(),Q=[],P=[],i;for(i=0;i<N;i++){var a=i/N*TAU,r=rayPoly(poly,a);Q.push([r*Math.cos(a),r*Math.sin(a)]);P.push([rIn*Math.cos(a),rIn*Math.sin(a)])}
  [[z1,1],[z0,-1]].forEach(function(c){var b=g.p.length/3;for(i=0;i<N;i++){g.p.push(P[i][0],P[i][1],c[0],Q[i][0],Q[i][1],c[0]);g.n.push(0,0,c[1],0,0,c[1])}
    for(i=0;i<N;i++){var j=(i+1)%N;g.i.push(b+i*2,b+i*2+1,b+j*2+1,b+i*2,b+j*2+1,b+j*2)}});
  var sn=[];for(i=0;i<N;i++){var A=Q[i],B=Q[(i+1)%N],ex=B[0]-A[0],ey=B[1]-A[1],l=Math.hypot(ex,ey)||1;sn.push([ey/l,-ex/l])}
  for(i=0;i<N;i++){var j2=(i+1)%N,n0=sn[i],np=sn[(i-1+N)%N],nn=sn[j2],a0=n0[0]*np[0]+n0[1]*np[1]>.9?[(n0[0]+np[0])/2,(n0[1]+np[1])/2]:n0,a1=n0[0]*nn[0]+n0[1]*nn[1]>.9?[(n0[0]+nn[0])/2,(n0[1]+nn[1])/2]:n0,b2=g.p.length/3;
    g.p.push(Q[i][0],Q[i][1],z0,Q[j2][0],Q[j2][1],z0,Q[j2][0],Q[j2][1],z1,Q[i][0],Q[i][1],z1);g.n.push(a0[0],a0[1],0,a1[0],a1[1],0,a1[0],a1[1],0,a0[0],a0[1],0);g.i.push(b2,b2+1,b2+2,b2,b2+2,b2+3)}
  add(g,lathe([{p:[[rIn,z1],[rIn,z0]],n:[[-1,0]]}],N));return g}
function rrect(S,rc,n){var p=[],cs=[[S-rc,-(S-rc),-PI/2],[S-rc,S-rc,0],[-(S-rc),S-rc,PI/2],[-(S-rc),-(S-rc),PI]];cs.forEach(function(c){for(var i=0;i<=n;i++){var a=c[2]+i/n*PI/2;p.push([c[0]+rc*Math.cos(a),c[1]+rc*Math.sin(a)])}});return p}
function hexNut(r,z0,z1){return extrude(star(6,[[r,0]]),z0,z1)}
function boltRing(n,R,r,z0,z1,head){var g=G();for(var i=0;i<n;i++){var a=(i+.5)/n*TAU,M=tr(R*Math.cos(a),R*Math.sin(a),0);add(g,ring(0,r,z0,z1,16,r*.2),M);if(head)add(g,hexNut(r*1.75,head[0],head[1]),m3(M,rz(a)))}return g}

/* materials: sRGB colour, metalness, roughness, clear coat — plain, no glow */
function mat(r,g,b,m,ro,cl){return[r,g,b,m,ro,cl||0]}
var STEEL=mat(.74,.76,.8,1,.28),POLISH=mat(.9,.91,.93,1,.1),CAGE=mat(.62,.64,.67,.9,.42),DARK=mat(.26,.27,.29,.85,.36),RUBBER=mat(.09,.09,.1,0,.7),
  CAST=mat(.43,.47,.52,0,.55,.25),PAINTB=mat(.19,.37,.58,0,.38,.7),PAINTD=mat(.21,.24,.28,0,.42,.5),URETH=mat(.95,.48,.12,0,.5,.2),BRASS=mat(.78,.62,.33,1,.35),HOLE=mat(.05,.05,.06,0,.9);

/* ---------- bearings: outer dimensions d × D × B (any unit) ---------- */
var KIND_NAME={ball:'ball bearing',angular:'angular contact ball bearing',selfalign:'self-aligning ball bearing',roller:'cylindrical roller bearing',spherical:'spherical roller bearing',tapered:'tapered roller bearing',needle:'needle roller bearing'};
RX3D.bearing=function(o){var RO=o.D/2,RB=o.d/2,h=o.B/2,sect=RO-RB,RP=(RO+RB)/2,kind=o.kind||'ball',s=o.B,c=Math.min(sect,o.B)*.07,parts=[],labels=[],outer,inner,elems=[],cageA,cageZ,er;
  function E(S){return S.e}
  if(kind==='ball'||kind==='angular'){var BR=Math.min(sect*.3,h*1.05),RG=BR*1.04,rO=RP+BR*.62,rI=RP-BR*.62,ZG=Math.min(h*.96,Math.sqrt(Math.max(0,RG*RG-(rO-RP)*(rO-RP))));er=BR;
    var lowO=kind==='angular'?RP+BR*.22:rO,ZL=Math.min(h*.96,Math.sqrt(Math.max(0,RG*RG-(lowO-RP)*(lowO-RP))));
    outer=prof([[RO,-h+c],[RO,h-c],[RO-c,h],[lowO+c*.6,h],[lowO,h-c*.6],[lowO,ZL],arc(RP,0,RG,ZL,-ZG,1,24),[rO,-ZG],[rO,-h+c*.6],[rO+c*.6,-h],[RO-c,-h]],120);
    inner=prof([[rI,-h+c*.6],[rI,-ZG],arc(RP,0,RG,-ZG,ZG,-1,24),[rI,ZG],[rI,h-c*.6],[rI-c*.6,h],[RB+c,h],[RB,h-c],[RB,-h+c],[RB+c,-h],[rI-c*.6,-h]],120);
    var NB=Math.max(6,Math.min(28,Math.floor(TAU*RP/(BR*2*1.5))));elems.push({g:sphere(BR,30,22),m:POLISH,n:NB,R:RP,z:0,tilt:0});cageZ=BR*.62;cageA=[RP-BR*.42,RP+BR*.42]}
  else if(kind==='selfalign'){var b2=Math.min(sect*.22,h*.48),zb=h*.48,Rs=Math.hypot(RP,zb)+b2;er=b2;
    outer=prof([[RO,-h+c],[RO,h-c],[RO-c,h],[Math.sqrt(Rs*Rs-h*h),h],arc(0,0,Rs,h,-h,1,30),[RO-c,-h]],120);
    var rIb=RP-b2*.62;inner=prof([[rIb,-h+c*.6],[rIb,-zb-b2*.8],arc(RP,-zb,b2*1.04,-zb-b2*.8,-zb+b2*.8,-1,14),[rIb,0],[rIb,zb-b2*.8],arc(RP,zb,b2*1.04,zb-b2*.8,zb+b2*.8,-1,14),[rIb,h-c*.6],[rIb-c*.6,h],[RB+c,h],[RB,h-c],[RB,-h+c],[RB+c,-h],[rIb-c*.6,-h]],120);
    var NS=Math.max(8,Math.floor(TAU*RP/(b2*2*1.3)));elems.push({g:sphere(b2,24,18),m:POLISH,n:NS,R:RP,z:zb,tilt:0},{g:sphere(b2,24,18),m:POLISH,n:NS,R:RP,z:-zb,tilt:0,phase:.5});cageZ=0;cageA=[RP-b2*.5,RP+b2*.5]}
  else if(kind==='spherical'){var dr=Math.min(sect*.24,h*.5),L=h*.82,zr=h*.46,Rsp=Math.hypot(RP,zr)+dr,al=Math.atan2(zr,RP);er=dr;
    outer=prof([[RO,-h+c],[RO,h-c],[RO-c,h],[Math.sqrt(Rsp*Rsp-h*h),h],arc(0,0,Rsp,h,-h,1,30),[RO-c,-h]],120);
    var rIa=RP-dr*1.05,rIc=RP-dr*.7;inner=prof([[rIa,-h+c*.6],[rIc,-zr*.25],[rIc+dr*.25,-zr*.15],[rIc+dr*.25,zr*.15],[rIc,zr*.25],[rIa,h-c*.6],[rIa-c*.6,h],[RB+c,h],[RB,h-c],[RB,-h+c],[RB+c,-h],[rIa-c*.6,-h]],120);
    var bar=prof([outArc(-(L*L/(8*dr*.18))+dr,0,L*L/(8*dr*.18),-L/2,L/2,18),[dr*.6,L/2],[0,L/2],[0,-L/2],[dr*.6,-L/2]],28);
    var NR=Math.max(8,Math.floor(TAU*RP/(dr*2*1.18)));elems.push({g:bar,m:STEEL,n:NR,R:RP,z:zr,tilt:-al},{g:bar,m:STEEL,n:NR,R:RP,z:-zr,tilt:al,phase:.5});cageZ=0;cageA=[RP-dr*.4,RP+dr*.4]}
  else if(kind==='tapered'){var ps=Math.atan2(sect*.15,o.B)*.9,cupA=RP+sect*.2,cupB=RP+sect*.05,trr=sect*.2,TL=o.B*.62;er=trr;
    outer=prof([[RO,-h+c],[RO,h-c],[RO-c,h],[cupA,h],[cupB+sect*.08,-h],[RO-c,-h]],120);
    var coA=RP-sect*.2,coB=RP-sect*.34;inner=prof([[coB,-h*.72],[coA,h*.7],[coA+sect*.12,h*.72],[coA+sect*.12,h],[RB+c,h],[RB,h-c],[RB,-h+c],[RB+c,-h],[coB-sect*.05,-h],[coB-sect*.05,-h*.72]],120);
    var cone=prof([[trr*.78,-TL/2],[trr,TL/2],[0,TL/2],[0,-TL/2]],28);var NT=Math.max(10,Math.floor(TAU*RP/(trr*2*1.15)));elems.push({g:cone,m:STEEL,n:NT,R:RP,z:0,tilt:ps});cageZ=h*.55;cageA=[RP-trr*.3,RP+trr*.6]}
  else{er=kind==='needle'?Math.min(sect*.24,h*.32):Math.min(sect*.28,h*.5);var rl=(kind==='needle'?.8:.6)*s,rO2=RP+er,rI2=RP-er,rib=RP+er*.45,g2=s*.03;
    outer=kind==='needle'?ring(rO2,RO,-h,h,120,c):prof([[RO,-h+c],[RO,h-c],[RO-c,h],[rib,h],[rib,rl/2+g2],[rO2,rl/2+g2],[rO2,-rl/2-g2],[rib,-rl/2-g2],[rib,-h],[RO-c,-h]],120);
    inner=ring(RB,rI2,-h,h,120,c);elems.push({g:prof(crect(0,er,-rl/2,rl/2,er*.12),24),m:STEEL,n:Math.max(8,Math.min(64,Math.floor(TAU*RP/(er*2*1.22)))),R:RP,z:0,tilt:0});cageZ=rl/2+s*.05;cageA=[RP-er*.45,RP+er*.45]}
  parts.push({g:outer,m:STEEL,at:function(S){return tr(0,0,-E(S)*s*1.2)}},{g:inner,m:STEEL,at:function(S){return m3(tr(0,0,E(S)*s*1.2),rz(S.spin))}});
  elems.forEach(function(el){parts.push({g:el.g,m:el.m,n:el.n,at:function(S,k){var a=S.spin*.4+(k+(el.phase||0))/el.n*TAU,r=el.R+E(S)*sect*.85,z=el.z*(1+E(S)*.6)+E(S)*s*.15;return m3(tr(Math.cos(a)*r,Math.sin(a)*r,z),rz(a),ry(el.tilt))}})});
  var cage=ring(cageA[0],cageA[1],-s*.025,s*.025,96,s*.006);
  [1,-1].forEach(function(sg){if(cageZ===0&&sg<0)return;parts.push({g:cage,m:kind==='spherical'||kind==='tapered'?BRASS:CAGE,at:function(S){return m3(tr(0,0,sg*(cageZ+E(S)*s*.6)),rz(S.spin*.4))}})});
  var shRin=RP-er*.62+sect*.03,shRout=RP+er*.62+sect*.06;
  if(o.shields)[1,-1].forEach(function(sg){parts.push({g:ring(shRin,shRout,-s*.022,s*.022,96,s*.008),m:RUBBER,at:function(S){return tr(0,0,sg*(h-s*.05+E(S)*s*1.7))}})});
  labels.push({t:'Outer ring',at:function(S){return[tr(0,0,-E(S)*s*1.2),RO,0,0]}},{t:'Inner ring',at:function(S){return[tr(0,0,E(S)*s*1.2),-(RP-er*.7),0,h]}},
    {t:{ball:'Ball',angular:'Ball',selfalign:'Ball',spherical:'Barrel roller',tapered:'Tapered roller',needle:'Needle roller',roller:'Roller'}[kind],at:function(S){var a=S.spin*.4+PI*1.25,r=RP+E(S)*sect*.85;return[tr(Math.cos(a)*r,Math.sin(a)*r,E(S)*s*.15+elems[0].z*(1+E(S)*.6)),0,0,er]}},
    {t:'Cage',at:function(S){return[tr(0,0,-(cageZ+E(S)*s*.6)),0,-RP,0]}});
  if(o.shields)labels.push({t:'Shield',at:function(S){return[tr(0,0,h-s*.05+E(S)*s*1.7),0,shRout,0]}});
  return{parts:parts,labels:labels,R:Math.max(RO*1.2,Math.hypot(RO,h+s*1.8)*.92),view:[-.62,-.5],name:KIND_NAME[kind]}};

/* ---------- mounted units: housing + insert bearing (set screws) ---------- */
RX3D.mounted=function(kind){var D=52,d=25,Ri=D/2,w=26,parts=[],labels=[],house=G(),H=D*.9,Rb=Ri*(kind==='pillow'?1.46:1.36),bare=kind==='insert';
  function E(S){return S.e}
  if(kind==='pillow'){add(house,ring(Ri,Rb,-w/2,w/2,96,2));add(house,rbox(-D*.62,D*.62,-H+D*.2,-Ri*.92,-w*.46,w*.46,4));add(house,rbox(-D*1.32,D*1.32,-H,-H+D*.25,-w*.5,w*.5,5));
    [-1,1].forEach(function(sg){add(house,ring(0,3.6,0,1.2,20,.4),m3(tr(sg*D*1.04,-H+D*.25,0),rx(-PI/2)))});}
  else if(kind==='flange4'||kind==='flange2'||kind==='takeup'){var poly=kind==='flange4'?rrect(D*1.05,D*.28,8):kind==='flange2'?hull(stadium(D*1.95,D*.33,10).concat(circ(Rb*1.02,0,0,40))):rrect(D*.92,D*.16,6);
    if(kind==='takeup')poly=poly.map(function(q){return[q[0]*.9,q[1]*1.12]});
    add(house,plate(poly,Ri,-w*.22,w*.22));add(house,ring(Ri,Rb*.96,-w/2,w/2,96,2));
    var hp=kind==='flange4'?[[1,1],[1,-1],[-1,1],[-1,-1]].map(function(q){return[q[0]*D*.76,q[1]*D*.76]}):kind==='flange2'?[[D*.98,0],[-D*.98,0]]:[];
    hp.forEach(function(q){add(house,ring(0,3.6,w*.22,w*.22+.6,20,.3),tr(q[0],q[1],0))});
    if(kind==='takeup'){[-1,1].forEach(function(sg){add(house,box(sg*D*.83-2.5,sg*D*.83+2.5,-D*.98,D*.98,-w*.2-.4,w*.2+.4))});}}
  else if(kind==='round'){add(house,ring(Ri,D*1.05,-w*.2,w*.2,120,2));add(house,ring(Ri,Rb*.98,-w/2,w/2,96,2));add(house,ring(Rb*.98,Rb*1.12,-w*.2-4,-w*.2,96,1));
    for(var i=0;i<4;i++){var a=i/4*TAU+PI/4;add(house,ring(0,3.4,w*.2,w*.2+.6,20,.3),tr(Math.cos(a)*D*.82,Math.sin(a)*D*.82,0))}}
  else if(kind==='cartridge'){add(house,ring(Ri,Rb*1.05,-w/2,w/2,120,2));add(house,ring(Rb*1.05,Rb*1.3,w*.15,w/2,120,1.5))}
  var holes=G();if(kind==='pillow')[-1,1].forEach(function(sg){add(holes,ring(0,3.2,0,.2,20,0),m3(tr(sg*D*1.04,-H+D*.25+1.25,0),rx(-PI/2)))});
  var gf=merge([ring(0,2.2,0,5,16,.4),rx(-PI/2)],[sphere(2.4,14,10),tr(0,7,0)]);
  if(!bare)parts.push({g:house,m:CAST,at:function(){return id()}},{g:gf,m:BRASS,at:function(S){return tr(0,Rb*(kind==='pillow'||kind==='cartridge'?1:.96)+E(S)*14,0)}});if(holes.p.length)parts.push({g:holes,m:HOLE,at:function(){return id()}});
  /* insert: spherical outside, extended inner ring with two set screws */
  var Rs=Math.hypot(Ri,8)*.995,ins=prof([outArc(0,0,Rs,-8,8,20),[Ri*.72,8],[Ri*.72,-8]],96);
  var inr=ring(d/2,d/2+4.2,-17,17,96,.8),screw=merge([ring(0,1.7,0,4,12,.3),rx(-PI/2)]),seal=ring(d/2+4.4,Ri*.72,-.5,.5,72,.1);
  parts.push({g:ins,m:STEEL,at:function(S){return tr(0,0,E(S)*30)}},{g:inr,m:STEEL,at:function(S){return m3(tr(0,0,E(S)*52),rz(S.spin))}},
    {g:seal,m:RUBBER,at:function(S){return tr(0,0,8.2+E(S)*36)}},{g:seal,m:RUBBER,at:function(S){return tr(0,0,-8.2+E(S)*24)}},
    {g:screw,m:DARK,n:2,at:function(S,k){return m3(tr(0,0,E(S)*52),rz(S.spin+k*PI/3),tr(0,d/2+4+E(S)*6,13))}});
  if(!bare)labels.push({t:{pillow:'Pillow block housing',flange4:'Flange housing',flange2:'Flange housing',round:'Flange housing',takeup:'Take-up frame',cartridge:'Cartridge housing'}[kind]||'Housing',at:function(){return[id(),0,kind==='pillow'?-H*.7:-Rb*.9,0]}});
  labels.push({t:'Insert bearing',at:function(S){return[tr(0,0,E(S)*30),Rs*.9,0,4]}},{t:'Set screws',at:function(S){return[m3(tr(0,0,E(S)*52),rz(S.spin)),0,d/2+8,13]}});
  return{parts:parts,labels:labels,R:bare?D*1.55:kind==='pillow'||kind==='flange2'?D*1.65:D*1.5,view:[-.42,-.62],name:{insert:'insert ball bearing',pillow:'pillow block bearing unit',flange4:'4-bolt flange bearing unit',flange2:'2-bolt flange bearing unit',round:'round flange bearing unit',takeup:'take-up bearing unit',cartridge:'cartridge bearing unit'}[kind]}};

/* ---------- cam follower (stud) / yoke roller ---------- */
RX3D.camFollower=function(yoke){var Ro=20,W=14,parts=[],labels=[];function E(S){return S.e}
  var roller=prof([outArc(Ro-60,0,60,-W/2+1,W/2-1,16),[Ro-1.2,W/2],[Ro*.62,W/2],[Ro*.62,-W/2],[Ro-1.2,-W/2]],96);
  parts.push({g:roller,m:STEEL,at:function(S){return rz(S.spin)}});
  var need=prof(crect(0,1.4,-W*.38,W*.38,.2),12);parts.push({g:need,m:POLISH,n:22,at:function(S,k){var a=k/22*TAU,r=Ro*.62-1.4+E(S)*10;return m3(tr(Math.cos(a)*r,Math.sin(a)*r,E(S)*-8),rz(a))}});
  if(yoke){parts.push({g:ring(5,Ro*.62-2.8,-W/2-1,W/2+1,72,.6),m:STEEL,at:function(S){return tr(0,0,E(S)*-22)}});labels.push({t:'Inner ring',at:function(S){return[tr(0,0,E(S)*-22),0,-8,W/2]}})}
  else{var stud=merge(ring(0,Ro*.5,-W/2-2,-W/2,48,.5),ring(0,Ro*.31,-W/2,W/2+1,40,.4),[ring(0,Ro*.27,0,24,40,.4),tr(0,0,W/2+1)]),thr=ring(Ro*.27,Ro*.285,W/2+6,W/2+25,40,.05);
    parts.push({g:stud,m:DARK,at:function(S){return tr(0,0,E(S)*26)}},{g:thr,m:DARK,at:function(S){return tr(0,0,E(S)*26)}});labels.push({t:'Stud',at:function(S){return[tr(0,0,E(S)*26),Ro*.3,0,W/2+18]}})}
  labels.push({t:'Outer ring',at:function(){return[id(),Ro,0,0]}},{t:'Needle rollers',at:function(S){return[tr(0,0,E(S)*-8),0,-(Ro*.62+E(S)*10),0]}});
  return{parts:parts,labels:labels,R:yoke?Ro*1.5:Ro*1.95,view:[-.5,-.9],name:yoke?'yoke roller':'stud cam follower'}};

/* ---------- couplings ---------- */
function hub(Rf,Rh,bore,Lh,tf){return merge(ring(bore,Rh,-Lh,-tf,72,1.2),ring(bore,Rf,-tf,0,96,1))}
RX3D.coupling=function(type){type=type||'grid';var parts=[],labels=[],R=88,view=[-.42,-.9];function E(S){return S.e}
  var flip=sc(1,1,-1);
  function twoHubs(g,gap,ex,m){parts.push({g:g,m:m||STEEL,at:function(S){return m3(tr(0,0,-gap-E(S)*ex),rz(S.spin))}},{g:g,m:m||STEEL,at:function(S){return m3(tr(0,0,gap+E(S)*ex),flip,rz(S.spin))}});
    labels.push({t:'Hub',at:function(S){return[tr(0,0,-gap-E(S)*ex),0,-20,-30]}})}
  if(type==='grid'){var NT=40,hb=G();add(hb,ring(15,28,-41.5,-13.5,64,1.2));add(hb,ring(15,44,-13.5,-1.5,80,1));var tw=TAU*47/NT*.5;for(var i=0;i<NT;i++)add(hb,box(43.5,50,-tw/2,tw/2,-13.5,-1.5),rz(i/NT*TAU));
    var gr=G();for(i=0;i<NT;i++){add(gr,box(44.6,50.6,-.8,.8,-12.6,12.6),rz((i+.5)/NT*TAU));var z=i%2?12.6:-14.2;add(gr,box(49.4,51.2,-TAU*50/NT/2-.8,TAU*50/NT/2+.8,z,z+1.6),rz((i+1)/NT*TAU))}
    var cv=[[58,-19],[58,19],[30,19],[30,17],[56,17],[56,-17],[30,-17],[30,-19]];
    twoHubs(hb,0,34);parts.push({g:gr,m:DARK,at:function(S){return m3(rz(S.spin),sc(1+E(S)*.22))}},
      {g:merge(prof(cv,64,0,PI),boltRing(0,0,0,0,0)),m:PAINTD,at:function(S){return tr(0,E(S)*46,0)}},{g:prof(cv,64,PI,TAU),m:PAINTD,at:function(S){return tr(0,-E(S)*46,0)}});
    var bl=G();[[-1,1],[1,1],[-1,-1],[1,-1]].forEach(function(q){add(bl,merge([ring(0,2.6,0,12,16,.3),rx(-PI/2)],[hexNut(4.4,0,3),rx(-PI/2)]),tr(q[0]*50,0,q[1]*9))});parts.push({g:bl,m:DARK,at:function(S){return tr(0,E(S)*46-6,0)}});
    labels.push({t:'Grid spring',at:function(S){return[sc(1+E(S)*.22),51,0,0]}},{t:'Cover',at:function(S){return[tr(0,E(S)*46,0),0,58,0]}});R=100}
  else if(type==='disc'){var h1=hub(46,26,12,40,9),sp=merge(ring(30,34,-22,22,72,.8),ring(30,46,-26,-22,96,.8),ring(30,46,22,26,96,.8)),pack=ring(30,47,-1.4,1.4,96,.2),
      bolts=boltRing(6,39,2.6,-6,6,[-8,-5]);twoHubs(h1,28,40);
    parts.push({g:sp,m:STEEL,at:function(S){return rz(S.spin)}},{g:pack,m:CAGE,at:function(S){return m3(tr(0,0,-27-E(S)*20),rz(S.spin))}},{g:pack,m:CAGE,at:function(S){return m3(tr(0,0,27+E(S)*20),rz(S.spin))}},
      {g:bolts,m:DARK,at:function(S){return m3(tr(0,0,-27-E(S)*30),rz(S.spin))}},{g:bolts,m:DARK,at:function(S){return m3(tr(0,0,27+E(S)*30),flip,rz(S.spin))}});
    labels.push({t:'Disc pack',at:function(S){return[tr(0,0,27+E(S)*20),0,47,0]}},{t:'Spacer',at:function(){return[id(),34,0,0]}});R=108;view=[-.35,-1.05]}
  else if(type==='gear'){var gh=merge(ring(14,26,-44,-4,64,1),extrude(star(34,[[34,0],[37.5,.16],[37.5,.34],[34,.5]]),-14,-4)),sl=merge(ring(38,46,-2,30,96,1),ring(30,56,-2,6,96,1),ring(30,38,24,30,72,.8)),
      bolts=boltRing(8,50,2.6,-10,10,[6,9]);twoHubs(gh,0,30);
    parts.push({g:sl,m:STEEL,at:function(S){return m3(tr(0,0,-2-E(S)*16),flip,rz(S.spin))}},{g:sl,m:STEEL,at:function(S){return m3(tr(0,0,2+E(S)*16),rz(S.spin))}},{g:bolts,m:DARK,at:function(S){return m3(tr(0,0,E(S)*-4),rz(S.spin))}});
    labels.push({t:'Sleeve',at:function(S){return[tr(0,0,2+E(S)*16),0,46,14]}},{t:'Gear teeth',at:function(S){return[tr(0,0,-E(S)*30),37,0,-9]}});R=84}
  else if(type==='elastomeric'){var eh=merge(ring(12,22,-36,-10,64,1),ring(12,38,-10,-4,96,1)),el=prof([[48,-12],[48,12],[44,15],[26,15],[24,12],[24,-12],[26,-15],[44,-15]],64,0,PI),el2=prof([[48,-12],[48,12],[44,15],[26,15],[24,12],[24,-12],[26,-15],[44,-15]],64,PI,TAU),
      bolts=boltRing(8,32,2.4,-8,8,[-11,-8]);twoHubs(eh,16,26);
    parts.push({g:el,m:URETH,at:function(S){return m3(tr(0,E(S)*34,0),rz(S.spin))}},{g:el2,m:URETH,at:function(S){return m3(tr(0,-E(S)*34,0),rz(S.spin))}},{g:bolts,m:DARK,at:function(S){return m3(tr(0,0,-E(S)*40),rz(S.spin))}});
    labels.push({t:'Flexible element',at:function(S){return[tr(0,E(S)*34,0),0,48,0]}});R=96}
  else if(type==='flange'){var fl=merge(ring(36,62,-4,4,120,.8),boltRing(8,52,3.2,4,4.8,null)),elm=prof([outArc(40,0,12,-10,10,16),[38,10],[22,9],[22,-9],[38,-10]],96),hb2=merge(ring(10,22,0,34,64,1),ring(10,30,0,6,72,1));
    parts.push({g:fl,m:STEEL,at:function(S){return m3(tr(0,0,-14-E(S)*26),rz(S.spin))}},{g:elm,m:RUBBER,at:function(S){return m3(rz(S.spin))}},{g:hb2,m:STEEL,at:function(S){return m3(tr(0,0,10+E(S)*30),rz(S.spin))}});
    labels.push({t:'Flange',at:function(S){return[tr(0,0,-14-E(S)*26),62,0,0]}},{t:'Rubber element',at:function(){return[id(),0,52,0]}},{t:'Hub',at:function(S){return[tr(0,0,10+E(S)*30),0,-22,30]}});R=84}
  else if(type==='fluid'){var half=prof([outArc(0,0,64,0,30,14),[40,30],[40,34],[22,34],[22,26],[0,26],[0,0]],96),half2=prof([outArc(0,0,64,-30,0,14),[0,0],[0,-26],[22,-26],[22,-30],[40,-30]],96),
      vanes=extrude(star(24,[[18,-.08],[58,-.04],[58,.04],[18,.08]]),-2,2),ribs=G(),shaft=ring(0,10,-40,70,32,1);
    for(var r2=0;r2<12;r2++)add(ribs,box(48,66,-1.2,1.2,-6,6),rz(r2/12*TAU));
    parts.push({g:half,m:PAINTD,at:function(S){return m3(tr(0,0,E(S)*36),rz(S.spin))}},{g:half2,m:PAINTD,at:function(S){return m3(tr(0,0,-E(S)*36),rz(S.spin))}},{g:ribs,m:PAINTD,at:function(S){return m3(tr(0,0,E(S)*36),rz(S.spin))}},
      {g:vanes,m:STEEL,at:function(S){return m3(tr(0,0,6),rz(S.spin*.9))}},{g:vanes,m:CAGE,at:function(S){return m3(tr(0,0,-6),rz(S.spin))}},{g:shaft,m:DARK,at:function(S){return rz(S.spin)}});
    labels.push({t:'Housing',at:function(S){return[tr(0,0,E(S)*36),0,64,8]}},{t:'Impeller & runner',at:function(){return[id(),0,-58,0]}});R=96}
  else if(type==='chain'){var Nn=18,P=12.7,Rp=P*Nn/TAU,spk=merge(extrude(star(Nn,[[Rp-4.2,0],[Rp-3.6,.13],[Rp-.3,.3],[Rp+3.6,.47],[Rp+3.6,.53],[Rp-.3,.7],[Rp-3.6,.87]]),-3,3),ring(10,Rp-6,-12,-3,64,.8)),
      rol=ring(2.2,4,-3.6,3.6,20,.4),pl=extrude(stadium(P,5.6,8),-.6,.6);
    parts.push({g:spk,m:STEEL,at:function(S){return m3(tr(0,0,-5-E(S)*22),rz(S.spin))}},{g:spk,m:STEEL,at:function(S){return m3(tr(0,0,5+E(S)*22),flip,rz(S.spin))}});
    [-5,5].forEach(function(zc){parts.push({g:rol,m:POLISH,n:Nn,at:function(S,k){var a=S.spin+(k)/Nn*TAU,r=Rp+E(S)*16;return m3(tr(Math.cos(a)*r,Math.sin(a)*r,zc*(1+E(S)*.4)))}})});
    [-9.2,-.8,.8,9.2].forEach(function(zp,ii){parts.push({g:pl,m:ii%3?CAGE:STEEL,n:Nn,at:function(S,k){if((k+ii)%2)return null;var a=S.spin+(k+.5)/Nn*TAU,r=(Rp)*Math.cos(PI/Nn)+E(S)*16;return m3(tr(Math.cos(a)*r,Math.sin(a)*r,zp*(1+E(S)*.4)),rz(a+PI/2))}})});
    var cov=prof([[Rp+10,-16],[Rp+10,16],[Rp+7,16],[Rp+7,-16]],96);parts.push({g:cov,m:PAINTD,at:function(S){return m3(tr(0,0,E(S)*-70),sc(1,1,1))}});
    labels.push({t:'Sprocket',at:function(S){return[tr(0,0,-5-E(S)*22),0,-(Rp-8),0]}},{t:'Duplex roller chain',at:function(S){return[id(),0,Rp+E(S)*16,6]}},{t:'Cover',at:function(S){return[tr(0,0,-E(S)*70),Rp+10,0,0]}});R=82;view=[-.45,-.7]}
  else if(type==='driveshaft'){var tube=ring(18,21,-50,50,64,.6),yoke=merge(ring(0,22,-4,0,64,1),box(-16,-10,-6,6,0,18),box(10,16,-6,6,0,18)),cross=merge([ring(0,3,-15,15,16,.4),ry(PI/2)],ring(0,3,-15,15,16,.4));
    [-1,1].forEach(function(sg){var M0=sg>0?id():sc(1,1,-1);
      parts.push({g:yoke,m:STEEL,at:function(S){return m3(tr(0,0,sg*(54+E(S)*26)),M0,rz(S.spin),tr(0,0,0))}},{g:yoke,m:STEEL,at:function(S){return m3(tr(0,0,sg*(50+E(S)*10)),sg>0?sc(1,1,-1):id(),rz(S.spin+PI/2))}},
        {g:cross,m:DARK,at:function(S){return m3(tr(0,0,sg*(66+E(S)*18)),rz(S.spin))}})});
    parts.push({g:tube,m:STEEL,at:function(S){return rz(S.spin)}});labels.push({t:'Tube',at:function(){return[id(),0,21,0]}},{t:'Universal joint',at:function(S){return[tr(0,0,66+E(S)*18),0,-16,0]}});R=74;view=[-.3,-1.2]}
  return{parts:parts,labels:labels,R:R,view:view,name:type+(type==='driveshaft'?'':' coupling')}};

/* ---------- roller chain over a sprocket ---------- */
RX3D.chain=function(){var P=19.05,N=17,Rp=P*N/TAU,Ls=70,S0=2*Ls+PI*Rp;
  var spr=merge(extrude(star(N,[[Rp-6.4,0],[Rp-5.6,.13],[Rp-.4,.3],[Rp+5.4,.47],[Rp+5.4,.53],[Rp-.4,.7],[Rp-5.6,.87]]),-4.6,4.6),ring(11,22,-14,14,48,1));
  var roller=ring(3.4,6,-5.7,5.7,28,.5),pin=prof(crect(0,3.2,-11.2,11.2,.5),20),plt=extrude(stadium(P,8.3,10),-.9,.9);
  function pos(s){if(s<Ls)return[Rp,-Ls+s];if(s<Ls+PI*Rp){var a=(s-Ls)/Rp;return[Rp*Math.cos(a),Rp*Math.sin(a)]}return[-Rp,-(s-Ls-PI*Rp)]}
  var NL=Math.floor(S0/P)+1,lift=tr(0,4,0);
  function link(S,k){var s=S.travel%P+k*P;return s<=S0?pos(s):null}
  function plateAt(S,k,outer,side){var a=link(S,k),b=link(S,k+1);if(!a||!b)return null;var idx=k+Math.floor(S.travel/P);if((idx%2===0)!==outer)return null;
    return m3(lift,tr((a[0]+b[0])/2,(a[1]+b[1])/2,side*((outer?9:7)+S.e*(outer?16:8))),rz(Math.atan2(b[1]-a[1],b[0]-a[0])))}
  return{parts:[{g:spr,m:STEEL,at:function(S){return m3(lift,tr(0,0,-S.e*20),rz((S.travel-Ls)/Rp))}},
      {g:roller,m:POLISH,n:NL,at:function(S,k){var a=link(S,k);return a?m3(lift,tr(a[0],a[1],0)):null}},
      {g:pin,m:DARK,n:NL,at:function(S,k){var a=link(S,k);return a?m3(lift,tr(a[0],a[1],S.e*22)):null}},
      {g:plt,m:STEEL,n:NL,at:function(S,k){return plateAt(S,k,true,1)}},{g:plt,m:STEEL,n:NL,at:function(S,k){return plateAt(S,k,true,-1)}},
      {g:plt,m:CAGE,n:NL,at:function(S,k){return plateAt(S,k,false,1)}},{g:plt,m:CAGE,n:NL,at:function(S,k){return plateAt(S,k,false,-1)}}],
    labels:[{t:'Sprocket',at:function(S){return[m3(lift,tr(0,0,-S.e*20)),0,-24,0]}},{t:'Roller',at:function(S){var a=link(S,3)||[Rp,0];return[m3(lift,tr(a[0],a[1],0)),6,0,0]}},
      {t:'Pin',at:function(S){var a=link(S,NL-5)||[-Rp,0];return[m3(lift,tr(a[0],a[1],S.e*22)),0,0,11]}},{t:'Link plate',at:function(S){var a=link(S,Math.floor(NL/2))||[0,Rp];return[m3(lift,tr(a[0],a[1],9+S.e*16)),0,8,0]}}],
    R:92,view:[-.28,-.55],name:'roller chain'}};

/* ---------- electric motor ---------- */
RX3D.motor=function(){var frame=G(),f;add(frame,ring(33,40,-40,30,64,.6));for(f=0;f<28;f++)add(frame,rbox(39.5,47,-1.3,1.3,-40,30,.6),rz(f/28*TAU));
  add(frame,rbox(-14,14,44,58,-14,16,2));[-1,1].forEach(function(sg){add(frame,rbox(sg>0?20:-36,sg>0?36:-20,-50,-38,-32,24,1.2))});
  add(frame,merge([prof([outArc(0,0,5,-5,5,10),[0,5],[0,-5]],20),m3(tr(0,52,-12),rx(PI/2))]));                          // lifting eye
  var plateN=rbox(-12,12,-6,6,0,.6,1),shieldF=merge(ring(8,42,30,37,64,1),ring(8,17,37,45,40,.8)),shieldR=merge(ring(8,42,-47,-40,64,1),ring(8,17,-55,-47,40,.8));
  var rotor=merge(ring(8,31,-36,26,64,.6),prof(crect(0,7,-70,84,.8),32),[box(-2,2,6,9,62,80),null]);
  var fan=merge(extrude(star(8,[[10,-.12],[34,-.02],[34,.16],[10,.2]]),-66,-61),ring(6,12,-68,-58,24,.6)),cover=prof([[42,-55],[42,-88],[40,-90],[0,-90],[0,-88],[39.5,-88],[39.5,-55]],64),lid=rbox(-15,15,58,61,-15,17,2);
  return{parts:[{g:frame,m:PAINTB,at:function(){return id()}},{g:plateN,m:POLISH,at:function(){return m3(tr(0,42.5,-5),rx(-PI/2))}},{g:lid,m:PAINTB,at:function(S){return tr(0,S.e*26,0)}},
      {g:shieldF,m:PAINTB,at:function(S){return tr(0,0,S.e*46)}},{g:shieldR,m:PAINTB,at:function(S){return tr(0,0,-S.e*26)}},
      {g:rotor,m:CAGE,at:function(S){return m3(tr(0,0,S.e*96),rz(S.spin*2))}},{g:fan,m:RUBBER,at:function(S){return m3(tr(0,0,-S.e*42),rz(S.spin*2))}},
      {g:cover,m:PAINTB,at:function(S){return tr(0,0,-S.e*66)}}],
    labels:[{t:'Frame',at:function(){return[id(),0,-47,0]}},{t:'Rotor & shaft',at:function(S){return[tr(0,0,S.e*96),0,31,0]}},{t:'End shield',at:function(S){return[tr(0,0,S.e*46),0,-42,33]}},
      {t:'Fan',at:function(S){return[tr(0,0,-S.e*42),0,34,-63]}},{t:'Fan cover',at:function(S){return[tr(0,0,-S.e*66),0,-42,-72]}}],
    R:104,view:[-.32,-1.05],name:'electric motor'}};

/* ---------- engine: one WebGL canvas drawing one model ---------- */
var VS='attribute vec3 p;attribute vec3 n;uniform mat4 M,VP;uniform mat3 NM;varying vec3 vN,vP;void main(){vec4 w=M*vec4(p,1.);vP=w.xyz;vN=NM*n;gl_Position=VP*w;}';
/* studio lighting: key softbox, fill, rim and a reflected studio (gradient + two strip lights); linear colour, filmic tone map */
var FS='precision mediump float;varying vec3 vN,vP;uniform vec3 C,SKY,GND;uniform float MET,RO,CL,EYE,EXP;'+
  'vec3 env(vec3 R,float r){float y=R.y;vec3 g=mix(GND,SKY,smoothstep(-.45,.7,y));'+
  'float key=smoothstep(.86-r*.5,.97,dot(R,normalize(vec3(.45,.78,.45))));float band=exp(-pow((y-.18)*(9.-r*7.),2.));float side=smoothstep(.88-r*.5,.97,dot(R,normalize(vec3(-.95,.12,.2))));'+
  'return g+SKY*(key*1.9+band*.5+side*.9)*(1.-r*.55);}'+
  'void main(){vec3 N=normalize(vN);vec3 V=normalize(vec3(0.,0.,EYE)-vP);if(dot(N,V)<0.)N=-N;vec3 base=pow(C,vec3(2.2));'+
  'vec3 L1=normalize(vec3(.45,.78,.45)),L2=normalize(vec3(-.8,.15,.45)),L3=normalize(vec3(-.3,.5,-.8));'+
  'float d=max(dot(N,L1),0.)*1.25+max(dot(N,L2),0.)*.32+max(dot(N,L3),0.)*.35;float nv=max(dot(N,V),0.);vec3 R=reflect(-V,N);'+
  'float sh=2./max(.0008,pow(RO,4.))-2.;float spec=pow(max(dot(N,normalize(L1+V)),0.),sh)*(sh+8.)/25.;'+
  'vec3 F0=mix(vec3(.04),base,MET);vec3 F=F0+(1.-F0)*pow(1.-nv,5.)*(1.-RO*.7);vec3 E=env(R,RO);'+
  'vec3 col=base*(1.-MET)*(.16+d*.55)+E*F*mix(.55,1.,MET)+spec*F*1.4;'+
  'float fc=.04+.96*pow(1.-nv,5.);col+=CL*(env(R,.08)*fc*.5+pow(max(dot(N,normalize(L1+V)),0.),220.)*.6);'+
  'col*=EXP;col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);}';
var SVS='attribute vec3 p;uniform mat4 VP,M;varying vec2 uv;void main(){uv=p.xz;gl_Position=VP*M*vec4(p,1.);}';
var SFS='precision mediump float;varying vec2 uv;uniform float A;void main(){float d=length(uv);float a=pow(max(0.,1.-d),1.7)*A;gl_FragColor=vec4(0.,0.,0.,a);}';
function Engine(cv,model,o){o=o||{};
  var gl=cv.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'})||cv.getContext('experimental-webgl');if(!gl)return null;
  function prog(vs,fs){function sh(t,src){var s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);return s}var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);return gl.getProgramParameter(pr,gl.LINK_STATUS)?pr:null}
  var pr=prog(VS,FS),sp=prog(SVS,SFS);if(!pr)return null;
  var U={};gl.useProgram(pr);['M','VP','NM','C','SKY','GND','MET','RO','CL','EYE','EXP'].forEach(function(k){U[k]=gl.getUniformLocation(pr,k)});
  var aP=gl.getAttribLocation(pr,'p'),aN=gl.getAttribLocation(pr,'n');
  gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  var cache=[];function up(g){for(var i=0;i<cache.length;i++)if(cache[i].g===g)return cache[i];var b=gl.createBuffer(),nb=gl.createBuffer(),ib=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.p),gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.n),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.i),gl.STATIC_DRAW);var m={g:g,b:b,nb:nb,ib:ib,c:g.i.length};cache.push(m);return m}
  var meshes=model.parts.map(function(p){return up(p.g)});
  var sq=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sq);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,0,-1,1,0,-1,1,0,1,-1,0,-1,1,0,1,-1,0,1]),gl.STATIC_DRAW);
  var FOV=.42,w=0,hh=0,EYE=200,VP,R=o.R||model.R,zoom=1,dirty=true;
  function size(){var dpr=Math.min(W.devicePixelRatio||1,cv.clientWidth<520?1.75:2),cw=Math.max(1,Math.round(cv.clientWidth*dpr)),ch=Math.max(1,Math.round(cv.clientHeight*dpr));
    if(cw!==w||ch!==hh||dirty){dirty=false;w=cv.width=cw;hh=cv.height=ch;gl.viewport(0,0,w,hh);var asp=w/hh;EYE=R*(o.fit||1)*zoom/(Math.tan(FOV/2)*Math.min(1,asp));VP=mul(persp(FOV,asp,Math.max(.5,EYE-R*2.6),EYE+R*2.6),tr(0,0,-EYE))}}
  function draw(m,M,mt){gl.uniformMatrix4fv(U.M,false,M);gl.uniformMatrix3fv(U.NM,false,nm(M));gl.uniform3f(U.C,mt[0],mt[1],mt[2]);gl.uniform1f(U.MET,mt[3]);gl.uniform1f(U.RO,mt[4]);gl.uniform1f(U.CL,mt[5]);
    gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.vertexAttribPointer(aP,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,m.nb);gl.vertexAttribPointer(aN,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,m.c,gl.UNSIGNED_SHORT,0)}
  return{size:size,setZoom:function(z){zoom=z;dirty=true},
    render:function(S,V,env,shadow){size();gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      /* soft contact shadow on an unseen floor below the model (plain grey, fades out) */
      if(shadow&&sp){gl.disableVertexAttribArray(aN);gl.useProgram(sp);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniformMatrix4fv(gl.getUniformLocation(sp,'VP'),false,VP);
        gl.uniformMatrix4fv(gl.getUniformLocation(sp,'M'),false,m3(tr(0,-R*.74,0),rx(.38),sc(R*(1.05+S.e*.35),1,R*.62)));gl.uniform1f(gl.getUniformLocation(sp,'A'),shadow);
        var ap=gl.getAttribLocation(sp,'p');gl.bindBuffer(gl.ARRAY_BUFFER,sq);gl.enableVertexAttribArray(ap);gl.vertexAttribPointer(ap,3,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,6);gl.disable(gl.BLEND);gl.depthMask(true)}
      gl.useProgram(pr);gl.enableVertexAttribArray(aP);gl.enableVertexAttribArray(aN);
      gl.uniform3fv(U.SKY,env[0]);gl.uniform3fv(U.GND,env[1]);gl.uniform1f(U.EXP,env[2]||1);gl.uniform1f(U.EYE,EYE);gl.uniformMatrix4fv(U.VP,false,VP);
      model.parts.forEach(function(p,i){for(var k=0;k<(p.n||1);k++){var L=p.at(S,k);if(L)draw(meshes[i],mul(V,L),p.m)}})},
    project:function(M,x,y,z){var T=mul(VP,M),o4=[0,0,0,0];for(var r=0;r<4;r++)o4[r]=T[r]*x+T[4+r]*y+T[8+r]*z+T[12+r];return[(o4[0]/o4[3]*.5+.5)*cv.clientWidth,(.5-o4[1]/o4[3]*.5)*cv.clientHeight]},
    destroy:function(){var x=gl.getExtension('WEBGL_lose_context');if(x)x.loseContext()}}}
function dark(){return(D.documentElement.getAttribute('data-theme')||'')==='dark'}
function envFor(kind){if(kind==='brand')return[[1,1,1],[.1,.2,.4],1.15];return dark()?[[.7,.73,.78],[.05,.055,.065],1.15]:[[.92,.93,.95],[.16,.17,.19],.98]}
var reduceQ=W.matchMedia?W.matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
function lite(){var n=navigator;return!!((n.connection&&n.connection.saveData)||(n.deviceMemory&&n.deviceMemory<=2))}
function mkLabels(host,model){return model.labels.map(function(l){var s=D.createElement('span');s.className='r3-lbl';s.textContent=l.t;s.setAttribute('aria-hidden','true');host.appendChild(s);return{el:s,at:l.at}})}
function placeLabels(L,eng,V,S,op){L.forEach(function(l){var a=l.at(S),q=eng.project(mul(V,a[0]),a[1],a[2],a[3]);l.el.style.transform='translate('+q[0].toFixed(1)+'px,'+q[1].toFixed(1)+'px)';l.el.style.opacity=op.toFixed(3)})}
var ICON_FULL='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 002 2h3M16 21h3a2 2 0 002-2v-3"/></svg>';

/* ---------- home: scroll-driven "Inside a ball bearing" ---------- */
RX3D.mount=function(sec){var cv=sec.querySelector('canvas'),stage=sec.querySelector('.ins-stage'),steps=[].slice.call(sec.querySelectorAll('[data-step]'));
  var model=RX3D.bearing({d:25,D:52,B:15,kind:'ball',shields:true}),eng=cv&&Engine(cv,model);if(!eng){sec.classList.add('no3d');return}
  var labels=mkLabels(stage,model),reduce=reduceQ.matches,lt=lite();
  var fb=sec.querySelector('[data-full3d]');if(fb){fb.hidden=false;fb.onclick=function(){RX3D.full(RX3D.bearing({d:25,D:52,B:15,kind:'ball',shields:true}),{title:'Deep-groove ball bearing',caption:'An illustration of the type — not to scale.'})}}
  var secTop=0,secRun=1;function measure(){var r=sec.getBoundingClientRect();secTop=r.top+W.scrollY;secRun=r.height-W.innerHeight}
  function progress(){return secRun>0?Math.max(0,Math.min(1,(W.scrollY-secTop)/secRun)):.5}
  var S={e:0,spin:0,travel:0},t0=performance.now(),sway=0,last=t0,lastInput=t0,on=false,raf=0,pS=-1,lastStep=-1;
  function frame(now){raf=0;var dt=Math.min(.05,(now-last)/1000);last=now;
    var p=reduce?.55:progress(),spd=reduce||lt?0:1-ss(3500,5500,now-lastInput);S.e=reduce?1:ss(.14,.42,p)*(1-ss(.76,.94,p));S.spin+=dt*.9*spd;sway+=dt*spd;
    var V=mul(rx(-1.05+ss(.3,.7,p)*.62-(1-ss(0,.2,p))*.1),ry(-.55+p*1.1+Math.sin(sway/4.2)*.08));
    eng.render(S,V,envFor(),dark()?.5:.32);placeLabels(labels,eng,V,S,ss(.55,.9,S.e));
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

/* ---------- turntable ----------
   o: model, labels, env('brand'), explodeBtn, intro('build'|'roll'), R (shared scale), view, fit, zoom (wheel / pinch),
      shadow (0..1), full ({title, caption}: adds a full-screen button) */
RX3D.turntable=function(host,o){var cv=D.createElement('canvas');cv.className='r3-cv';host.appendChild(cv);host.classList.add('r3-host');
  var model=o.model,eng=Engine(cv,model,{R:o.R,fit:o.fit});if(!eng){cv.remove();host.classList.remove('r3-host');return null}
  var labels=o.labels?mkLabels(host,model):[],reduce=reduceQ.matches,lt=lite(),v=o.view||model.view,tilt=v[0],yaw=v[1],z=1;
  var S={e:o.intro==='build'&&!reduce?1:0,spin:0,travel:0},eT=0,t0=performance.now(),last=t0,lastInput=t0,on=false,raf=0,drag=null,dead=false,rollX=o.intro==='roll'&&!reduce?1:0,pts={};
  var shadow=o.shadow==null?(o.env==='brand'?0:(dark()?.55:.3)):o.shadow;
  function frame(now){raf=0;if(dead)return;var dt=Math.min(.05,(now-last)/1000);last=now;
    var spd=reduce||lt?0:1-ss(4500,6500,now-lastInput),intro=now-t0;
    if(o.intro==='build'&&!reduce&&intro<1900)S.e=1-ease((intro-300)/1600);else{var k=reduce?1:Math.min(1,dt*5);S.e+=(eT-S.e)*k;if(Math.abs(eT-S.e)<.001)S.e=eT}
    if(!drag)yaw+=dt*.35*spd;S.spin+=dt*1.4*spd;S.travel+=dt*26*spd;
    var V=mul(rx(tilt),ry(yaw));
    if(rollX>0){rollX=1-ease(intro/1700);var x=-rollX*model.R*2.6;V=m3(tr(x,0,0),rx(-.08),ry(.32),rz(-x/(model.R*.62)))}
    eng.render(S,V,envFor(o.env),shadow);if(labels.length)placeLabels(labels,eng,V,S,ss(.5,.9,S.e));
    var moving=spd>.001||Math.abs(eT-S.e)>.0005||drag||rollX>0||(o.intro==='build'&&intro<1900);if(on&&moving&&!reduce)raf=requestAnimationFrame(frame)}
  function want(){if(!raf&&!dead)raf=requestAnimationFrame(frame)}
  function wake(){lastInput=last=performance.now();want()}
  function setZ(nz){z=Math.max(.42,Math.min(2.4,nz));eng.setZoom(z);wake()}
  /* drag to turn; with zoom on: wheel and two-finger pinch zoom (touch-action none in full screen, pan-y elsewhere) */
  cv.addEventListener('pointerdown',function(e){pts[e.pointerId]={x:e.clientX,y:e.clientY};var ids=Object.keys(pts);
    if(ids.length===1)drag={x:e.clientX,y:e.clientY,t:tilt,w:yaw};else if(o.zoom&&ids.length===2){var a=pts[ids[0]],b=pts[ids[1]];drag={pinch:Math.hypot(a.x-b.x,a.y-b.y),z:z}}
    try{cv.setPointerCapture(e.pointerId)}catch(x){}wake()});
  cv.addEventListener('pointermove',function(e){if(!pts[e.pointerId]||!drag)return;pts[e.pointerId]={x:e.clientX,y:e.clientY};
    if(drag.pinch){var ids=Object.keys(pts);if(ids.length>=2){var a=pts[ids[0]],b=pts[ids[1]];setZ(drag.z*drag.pinch/Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)))}return}
    yaw=drag.w+(e.clientX-drag.x)*.012;tilt=Math.max(-1.5,Math.min(.9,drag.t+(e.clientY-drag.y)*.008));wake()});
  ['pointerup','pointercancel','lostpointercapture'].forEach(function(t){cv.addEventListener(t,function(e){delete pts[e.pointerId];if(drag&&!Object.keys(pts).length){drag=null;wake()}})});
  if(o.zoom)cv.addEventListener('wheel',function(e){e.preventDefault();setZ(z*Math.exp(e.deltaY*.0012))},{passive:false});
  if(o.explodeBtn)o.explodeBtn.addEventListener('click',function(){api.explode(!eT)});
  if(o.full&&RX3D.full){var fb=D.createElement('button');fb.type='button';fb.className='r3-fbtn';fb.setAttribute('aria-label','Open in full screen');fb.title='Full screen';fb.innerHTML=ICON_FULL;host.appendChild(fb);
    fb.addEventListener('click',function(){RX3D.full(model,{title:o.full.title,caption:o.full.caption,env:o.env==='brand'?null:o.env,e:eT})})}
  var io=new IntersectionObserver(function(es){on=es[0].isIntersecting&&!D.hidden;if(on)want()},{rootMargin:'60px 0px'});io.observe(host);
  function vis(){if(D.hidden){on=false;return}var r=host.getBoundingClientRect();on=r.bottom>0&&r.top<W.innerHeight;if(on)want()}D.addEventListener('visibilitychange',vis);
  var ro=W.ResizeObserver?new ResizeObserver(want):null;if(ro)ro.observe(host);D.addEventListener('rx-theme',want);
  cv.addEventListener('webglcontextlost',function(e){e.preventDefault()});
  requestAnimationFrame(function(){host.classList.add('r3-ready')});want();
  var api={canvas:cv,
    explode:function(b){eT=b?1:0;if(o.explodeBtn){o.explodeBtn.setAttribute('aria-pressed',!!eT);o.explodeBtn.textContent=eT?(o.explodeBtn.getAttribute('data-on')||'Put back together'):(o.explodeBtn.getAttribute('data-off')||'Take apart')}wake()},
    reset:function(){tilt=v[0];yaw=v[1];setZ(1)},zoomBy:function(f){setZ(z*f)},wake:wake,
    destroy:function(){dead=true;io.disconnect();if(ro)ro.disconnect();D.removeEventListener('visibilitychange',vis);D.removeEventListener('rx-theme',want);eng.destroy();cv.remove();labels.forEach(function(l){l.el.remove()})}};
  if(o.e)api.explode(true);return api};

/* ---------- full screen: big model, turn, zoom, take apart, reset, close ---------- */
RX3D.full=function(model,o){o=o||{};var prev=D.activeElement,ov=D.createElement('div');ov.className='r3-full';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','3D view: '+(o.title||model.name||'model'));
  ov.innerHTML='<div class="r3-fhd"><div class="r3-ft"><b></b><small></small></div><button type="button" class="r3-fx" aria-label="Close full screen">✕</button></div><div class="r3-fstage"></div>'+
    '<div class="r3-ftools"><button type="button" class="r3-tb" data-x data-off="Take apart" data-on="Put back together" aria-pressed="false">Take apart</button><button type="button" class="r3-tb" data-reset>Reset view</button>'+
    '<button type="button" class="r3-tb r3-ic" data-zo aria-label="Zoom out">−</button><button type="button" class="r3-tb r3-ic" data-zi aria-label="Zoom in">+</button></div><p class="r3-fhint">Drag to turn · pinch or scroll to zoom</p>';
  ov.querySelector('b').textContent=o.title||'';ov.querySelector('small').textContent=o.caption||'';D.body.appendChild(ov);D.body.classList.add('r3-open');
  var t=RX3D.turntable(ov.querySelector('.r3-fstage'),{model:model,labels:true,zoom:true,explodeBtn:ov.querySelector('[data-x]'),env:o.env,e:o.e,shadow:dark()?.55:.3});
  if(!t){ov.remove();D.body.classList.remove('r3-open');return}
  ov.querySelector('[data-reset]').onclick=function(){t.reset()};ov.querySelector('[data-zi]').onclick=function(){t.zoomBy(.82)};ov.querySelector('[data-zo]').onclick=function(){t.zoomBy(1.22)};
  var usedFS=false;function close(){D.removeEventListener('keydown',key);D.removeEventListener('fullscreenchange',fsc);if(D.fullscreenElement===ov&&D.exitFullscreen)D.exitFullscreen().catch(function(){});t.destroy();ov.remove();D.body.classList.remove('r3-open');if(prev&&prev.focus)prev.focus()}
  function key(e){if(e.key==='Escape'){e.preventDefault();close()}else if(e.key==='+'||e.key==='=')t.zoomBy(.85);else if(e.key==='-')t.zoomBy(1.18)}
  function fsc(){if(usedFS&&!D.fullscreenElement)close()}
  ov.querySelector('.r3-fx').onclick=close;D.addEventListener('keydown',key);D.addEventListener('fullscreenchange',fsc);
  /* the real full-screen mode where the browser allows it (computers, Android); otherwise the overlay already fills the window */
  if(ov.requestFullscreen&&!matchMedia('(pointer: coarse) and (max-width: 520px)').matches)ov.requestFullscreen().then(function(){usedFS=true}).catch(function(){});
  requestAnimationFrame(function(){ov.classList.add('in');ov.querySelector('.r3-fx').focus()});return{close:close}};

/* ---------- which model for a catalogue part ----------
   Type models only where they are the same kind of product. Bearings: the kind is read from the catalogue's product type
   and the designation; a true-size model when bore, outside diameter and width are known. Nothing is guessed: unknown → null. */
function bearingKind(pn,t){var b=pn.replace(/[\s-]+/g,'').replace(/^L?B(?=2[2-4]\d{3})/,'').replace(/^S(?=6\d)/,'');   // Link-Belt B22xxx, stainless S62xx
  if(/^2[2-4]\d\/\d/.test(b))return'spherical';
  if(/needle/.test(t))return'needle';
  if(/^(NU|NJ|NUP|NF|NCF|NNF|NNC|NNCL|NN|N|E)\d/.test(b))return'roller';
  if(/^(2[2-4][0-9]{3}|23[0-9]{3}|21[0-9]{3}|22[2-3][0-9]{2})/.test(b)&&b.length>=5&&/^\d{5}/.test(b))return'spherical';
  if(/^(1[0-3]\d{2}|2[2-3]\d{2})(?!\d)/.test(b))return'selfalign';
  if(/^(3[0-3]\d{3})(?!\d)/.test(b))return'tapered';
  if(/^(7[0-3]\d{2})(?!\d)/.test(b))return'angular';
  if(/^(6\d{2,4}|16\d{3})(?!\d)/.test(b))return'ball';
  return null}
function mountedKind(pn,t){var b=pn.toUpperCase().replace(/[\s-]+/g,'');
  if(/take-?up/.test(t))return'takeup';if(/cartridge/.test(t))return'cartridge';if(/pillow/.test(t))return/^(ZAF|ZEF|ZF)/.test(b)?'flange4':'pillow';
  if(/^(VF2|VFT)/.test(b))return'flange2';if(/^(SAF|PKLB|SNP|VPLE|ZETP)/.test(b))return'pillow';if(/^ZHT/.test(b))return'takeup';if(/^VFC/.test(b))return'round';if(/^(ZAF|ZEF|ZF|ZB)/.test(b))return'flange4';
  if(/flange/.test(t))return/^(FX|SFT|MSFT|SFTMH|FT|DKLFX|F2|FL)/.test(b)?'flange2':/^(FC|SFC|MFC|ZBR|RFP|MSFPD)/.test(b)?'round':'flange4';
  if(/^Q[A-Z]*?(PX|PL|PF|P2|P)\d/.test(b)||/^(PLB|PB|PL|P3|P2|PEB|PKB|PKEB|EPEB|EPB|ZP|ZPS|ZEP|ZEPS|ZA|ZAS|TB|RPB|SPB|NP|VPS|VPB|VPLS|RP)\d*/.test(b))return'pillow';
  if(/^Q[A-Z]*?(FX|FL|F2|FC|FK|F)\d/.test(b)){return/FL|F2/.test(b.slice(0,6))?'flange2':'flange4'}
  if(/^Q[A-Z]*?(C|CW|MC)\d/.test(b)||/^(ZMC|ZCS|CSEB|CB|MSC|C)\d/.test(b))return'cartridge';
  if(/^Q[A-Z]*?TU/.test(b)||/^(ZT|TH|MTH|TU|ZNT|STU|ST|STH|STMH|VTWS|WSTU)\d*/.test(b))return'takeup';
  if(/^(FX|SFT|VFT|FT)\d/.test(b))return'flange2';if(/^(FC|FCB|FCU|FCEU|SFC|RFP)\d/.test(b))return'round';
  if(/^(F|FB|FBE|FBMH|EFB|ZF|ZFS|ZEF|ZB|ZBS|SF|SFB|VF|VF4|RFB|RFBA|FATN|FFTN|MF)\d*/.test(b))return'flange4';
  return null}
RX3D.forPart=function(p,dims){var r=forPart(p,dims);return r&&lazy(r)};
function lazy(r){var made=null,mk=r.make;delete r.make;Object.defineProperty(r,'model',{get:function(){return made||(made=mk())}});return r}
function forPart(p,dims){var pn=String(p.partNumber||'').toUpperCase(),cat=p.category||'',t=(p.type||'').toLowerCase(),k;
  if(cat==='Couplings'){k=/grid/.test(t)?'grid':/disc/.test(t)?'disc':/gear/.test(t)?'gear':/elastomeric|wrapflex/.test(t)?'elastomeric':/flange/.test(t)?'flange':/fluid/.test(t)?'fluid':/chain/.test(t)?'chain':/driveshaft/.test(t)?'driveshaft':null;
    if(!k)return null;return{make:function(){return RX3D.coupling(k)},exact:false,what:k+(k==='driveshaft'?'':' coupling')}}
  if(cat==='Chains')return/industrial chain/.test(t)?{make:RX3D.chain,exact:false,what:'roller chain'}:null;
  if(cat==='Motors')return{make:RX3D.motor,exact:false,what:'electric motor'};
  if(cat!=='Bearings')return null;
  if(/cam yoke|yoke roller|track roller/.test(t)||/^(CYR|CYRD|MCYR|MCYRD|YR)/.test(pn.replace(/\s/g,'')))return{make:function(){return RX3D.camFollower(true)},exact:false,what:'yoke roller'};
  if(/cam follower/.test(t)||/^(CF|CFD|CFH|MCF|MCFR|MCFD|PCF|VCF|FCF|SCF)/.test(pn.replace(/\s/g,'')))return{make:function(){return RX3D.camFollower(false)},exact:false,what:'stud cam follower'};
  if(/rod end|airframe/.test(t))return null;
  if(/insert/.test(t)||/^(ER|UG|U|Y)\d/.test(pn.replace(/[\s-]/g,''))){return{make:function(){return RX3D.mounted('insert')},exact:false,what:'insert ball bearing'}}
  var mk=mountedKind(pn,t);if(mk)return{make:function(){return RX3D.mounted(mk)},exact:false,what:{pillow:'pillow block bearing unit',flange4:'4-bolt flange bearing unit',flange2:'2-bolt flange bearing unit',round:'round flange bearing unit',takeup:'take-up bearing unit',cartridge:'cartridge bearing unit'}[mk]};
  k=bearingKind(pn,t);if(!k)return null;
  if(dims)return{make:function(){return RX3D.bearing({d:dims.d,D:dims.D,B:dims.B,kind:k,shields:/(ZZ|2Z|2RS|RS1|RSH|LLU|DDU|\bZ\b|-Z)/.test(pn)})},exact:true,kind:k,what:KIND_NAME[k]};
  return{make:function(){return RX3D.bearing({d:25,D:52,B:k==='spherical'||k==='selfalign'?18:k==='tapered'?16:15,kind:k,shields:false})},exact:false,kind:k,what:KIND_NAME[k]}}
})(window,document);
