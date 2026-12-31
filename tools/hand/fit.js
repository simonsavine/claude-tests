// fits both hands to the pistol: no part inside the gun or the other hand, pads and palm touching. node fit.js seconds
const { chromium } = require('playwright');const fs=require('fs');(async()=>{const D=__dirname+'/../../blackout/js/';const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',String(e.stack).slice(0,500)));p.on('console',m=>console.log(m.text().slice(0,900)));
await p.setContent('<body></body>');for(const f of ['../vendor/three.min','words','flat','textures','clothes','scene','people','hand-shape','hands','rifle-shape', 'shotgun-shape','gun'])await p.addScriptTag({content:fs.readFileSync(D+f+'.js','utf8')});
const r=await p.evaluate(({secs,only})=>{
const H=handShape||(new Hand(skinMaterial(),sleeveMaterial()),handShape),G=H.geo.attributes,N=H.names,V3=THREE.Vector3;
const hand=new Hand(new THREE.MeshBasicMaterial(),new THREE.MeshBasicMaterial());
// sampled points
const ids=[];for(let i=0;i<G.position.count;i+=5)ids.push(i);const n=ids.length;
const P=ids.map(i=>[G.position.getX(i),G.position.getY(i),G.position.getZ(i)]),W=ids.map(i=>[0,1,2,3].map(k=>[G.skinIndex.getComponent(i,k),G.skinWeight.getComponent(i,k)]).filter(w=>w[1]>.01)),fin=ids.map(i=>[0,1,2,3].map(k=>G.fin.getComponent(i,k))),own=W.map(w=>N[w.sort((a,b)=>b[1]-a[1])[0][0]]),NO=ids.map(i=>[G.normal.getX(i),G.normal.getY(i),G.normal.getZ(i)]);
const BM=H.names.map(()=>new THREE.Matrix4());
const skin=(out,mir,outN)=>{hand.b.palm.updateMatrixWorld(true);N.forEach((k,i)=>BM[i].multiplyMatrices(hand.b[k].matrixWorld,H.bind[i]));for(let i=0;i<n;i++){let x=0,y=0,z=0,a=0,b=0,c=0;const q=P[i],m=NO[i];for(const[k,w]of W[i]){const e=BM[k].elements;x+=w*(e[0]*q[0]+e[4]*q[1]+e[8]*q[2]+e[12]);y+=w*(e[1]*q[0]+e[5]*q[1]+e[9]*q[2]+e[13]);z+=w*(e[2]*q[0]+e[6]*q[1]+e[10]*q[2]+e[14]);if(outN){a+=w*(e[0]*m[0]+e[4]*m[1]+e[8]*m[2]);b+=w*(e[1]*m[0]+e[5]*m[1]+e[9]*m[2]);c+=w*(e[2]*m[0]+e[6]*m[1]+e[10]*m[2])}}out[i*3]=mir?-x:x;out[i*3+1]=y;out[i*3+2]=z;if(outN){outN[i*3]=mir?-a:a;outN[i*3+1]=b;outN[i*3+2]=c}}};
// gun: extruded outlines
const poly=(pts,hw,r)=>(x,y,z)=>{let d=1e9,ins=false;const f=-z;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const[a,b]=pts[i],[c,e]=pts[j],ex=c-a,ey=e-b,wx=f-a,wy=y-b,t=Math.max(0,Math.min(1,(wx*ex+wy*ey)/(ex*ex+ey*ey)));d=Math.min(d,Math.hypot(wx-ex*t,wy-ey*t));if((b>y)!==(e>y)&&f<(c-a)*(y-b)/(e-b)+a)ins=!ins}
 const u=(ins?-d:d)+r,v=Math.abs(x)-hw+r;return Math.min(Math.max(u,v),0)+Math.hypot(Math.max(u,0),Math.max(v,0))-r};
const body=poly([[-.02,-.012],[.158,-.012],[.158,-.03],[.075,-.031],[.04,-.034],[.014,-.036],[.004,-.07],[-.002,-.1],[-.006,-.128],[-.012,-.141],[-.052,-.141],[-.058,-.13],[-.05,-.095],[-.04,-.06],[-.036,-.036],[-.046,-.022]],.0132,.004),slide=poly([[-.024,-.011],[.171,-.011],[.171,.015],[-.024,.015]],.0135,.002),guard=(x,y,z)=>{const u=Math.hypot(y+.035,z+.045)-.0205,q=y>-.03?.03:0;return Math.hypot(x,u)-.0028+q},trig=(x,y,z)=>Math.hypot(Math.max(0,Math.abs(x)-.003),Math.max(0,Math.abs(y+.041)-.0095),Math.max(0,Math.abs(z+.04)-.0017));
const gun=(x,y,z)=>Math.min(body(x,y,z),slide(x,y,z),guard(x,y,z),trig(x,y,z));
const S=.0025,O=[-.09,-.17,-.12],M=[72,84,92];let grid=new Float32Array(M[0]*M[1]*M[2]);const build=f=>{for(let k=0,q=0;k<M[2];k++)for(let j=0;j<M[1];j++)for(let i=0;i<M[0];i++)grid[q++]=f(O[0]+i*S,O[1]+j*S,O[2]+k*S)};
const sd=(x,y,z)=>{x=(x-O[0])/S;y=(y-O[1])/S;z=(z-O[2])/S;const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);if(i<0||j<0||k<0||i>=M[0]-1||j>=M[1]-1||k>=M[2]-1)return .05;const a=x-i,b=y-j,c=z-k,q=i+M[0]*(j+M[1]*k),X=1,Y=M[0],Z=M[0]*M[1],g=grid,l=(o)=>(g[o]*(1-a)+g[o+X]*a);return((l(q)*(1-b)+l(q+Y)*b)*(1-c)+(l(q+Z)*(1-b)+l(q+Z+Y)*b)*c)};
// thumb joints bend round their own hinge
const TH=HAND_THUMB.map(v=>new V3(...v)),nail=new V3(...HAND_NAIL),hinge=j=>{const d=TH[j+1].clone().sub(TH[j]).normalize(),m=nail.clone().addScaledVector(d,-nail.dot(d)).normalize();return m.cross(d).normalize()},dirT=j=>TH[j+1].clone().sub(TH[j]).normalize();
const J=HAND_SHAPE.joints,s0=(()=>{const f=(d,b)=>{const z=d.clone().normalize().negate(),y=b.clone().addScaledVector(z,-b.dot(z)).normalize();return new THREE.Matrix4().makeBasis(y.clone().cross(z),y,z)};const jd=(j)=>new V3(...J[16+j+1][0]).sub(new V3(...J[16+j][0]));const A=f(jd(0),new V3(...J[16][1])),B=f(dirT(0),nail);return new THREE.Quaternion().setFromRotationMatrix(A.multiply(B.invert()))})();
const eu=q=>{const e=new THREE.Euler().setFromQuaternion(q,'XYZ');return[e.x,e.y,e.z]};
const thumb=(a,b,c,d,e)=>{ // a,b,c: small turns away from the rest pose at the base, d and e: bends
 const q=s0.clone().premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(a,b,c)));return[...eu(q),...eu(new THREE.Quaternion().setFromAxisAngle(hinge(1),d)),...eu(new THREE.Quaternion().setFromAxisAngle(hinge(2),e))]};
const pos=new Float32Array(n*3),nrm=new Float32Array(n*3);
const lim=(v,a,b)=>v<a?(a-v)**2:v>b?(v-b)**2:0;
const pad=(k)=>own.map((o,i)=>o===k&&fin[i][1]<-.004&&fin[i][2]>2.35&&fin[i][2]<3?i:-1).filter(i=>i>=0),mid=k=>own.map((o,i)=>o===k&&fin[i][1]<-.003?i:-1).filter(i=>i>=0);
const near=(L)=>{let m=1;for(const i of L)m=Math.min(m,Math.abs(sd(pos[i*3],pos[i*3+1],pos[i*3+2])));return m},cen=L=>{let x=0,y=0,z=0;for(const i of L){x+=pos[i*3];y+=pos[i*3+1];z+=pos[i*3+2]}return[x/L.length,y/L.length,z/L.length]};
const PAD={},MID={};for(const k of N)if(/^[ft]/.test(k)){MID[k]=mid(k);PAD[k]=pad(k)}
const palmI=own.map((o,i)=>o==='palm'&&NO[i][1]<-.5&&P[i][2]<-.02&&P[i][2]>-.088?i:-1).filter(i=>i>=0),web=own.map((o,i)=>o!=='arm'&&Math.hypot(P[i][0]-.034,P[i][1]+.012,P[i][2]+.062)<.012?i:-1).filter(i=>i>=0);
const K=1e6;
const pen=(tol,skip)=>{let s=0;for(let i=0;i<n;i++){if(own[i]==='arm')continue;const d=sd(pos[i*3],pos[i*3+1],pos[i*3+2]);if(d<-tol)s+=(d+tol)**2}return s*K*.25};
const PR=(v,right)=>({p:v.slice(0,3),r:v.slice(3,6),f:v.slice(6,9),g:v.slice(9,12),t:thumb(...v.slice(12,17)),a:v.slice(17,20),...(right?{i:v.slice(20,24)}:{s:v[20]})});
const dist2=(a,b,w=[1,1,1])=>w[0]*(a[0]-b[0])**2+w[1]*(a[1]-b[1])**2+w[2]*(a[2]-b[2])**2;
const wrist=(o)=>{const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.r,'YXZ')),z=new V3(0,0,1).applyQuaternion(q),a=new V3(...o.a).normalize();return Math.acos(Math.min(1,z.dot(a)))};
const costR=(v,say)=>{const o=PR(v,true);hand.pose(o);skin(pos,true);let c=pen(.0012),parts={pen:c};const add=(k,x)=>{c+=x;parts[k]=+(x.toFixed(2))};
 let q=0;for(const k of ['f11','f12','f21','f22','f31','f32'])q+=near(MID[k])**2;add('grip',q*K*.6);add('palm',K*.5*near(palmI)**2);const w=cen(web);add('web',K*.25*dist2(w,[0.002,-.028,.047]));
 const tp=cen(PAD.t2);add('thumb',K*.1*dist2(tp,[-.0145,-.024,-.012],[2,1,.5])+K*.4*near(PAD.t2)**2);const ip=cen(PAD.f02);add('trig',K*.3*dist2(ip,[-.002,-.041,-.049],[.4,1,1]));const mp=cen(MID.f11);add('high',K*.05*(mp[1]+.062)**2);
 add('lim',40*(lim(v[6],-.1,1.3)+lim(v[7],.3,1.75)+lim(v[8],.2,1.1)+lim(v[12],-.5,.5)+lim(v[13],-.5,.5)+lim(v[14],-.4,.4)+lim(v[15],-.12,.5)+lim(v[16],-.15,.45)+lim(v[20],-.2,1.2)+lim(v[21],.05,1.5)+lim(v[22],.05,1)+lim(v[23],-.15,.15)+lim(v[9],-.15,.15)+lim(v[10],-.15,.15)+lim(v[11],-.1,.1)));add('rest',2*(v[12]**2+v[13]**2+2*v[14]**2)+1*((v[15]-.12)**2+(v[16]-.1)**2));
 add('wrist',15*lim(wrist(o),0,.55)+4*dist2(v.slice(17,20),[-.3,-.42,.85]));return say?parts:c};
const costL=(v,say)=>{const o=PR(v,false);hand.pose(o);skin(pos,false);let c=pen(.0015),parts={pen:c};const add=(k,x)=>{c+=x;parts[k]=+(x.toFixed(2))};
 let q=0;for(const k of ['f01','f02','f11','f12','f21','f22','f31','f32'])q+=near(MID[k])**2;add('wrap',q*K*.5);let s=0;for(const i of palmI)s+=Math.max(0,sd(pos[i*3],pos[i*3+1],pos[i*3+2])-.004);add('palm',s/palmI.length*2500);
 const a=cen(MID.f01);add('under',K*.12*((a[1]+.069)**2+(a[2]+.03)**2+.5*(a[0]+.004)**2));const tp=cen(PAD.t2);add('thumb',K*.1*dist2(tp,[-.0145,-.028,-.058],[2,1,.6])+K*.4*near(PAD.t2)**2);
 add('lim',40*(lim(v[6],-.1,1.2)+lim(v[7],.3,1.7)+lim(v[8],.1,1.1)+lim(v[12],-.5,.5)+lim(v[13],-.5,.5)+lim(v[14],-.4,.4)+lim(v[15],-.12,.4)+lim(v[16],-.15,.35)+lim(v[20],-1,1)+lim(v[9],-.15,.15)+lim(v[10],-.15,.15)+lim(v[11],-.1,.1)));add('rest',2*(v[12]**2+v[13]**2+2*v[14]**2)+1*((v[15]-.1)**2+(v[16]-.08)**2));
 add('wrist',15*lim(wrist(o),0,.6)+4*dist2(v.slice(17,20),[-.5,-.34,.8]));return say?parts:c};
const search=(cost,v0,sig,secs)=>{ // CMA-like: evolution with adapting steps and a learned covariance
 const d=v0.length,lam=24,mu=12,w=[...Array(mu)].map((_,i)=>Math.log(mu+.5)-Math.log(i+1)),ws=w.reduce((a,b)=>a+b);w.forEach((x,i)=>w[i]/=ws);const mueff=1/w.reduce((a,b)=>a+b*b,0),cs=(mueff+2)/(d+mueff+5),ds=1+cs,cc=(4+mueff/d)/(d+4+2*mueff/d),c1=2/((d+1.3)**2+mueff),cmu=Math.min(1-c1,2*(mueff-2+1/mueff)/((d+2)**2+mueff)),chi=Math.sqrt(d)*(1-1/(4*d));let m=v0.map(()=>0),s=1,C=m.map((_,i)=>m.map((_,j)=>+(i===j))),pc=m.map(()=>0),ps=m.map(()=>0),best=[cost(v0),v0],t0=performance.now(),ev=0;const rn=()=>Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.28318*Math.random()),real=x=>v0.map((v,i)=>v+x[i]*sig[i]);
 while(performance.now()-t0<secs*1000&&s>1e-4){const L=C.map(()=>Array(d).fill(0));for(let i=0;i<d;i++)for(let j=0;j<=i;j++){let a=C[i][j];for(let k=0;k<j;k++)a-=L[i][k]*L[j][k];L[i][j]=i===j?Math.sqrt(Math.max(1e-12,a)):a/L[j][j]}
  const pop=[...Array(lam)].map(()=>{const z=m.map(rn),y=L.map(r=>r.reduce((a,b,i)=>a+b*z[i],0)),x=m.map((a,i)=>a+s*y[i]),u=real(x);ev++;return{z,y,x,c:cost(u),u}}).sort((a,b)=>a.c-b.c);if(pop[0].c<best[0])best=[pop[0].c,pop[0].u];
  const y=m.map((_,i)=>w.reduce((a,b,k)=>a+b*pop[k].y[i],0)),z=m.map((_,i)=>w.reduce((a,b,k)=>a+b*pop[k].z[i],0));m=m.map((a,i)=>a+s*y[i]);ps=ps.map((a,i)=>(1-cs)*a+Math.sqrt(cs*(2-cs)*mueff)*z[i]);pc=pc.map((a,i)=>(1-cc)*a+Math.sqrt(cc*(2-cc)*mueff)*y[i]);for(let i=0;i<d;i++)for(let j=0;j<d;j++){let q=0;for(let k=0;k<mu;k++)q+=w[k]*pop[k].y[i]*pop[k].y[j];C[i][j]=(1-c1-cmu)*C[i][j]+c1*pc[i]*pc[j]+cmu*q}s*=Math.exp(cs/ds*(Math.hypot(...ps)/chi-1));s=Math.min(s,2)}
 return{v:best[1],c:best[0],ev}};
const rd=o=>JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='number'?+v.toFixed(3):v));
const sigR=[.012,.012,.012,.2,.2,.2,.3,.3,.3,.05,.05,.05,.25,.25,.25,.15,.15,.1,.1,.1,.3,.3,.3,.05],sigL=[...sigR.slice(0,20),.4];
build(gun);let R=null;for(let k=0;k<3;k++){const q=search(costR,[-.006,-.056,.122,-.12,.23,1.5,.24,1.4,.9,0,0,0,0,0,0,.1,.1,-.3,-.42,.85,.2,.5,.4,0],sigR,secs/6);if(!R||q.c<R.c)R=q}
const right=PR(R.v,true);console.log('RIGHT',R.c.toFixed(1),R.ev,JSON.stringify(costR(R.v,1)),'thumb',rd(R.v.slice(12,17)).join());
hand.pose(right);skin(pos,true,nrm);const RP=pos.slice(),RN=nrm.slice();
build((x,y,z)=>{let b=1e9,q=0;for(let i=0;i<n;i++){const dx=x-RP[i*3],dy=y-RP[i*3+1],dz=z-RP[i*3+2],d=dx*dx+dy*dy+dz*dz;if(d<b){b=d;q=dx*RN[i*3]+dy*RN[i*3+1]+dz*RN[i*3+2]}}return Math.min(gun(x,y,z),b<9e-4?(Math.abs(q)<Math.sqrt(b)*.5&&b>1e-5?Math.sqrt(b)*Math.sign(q||1):q):Math.sqrt(b))});
let L=null;for(let k=0;k<3;k++){const q=search(costL,[-.044,-.05,.09,-.5,-.1,1.5,.3,1.2,.7,0,0,0,0,0,0,.1,.08,-.5,-.34,.8,0],sigL,secs/6);if(!L||q.c<L.c)L=q}
const lft=PR(L.v,false);console.log('LEFT',L.c.toFixed(1),L.ev,JSON.stringify(costL(L.v,1)),'thumb',rd(L.v.slice(12,17)).join());return rd({right,left:lft})},{secs:+process.argv[2]||60});
console.log(JSON.stringify(r));fs.writeFileSync('fit.json',JSON.stringify(r));await b.close()})()
