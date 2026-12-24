// Auto descapotable con parámetros. Mira hacia +z como todos los modelos del taller.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const PARAMS_AUTO = [
  { k: 'pintura', et: 'Pintura', def: '#0c8f92', color: true, g: 'Auto' }, { k: 'tapizado', et: 'Tapizado', def: '#a8431f', color: true, g: 'Auto' }, { k: 'capotaVisible', et: 'Capota plegada', def: true, si: true, g: 'Auto' }, { k: 'capota', et: 'Color de capota', def: '#ead9bd', color: true, g: 'Auto' },
  { k: 'banda', et: 'Banda blanca en ruedas', def: true, si: true, g: 'Auto' }, { k: 'luces', et: 'Luces prendidas', def: false, si: true, g: 'Auto' }, { k: 'patente', et: 'Patente', def: 'TALLER', texto: true, g: 'Auto' },
  { k: 'direccion', et: 'Dirección de ruedas', def: 0, min: -0.6, max: 0.6, paso: 0.01, g: 'Auto' }, { k: 'escala', et: 'Tamaño', def: 1, min: 0.2, max: 2, paso: 0.01, g: 'Auto' }, { k: 'animacion', et: 'Animación', def: 'ninguna', op: ['ninguna', 'andar'], g: 'Auto' }
]
const V=(x,y,z)=>new T.Vector3(x,y,z),PI=Math.PI;
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};

export function crearAuto(P){
/* ---------- materiales ---------- */
const std=(color,roughness=.7,metalness=0,o={})=>new T.MeshStandardMaterial({color,roughness,metalness,...o});
const paint=new T.MeshPhysicalMaterial({color:P.pintura,metalness:.35,roughness:.38,clearcoat:1,clearcoatRoughness:.04,side:T.DoubleSide});
const podPaint=paint.clone(), chrome=std('#eef1f4',.09,1), steel=std('#9a9fa6',.35,1), black=std('#101114',.6), gap=std('#04100f',.9);
const rubber=std('#17181a',.85), white=std('#f3ecdf',.6),banda=std(P.banda?'#f3ecdf':'#17181a',P.banda?.6:.85), leather=new T.MeshPhysicalMaterial({color:P.tapizado,roughness:.5,clearcoat:.25,clearcoatRoughness:.5});
const canvasTop=std(P.capota,.95), wood=std('#6e3414',.35), carpet=std('#3b1d17',1);
const glass=new T.MeshPhysicalMaterial({color:'#dff5f2',roughness:.02,transparent:true,opacity:.17,side:T.DoubleSide,depthWrite:false,envMapIntensity:1.6});
const lens=new T.MeshPhysicalMaterial({color:'#fff',roughness:.05,transparent:true,opacity:.35,clearcoat:1});
const bulb=std('#fff7df',.3,0,{emissive:'#ffdf9a',emissiveIntensity:P.luces?8:.15}), tailM=new T.MeshPhysicalMaterial({color:'#c4081a',roughness:.15,clearcoat:1,emissive:'#ff1020',emissiveIntensity:P.luces?1.6:.15});
const amber=new T.MeshPhysicalMaterial({color:'#ff8a1c',roughness:.2,clearcoat:1});
const put=(par,geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=m.receiveShadow=true;par.add(m);return m};
const cyl=(a,b,h,n=24,open=false)=>new T.CylinderGeometry(a,b,h,n,1,open), ball=(r,w=24,h=16)=>new T.SphereGeometry(r,w,h);
const curve=(pts,closed=false,ten=.5)=>new T.CatmullRomCurve3(pts,closed,'catmullrom',ten);
const tube=(pts,r,closed=false,seg=pts.length*4,n=8)=>new T.TubeGeometry(curve(pts,closed),seg,r,n,closed);
const lathe=(pts,n=48)=>new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),n);
const texture=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.anisotropy=8;return t};

/* ---------- AUTO: la carrocería es una superficie de secciones ---------- */
const car=new T.Group(), shell=new T.Group(); car.add(shell);
const keys=k=>{const c=k.map(p=>p[0]);return x=>{ // interpolación suave de perfiles
  let i=0;while(i<c.length-2&&x>c[i+1])i++;
  const d=c[i+1]-c[i],t=clamp((x-c[i])/d),m=j=>j<=0||j>=c.length-1?(j<=0?(k[1][1]-k[0][1])/(c[1]-c[0]):(k[j][1]-k[j-1][1])/(c[j]-c[j-1])):(k[j+1][1]-k[j-1][1])/(c[j+1]-c[j-1]);
  const t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*k[i][1]+(t3-2*t2+t)*d*m(i)+(3*t2-2*t3)*k[i+1][1]+(t3-t2)*d*m(i+1)}};
const L=1.95, FX=1.22, RX=-1.13, WR=.33, AR=.405, SILL=.235;
const topK=keys([[-1.95,.70],[-1.7,.80],[-1.2,.862],[-.4,.86],[.6,.87],[1.2,.82],[1.65,.755],[1.95,.68]]);
const widK=keys([[-1.95,.64],[-1.7,.72],[-1.15,.785],[-.3,.752],[.4,.752],[1.2,.785],[1.7,.73],[1.95,.655]]);
function section(x,t){ // t: 0 zócalo → 1 centro del capó
  const d=L-Math.abs(x), e=d<.14?Math.sqrt(Math.max(0,1-(1-d/.14)**2)):1;
  const sill=SILL+.13*ss(1.62,1.95,Math.abs(x)), yc=.54;
  const w=widK(x)*(.88+.12*e), top=yc+(topK(x)-yc)*(.62+.38*e);
  if(t<.4){const s=1-t/.4;return [w*(1-.085*s*s),yc-(yc-sill)*s]}
  const a=(t-.4)/.6*PI/2,c=Math.pow(Math.max(0,Math.cos(a)),.52),u=c;
  const ridge=.05*Math.exp(-(((u-.8)/.13)**2))*e*Math.max(ss(.35,1,x),.8*ss(.75,1.2,-x));
  return [w*c,yc+(top-yc)*Math.pow(Math.sin(a),.66)+ridge*Math.sin(a)]}
const bis=(f,lo=0,hi=1)=>{for(let i=0;i<26;i++){const m=(lo+hi)/2;f(m)?lo=m:hi=m}return (lo+hi)/2};
const sideZ=(x,y)=>section(x,bis(t=>section(x,t)[1]<y,0,.75))[0];
const topY=(x,z)=>section(x,bis(t=>section(x,t)[0]>Math.abs(z),.4,1))[1];
const HOLE={x0:-.98,x1:.46,z:.585,r:.16};
function bodyGeo(){
  const xs=[];for(let i=0;i<=90;i++)xs.push(-L+2*L*i/90);
  for(const c of [FX,RX])for(let i=0;i<=44;i++)xs.push(c+AR*Math.cos(PI*i/44));
  for(let i=1;i<14;i++){const d=.14*(1-Math.cos(PI/2*i/14));xs.push(L-d,-L+d)}
  xs.sort((a,b)=>a-b);const X=xs.filter((x,i)=>!i||x-xs[i-1]>.005);
  const M=54,row=2*M+1,pos=[],uv=[],idx=[];
  for(const x of X){
    let yb=0;for(const c of [FX,RX]){const d=Math.abs(x-c);if(d<AR)yb=Math.max(yb,WR+Math.sqrt(AR*AR-d*d))}
    const t0=yb?bis(t=>section(x,t)[1]<yb,0,.75):0, half=[];
    for(let j=0;j<=M;j++)half.push(section(x,mix(t0,1,j/M)));
    for(let j=0;j<row;j++){const [z,y]=j<=M?half[j]:half[2*M-j],s=j<=M?1:-1;pos.push(x,y,z*s);uv.push((x+2)/4,(z*s+1)/2)}
  }
  for(let i=0;i<X.length-1;i++)for(let j=0;j<row-1;j++){const a=i*row+j,b=a+row;idx.push(a,b,a+1,b,b+1,a+1)}
  for(const [i,f] of [[0,0],[X.length-1,1]]){const c=pos.length/3,x=X[i];pos.push(x,.52,0);uv.push((x+2)/4,.5);
    const o=c+1;for(let j=0;j<row;j++){const k=(i*row+j);pos.push(pos[k*3],pos[k*3+1],pos[k*3+2]);uv.push(uv[k*2],uv[k*2+1])}
    for(let j=0;j<row-1;j++)f?idx.push(c,o+j+1,o+j):idx.push(c,o+j,o+j+1)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
paint.alphaMap=texture(2048,1024,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#000';g.beginPath();
  g.roundRect((HOLE.x0+2)/4*w,(1-HOLE.z)/2*h,(HOLE.x1-HOLE.x0)/4*w,HOLE.z*h,HOLE.r/4*w);g.fill()});
paint.alphaTest=.5;
put(shell,bodyGeo(),paint);
// líneas apoyadas sobre la chapa
const onSide=(x,y,s=1,o=0)=>V(x,y,s*(sideZ(x,y)+o)), onTop=(x,z,o=0)=>V(x,topY(x,z)+o,z);
const poly=(pts,n=12)=>{const o=[];for(let i=0;i<pts.length-1;i++)for(let k=0;k<n;k++)o.push([mix(pts[i][0],pts[i+1][0],k/n),mix(pts[i][1],pts[i+1][1],k/n)]);o.push(pts.at(-1));return o};
const rrect=(x0,x1,z,r,n=8)=>{const o=[];for(const [cx,cz,a] of [[x1-r,z-r,0],[x0+r,z-r,1],[x0+r,r-z,2],[x1-r,r-z,3]])for(let i=0;i<=n;i++){const t=(a+i/n)*PI/2;o.push([cx+r*Math.cos(t),cz+r*Math.sin(t)])}
  const out=[];o.forEach((p,i)=>{const q=o[(i+1)%o.length],m=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/.06));for(let k=0;k<m;k++)out.push([mix(p[0],q[0],k/m),mix(p[1],q[1],k/m)])});return out};
const ring=(h,o)=>rrect(h.x0,h.x1,h.z,h.r).map(([x,z])=>onTop(x,z,o));
put(shell,tube(ring({x0:.66,x1:1.76,z:.5,r:.12},0),.0045,true,220,6),gap);
put(shell,tube(ring({x0:-1.8,x1:-1.16,z:.5,r:.12},0),.0045,true,180,6),gap);
put(shell,tube(ring(HOLE,.004),.019,true,260,10),leather);
put(shell,tube(ring({...HOLE,x0:HOLE.x0-.022,x1:HOLE.x1+.022,z:HOLE.z+.022},.002),.007,true,260,8),chrome);
put(shell,tube(Array.from({length:20},(_,i)=>onTop(mix(.7,1.86,i/19),0,.002)),.009),chrome);
for(const s of [1,-1]){
  put(shell,tube(poly([[.4,.8],[.4,.36],[.36,.31],[-.5,.31],[-.56,.36],[-.6,.55],[-.58,.8]]).map(p=>onSide(...p,s)),.0045,false,260,6),gap);
  put(shell,tube(Array.from({length:50},(_,i)=>{const x=mix(-1.86,1.8,i/49);return onSide(x,.6+.035*Math.sin((x+1.9)*.8),s,.001)}),.009,false,200),chrome);
  put(shell,tube(Array.from({length:20},(_,i)=>onSide(mix(-.7,.79,i/19),.245,s,.004)),.017),chrome);
  for(const c of [FX,RX])put(shell,tube(Array.from({length:33},(_,i)=>{const a=mix(-.23,PI+.23,i/32),x=c+AR*Math.cos(a),y=WR+AR*Math.sin(a);return onSide(x,y,s,0)}),.013,false,120),podPaint);
  // manija, cerradura, espejo, faro, giro, óptica trasera
  const hz=sideZ(-.4,.69);
  put(shell,new T.CapsuleGeometry(.011,.13,6,12),chrome,-.42,.69,s*(hz+.028),0,0,PI/2);
  for(const x of [-.475,-.365])put(shell,cyl(.012,.016,.03,14),chrome,x,.69,s*(hz+.012),PI/2);
  put(shell,cyl(.011,.011,.012,14),steel,-.33,.655,s*(sideZ(-.33,.655)+.002),PI/2);
  const mir=new T.Group();mir.position.set(.36,topY(.36,.68)+.01,s*.68);shell.add(mir);
  put(mir,tube([V(0,-.02,0),V(.01,.05,s*.02),V(0,.09,s*.06)],.009),chrome);
  const mh=put(mir,ball(.062),chrome,.008,.105,s*.085);mh.scale.set(.6,.8,1);
  const mg=put(mir,new T.CircleGeometry(.05,28),std('#cfe3ea',.02,1),-.027,.105,s*.085,0,-PI/2);mg.scale.set(1,.78,1);
  const hl=new T.Group();hl.position.set(1.875,.672,s*.53);shell.add(hl);
  put(hl,lathe([[.02,-.42],[.06,-.34],[.092,-.2],[.108,-.05],[.112,.06],[.104,.085]]),podPaint,0,0,0,0,0,-PI/2);
  put(hl,new T.TorusGeometry(.1,.015,14,48),chrome,.085,0,0,0,PI/2);
  put(hl,lathe([[.012,-.05],[.05,-.03],[.092,.03]]),new T.MeshStandardMaterial({color:'#fff',roughness:.12,metalness:1,side:T.DoubleSide}),.055,0,0,0,0,-PI/2);
  put(hl,ball(.026),bulb,.05,0,0);
  const ln=put(hl,new T.SphereGeometry(.13,36,14,0,PI*2,0,.82),lens,-.004,0,0,0,0,-PI/2);ln.castShadow=false;
  for(let i=-3;i<=3;i++)put(hl,new T.BoxGeometry(.003,2*Math.sqrt(.09**2-(i*.024)**2),.003),lens,.086+.03*(1-(i/3.6)**2),0,i*.024).castShadow=false;
  put(shell,cyl(.034,.036,.05,28),chrome,1.945,.475,s*.5,0,0,-PI/2);put(shell,ball(.03),amber,1.968,.475,s*.5).scale.x=.6;
  for(const [y,m,r] of [[.625,tailM,.052],[.51,amber,.036]]){const x=-1.925;
    put(shell,cyl(r*1.18,r*1.3,.09,32),chrome,x,y,s*.5,0,0,PI/2);const b=put(shell,ball(r),m,x-.043,y,s*.5);b.scale.x=.55;
    put(shell,new T.TorusGeometry(r*.55,.003,8,28),chrome,x-.043-r*.47,y,s*.5,0,PI/2)}
  put(shell,cyl(.03,.03,.36,24,true),new T.MeshStandardMaterial({color:'#e8ebee',roughness:.15,metalness:1,side:T.DoubleSide}),-1.86,.255,s*.36,0,0,PI/2);
  put(shell,cyl(.024,.024,.3,18),black,-1.86,.255,s*.36,0,0,PI/2);
  // limpiaparabrisas
  const wx=.66,wz=s*.2-.1;put(shell,cyl(.013,.018,.03,14),chrome,wx,topY(wx,wz)+.012,wz);
  put(shell,tube([V(wx,topY(wx,wz)+.03,wz),V(.63,.93,wz+.12),V(.575,.985,wz+.24)],.005),chrome);
}
// parrilla
const grid=new T.Group();grid.position.set(1.952,.5,0);shell.add(grid);
const gShape=(w,h)=>new T.Shape().absellipse(0,0,w,h,0,PI*2);
put(grid,new T.ShapeGeometry(gShape(.37,.088),48),black,.002,0,0,0,PI/2);
put(grid,tube(Array.from({length:64},(_,i)=>V(.01,.09*Math.sin(i/32*PI),.375*Math.cos(i/32*PI))),.015,true,128,10),chrome);
for(let i=-13;i<=13;i++){const z=i*.0265,h=.088*Math.sqrt(1-(z/.37)**2);put(grid,new RoundedBoxGeometry(.016,h*2,.007,2,.003),chrome,.01,0,z)}
put(grid,cyl(.04,.04,.018,36),chrome,.022,0,0,0,0,PI/2);put(grid,cyl(.031,.031,.02,36),podPaint,.024,0,0,0,0,PI/2);
// paragolpes y patentes
for(const f of [1,-1]){
  const p=[];for(let i=0;i<=30;i++){const u=i/15-1,z=u*.76;p.push(V(f*(2.04-.10*u*u-.16*Math.pow(Math.abs(u),8)),.365,z))}
  const b=put(shell,tube(p,.034,false,120,16),chrome);b.scale.y=1.25;b.position.y=-.09;
  for(const s of [1,-1]){put(shell,ball(.034),chrome,p[0].x,.365,s*.76);put(shell,new T.CapsuleGeometry(.024,.1,8,16),chrome,f*2.06,.385,s*.3);put(shell,cyl(.014,.014,.22,12),steel,f*1.95,.365,s*.42,0,0,PI/2)}
  const pl=texture(512,160,(g,w,h)=>{g.fillStyle='#fdfaf2';g.fillRect(0,0,w,h);g.strokeStyle=g.fillStyle='#22252b';g.lineWidth=8;g.beginPath();g.roundRect(10,10,w-20,h-20,18);g.stroke();g.font='bold 104px Figtree,Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(String(P.patente).slice(0,9),w/2,h/2+6)});pl.colorSpace=T.SRGBColorSpace;
  const y=f>0?.29:.47,x=f>0?2.05:-1.968;
  put(shell,new RoundedBoxGeometry(.012,.115,.35,2,.005),black,x,y,0);
  put(shell,new T.PlaneGeometry(.33,.1),new T.MeshStandardMaterial({map:pl,roughness:.5}),x+f*.0075,y,0,0,f*PI/2);
}
put(shell,new RoundedBoxGeometry(.03,.022,.3,2,.008),chrome,-1.955,.56,0);
put(shell,cyl(.022,.022,.02,24),chrome,-1.8,topY(-1.8,0)-.004,0,0,0,.4);
{const x=-1.52,y=.7,p=onSide(x,y),e=.01,u=onSide(x+e,y).sub(p),v=onSide(x,y+e).sub(p),n=u.cross(v).normalize(),f=put(shell,cyl(.05,.053,.014,36),chrome);f.position.copy(p).addScaledVector(n,.004);f.quaternion.setFromUnitVectors(V(0,1,0),n)}
// piso y pasarruedas
put(shell,new T.BoxGeometry(3.5,.05,1.0),black,0,.265,0);
for(const c of [FX,RX])for(const s of [1,-1]){
  put(shell,new T.CylinderGeometry(AR,AR,.34,40,1,true,PI/2-.2,PI+.4),new T.MeshStandardMaterial({color:'#0b0b0d',roughness:1,side:T.BackSide}),c,WR,s*.585,PI/2);
  put(shell,new T.CircleGeometry(AR,40,-.2,PI+.4),std('#0b0b0d',1,0,{side:T.DoubleSide}),c,WR,s*.42)}
// interior
const cab=new T.Group();shell.add(cab);
{const x0=-1,x1=.5,cx=(x0+x1)/2,w=1.2;
put(cab,new T.BoxGeometry(1.5,.03,w),carpet,cx,.29,0);
for(const s of [1,-1]){put(cab,new T.BoxGeometry(1.5,.5,.03),leather,cx,.535,s*.6);
  put(cab,new RoundedBoxGeometry(.46,.05,.07,4,.022),leather,-.18,.665,s*.58);
  for(let i=0;i<9;i++)put(cab,new T.CapsuleGeometry(.024,.2,4,10),leather,-.42+i*.06,.5,s*.592);
  put(cab,cyl(.02,.02,.03,16),chrome,.1,.62,s*.585,PI/2);put(cab,new T.CapsuleGeometry(.006,.07,4,8),chrome,.07,.64,s*.565,0,0,.9)}
put(cab,new T.BoxGeometry(.04,.5,w),leather,-.99,.535,0);put(cab,new T.BoxGeometry(.05,.5,w),black,.5,.53,0);
const dash=put(cab,new RoundedBoxGeometry(.2,.17,1.19,5,.06),podPaint,.4,.765,0);
put(cab,new RoundedBoxGeometry(.02,.09,1.1,3,.008),wood,.3,.765,0);
for(const [z,r] of [[-.42,.036],[-.31,.045],[-.2,.036],[0,.026],[.07,.026]]){
  const t=texture(128,128,g=>{g.fillStyle='#0d0f12';g.fillRect(0,0,128,128);g.translate(64,64);g.strokeStyle='#f6ecd6';for(let i=0;i<=10;i++){const a=2.3+i*.47;g.lineWidth=4;g.beginPath();g.moveTo(Math.cos(a)*56,Math.sin(a)*56);g.lineTo(Math.cos(a)*(i%2?48:42),Math.sin(a)*(i%2?48:42));g.stroke()}g.strokeStyle='#ff4a2b';g.lineWidth=6;g.beginPath();g.moveTo(0,0);g.lineTo(-30,22);g.stroke()});t.colorSpace=T.SRGBColorSpace;
  put(cab,new T.CircleGeometry(r,32),new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:'#fff',emissiveIntensity:.25,roughness:.3}),.287,.765,z,0,-PI/2);put(cab,new T.TorusGeometry(r,.005,10,36),chrome,.286,.765,z,0,PI/2)}
put(cab,new T.BoxGeometry(.01,.055,.2),chrome,.288,.77,.33);put(cab,new T.BoxGeometry(.012,.04,.18),black,.286,.77,.33);
const st=new T.Group();st.position.set(.14,.77,-.31);st.rotation.z=.42;cab.add(st);
put(st,new T.TorusGeometry(.165,.013,14,60),wood,0,0,0,0,PI/2);put(st,cyl(.035,.045,.04,28),chrome,.02,0,0,0,0,PI/2);
for(let i=0;i<3;i++){const a=PI/2+i*PI*2/3;for(const o of [-.012,.012])put(st,cyl(.0045,.0045,.15,8),chrome,.012,Math.sin(a)*.09,Math.cos(a)*.09+o,PI/2-a,0,0)}
put(st,cyl(.02,.02,.3,14),black,.17,0,0,0,0,PI/2);st.name='volante';st.rotation.order='ZYX';
for(const s of [1,-1]){const seat=new T.Group();seat.position.set(-.36,.31,s*.3);cab.add(seat);
  put(seat,new RoundedBoxGeometry(.5,.13,.47,5,.05),leather,.04,.075,0);
  for(let i=-3;i<=3;i++)put(seat,new T.CapsuleGeometry(.029,.36,5,12),leather,.05,.135,i*.053,0,0,PI/2);
  const bk=new T.Group();bk.position.set(-.2,.1,0);bk.rotation.z=.2;seat.add(bk);
  put(bk,new RoundedBoxGeometry(.12,.56,.47,6,.055),leather,-.03,.27,0);
  for(let i=-3;i<=3;i++)put(bk,new T.CapsuleGeometry(.027,.36,5,12),leather,.026,.26,i*.053);
  put(bk,tube(Array.from({length:12},(_,i)=>{const a=i/11*PI;return V(.035,.35+.18*Math.sin(a),.21*Math.cos(a))}),.009),white)}
put(cab,new RoundedBoxGeometry(.85,.1,.1,4,.04),carpet,-.05,.33,0);
put(cab,cyl(.007,.007,.2,10),chrome,.1,.46,0,0,0,.15);put(cab,ball(.024),white,.085,.565,0);
put(cab,cyl(.045,.03,.05,20),black,.11,.385,0);put(cab,new T.CapsuleGeometry(.01,.13,4,10),chrome,-.18,.41,.0,0,0,-1.1);
for(let i=0;i<3;i++)put(cab,new RoundedBoxGeometry(.03,.07,.05,2,.008),steel,.44,.4,-.42+i*.1,0,0,-.4);
// capota plegada
if(P.capotaVisible)
for(let i=0;i<5;i++){const x=-.79-i*.055,y=.83+.035*Math.sin(i/4*PI)+(i%2)*.018;put(cab,tube([V(x+.05,y-.05,-.57),V(x,y+.02,-.45),V(x-.015,y+.035,0),V(x,y+.02,.45),V(x+.05,y-.05,.57)],.042,false,50,12),canvasTop)}
if(P.capotaVisible)for(const z of [-.38,0,.38])put(cab,new T.BoxGeometry(.33,.008,.035),leather,-.9,.935,z);
}
// parabrisas curvo
const ws=(u,v)=>{const x=mix(.53,.2,v)+.13*(1-u*u),z=u*mix(.655,.56,v),y=mix(topY(mix(.53,.2,0)+.13*(1-u*u),z)+.012,1.235-.02*u*u,v);return V(x,y,z)};
{const g=new T.PlaneGeometry(1,1,30,10),p=g.attributes.position;for(let i=0;i<p.count;i++){const q=ws(p.getX(i)*2,p.getY(i)+.5);p.setXYZ(i,q.x,q.y,q.z)}g.computeVertexNormals();const m=put(shell,g,glass);m.castShadow=false;m.receiveShadow=false;m.renderOrder=3;
const b=[];for(let i=0;i<24;i++)b.push(ws(mix(-.97,.97,i/23),0));for(let i=1;i<8;i++)b.push(ws(1-.0*i,i/8));for(let i=0;i<24;i++)b.push(ws(mix(.96,-.96,i/23),1));for(let i=1;i<8;i++)b.push(ws(-1,1-i/8));
put(shell,tube(b,.0135,true,280,10),chrome);
put(shell,new RoundedBoxGeometry(.02,.06,.2,3,.009),black,.28,1.16,0,0,0,.3);put(shell,cyl(.005,.005,.09,8),chrome,.31,1.19,0,0,0,1)}
// ruedas de rayos
const wheels=[];
const spokeG=(()=>{const a=[];for(let i=0;i<48;i++){const t=i/48*PI*2,o=(i%2?1:-1)*.42,z0=i%4<2?.055:-.02,p=V(.034*Math.cos(t+o),.034*Math.sin(t+o),z0),q=V(.213*Math.cos(t),.213*Math.sin(t),i%4<2?.0:.045),d=q.clone().sub(p),g=cyl(.0026,.0026,d.length(),5);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize()));g.translate(...p.add(q).multiplyScalar(.5).toArray());a.push(g)}return mergeGeometries(a)})();
const tyreG=lathe([[.222,-.07],[.24,-.084],[.285,-.09],[.315,-.08],[.327,-.062],[.33,-.045],[.33,-.040],[.321,-.038],[.321,-.032],[.33,-.03],[.331,-.006],[.321,-.004],[.321,.004],[.331,.006],[.33,.03],[.321,.032],[.321,.038],[.33,.04],[.33,.045],[.327,.062],[.315,.08],[.285,.09],[.24,.084],[.222,.07]],72);
const blockG=(()=>{const a=[];for(let i=0;i<60;i++)for(const s of [1,-1]){const t=(i+(s>0?.5:0))/60*PI*2,g=new T.BoxGeometry(.012,.006,.03);g.rotateZ(0);g.translate(0,.3325,s*.052);g.rotateZ(t);a.push(g)}return mergeGeometries(a)})();
for(const x of [FX,RX])for(const s of [1,-1]){
  const st=new T.Group(),w=new T.Group();st.position.set(x,WR,s*.655);car.add(st);st.add(w);if(s<0)w.rotation.y=PI;const spin=new T.Group();w.add(spin);
  put(spin,tyreG,rubber,0,0,0,PI/2);put(spin,blockG,rubber);
  put(spin,lathe([[.247,.0862],[.262,.0895],[.284,.0912],[.288,.0895]],72),banda,0,0,0,PI/2);
  put(spin,lathe([[.232,.082],[.226,.086],[.217,.07],[.212,.03],[.21,-.03],[.217,-.07],[.232,-.082]],64),new T.MeshStandardMaterial({color:'#eef1f4',roughness:.12,metalness:1,side:T.DoubleSide}),0,0,0,PI/2);
  put(spin,spokeG,chrome);put(spin,lathe([[0,-.04],[.036,-.04],[.04,.05],[.032,.066],[.024,.075],[.02,.088],[0,.094]],36),chrome,0,0,0,PI/2);
  for(let i=0;i<3;i++){const a=i*PI*2/3;put(spin,new T.CapsuleGeometry(.008,.03,4,10),chrome,.03*Math.cos(a),.03*Math.sin(a),.08,0,0,a-PI/2)}
  put(w,cyl(.15,.15,.012,48),steel,0,0,-.045,PI/2);put(w,new RoundedBoxGeometry(.07,.13,.05,3,.015),std('#b4201c',.5),-.12,.05,-.045);
  st.name='rueda '+(x>0?'delantera ':'trasera ')+(s<0?'I':'D');wheels.push({spin,st,s,front:x>0})}

const raiz=new T.Group();raiz.add(car);car.rotation.y=-PI/2;raiz.scale.setScalar(P.escala);
for(const w of wheels)if(w.front)w.st.rotation.y=P.direccion;
const volante=cab.children.find(o=>o.name==='volante');volante.rotation.x=-P.direccion*2;
let giro=0;
return {raiz,ruedas:wheels,volante,
  /** Para el juego: velocidad en m/s y dirección en radianes */
  manejar(dt,vel,dir=0){giro+=vel*dt/WR;for(const w of wheels){w.spin.rotation.z=-w.s*giro;if(w.front)w.st.rotation.y=dir}volante.rotation.x=-dir*2},
  animar(dt){if(P.animacion==='andar')this.manejar(dt,4,P.direccion)}}
}
