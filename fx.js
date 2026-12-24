// park_provoke 粒子特效：直接讀取 .particles 與 DDS。混色與發射形狀為近似還原。
window.createProvokeFX=({T,root,bones,base})=>{
 const get=f=>fetch(base+f).then(r=>{if(!r.ok)throw new Error(f+' '+r.status);return r.arrayBuffer()});
 // .particles：0x0B 字串、0x01 整數、0x0C 浮點區塊、0x1F 字典、0x15 清單、0x63 結束
 function parse(buf){const u=new Uint8Array(buf),d=new DataView(buf),dec=new TextDecoder;let p=0;
  const val=()=>{const t=u[p++];
   if(t===1){p+=4;return d.getInt32(p-4,true)}
   if(t===11||t===12){const n=d.getUint16(p,true),s=p+2;p=s+n;return t===11?dec.decode(u.subarray(s,p)):Array.from({length:n/4},(_,i)=>d.getFloat32(s+i*4,true))}
   if(t===31){const o={};while(u[p]!==99){const k=val();o[k]=val()}p++;return o}
   if(t===21){const a=[];while(u[p]!==99)a.push(val());p++;return a}
   throw new Error('particles 型別 '+t)};
  return val()}
 function dds(buf){const d=new DataView(buf),h=d.getUint32(12,true),w=d.getUint32(16,true),kind=String.fromCharCode(d.getUint8(87)),out=new Uint8Array(w*h*4);let p=128;
  const rgb=c=>[(c>>11)*255/31,(c>>5&63)*255/63,(c&31)*255/31];
  for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4){const al=[];
   if(kind==='3'){for(let i=0;i<16;i++)al[i]=(d.getUint8(p+(i>>1))>>(i&1)*4&15)*17;p+=8}
   else if(kind==='5'){const a=d.getUint8(p),b=d.getUint8(p+1),t=[a,b];for(let i=1;i<(a>b?7:5);i++)t.push(a>b?((7-i)*a+i*b)/7:((5-i)*a+i*b)/5);if(a<=b)t.push(0,255);
    let bits=0n;for(let i=0;i<6;i++)bits|=BigInt(d.getUint8(p+2+i))<<BigInt(8*i);for(let i=0;i<16;i++)al[i]=t[Number(bits>>BigInt(3*i)&7n)];p+=8}
   const a=d.getUint16(p,true),b=d.getUint16(p+2,true),code=d.getUint32(p+4,true),c0=rgb(a),c1=rgb(b),four=kind!=='1'||a>b;p+=8;
   const c=[c0,c1,c0.map((v,i)=>four?(2*v+c1[i])/3:(v+c1[i])/2),four?c0.map((v,i)=>(v+2*c1[i])/3):[0,0,0]];
   for(let i=0;i<16;i++){const k=code>>>2*i&3,X=x+i%4,Y=y+(i>>2);if(X<w&&Y<h)out.set([...c[k],al.length?al[i]:(!four&&k===3?0:255)],(Y*w+X)*4)}}
  const t=new T.DataTexture(out,w,h,T.RGBAFormat);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t}
 // 時間與掛載節點取自 xn_park_provoke.ca3
 const events=[['002',2.0,0],['001',3.0,2],['002_1',3.87,0]],tex={};let emitters=[],live=[],clock=-1;
 Promise.all(events.map(async([n,at,bone])=>{const list=parse(await get('xn_park_provoke_'+n+'.particles')).Emitters;
  for(const e of list){const f=e.Shape.FileName;e.map=await(tex[f]=tex[f]||get(f).then(dds));emitters.push({e,at,bone})}})).catch(console.error);
 // 曲線為 [時間, 值] 交替排列
 function curve(c,x){if(x<=c[0][0])return c[1];for(let i=2;i<c.length;i+=2)if(x<=c[i][0]){const k=(x-c[i-2][0])/(c[i][0]-c[i-2][0]||1);return c[i-1].map((v,j)=>v+(c[i+1][j]-v)*k)}return c[c.length-1]}
 const V=a=>new T.Vector3().fromArray(a),rnd=s=>(Math.random()-.5)*s;
 function spawn(em){const e=em.e,m=e.Motion||e.MotionInfo,P=e.Position,plane=e.Shape.Type===5;
  root.updateMatrixWorld(true);
  const M=new T.Matrix4().copy(root.matrixWorld).invert().multiply(bones[em.bone].matrixWorld),q=new T.Quaternion,pos=new T.Vector3,sc=new T.Vector3;M.decompose(pos,q,sc);
  const local=V(P.Pos);if(P.PositionType===2)local.lerp(V(P.Pos2),Math.random());local.applyMatrix4(M);
  const mat={map:e.map,transparent:true,depthWrite:false,blending:e.BlendType===1?T.NormalBlending:T.AdditiveBlending};
  const o=plane?new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({...mat,side:T.DoubleSide})):new T.Sprite(new T.SpriteMaterial(mat));
  o.position.copy(local);if(plane)o.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2));
  const v=new T.Vector3;
  if(m.MotionType===0){const sp=m.Velocity[0]+Math.random()*m.VelocityRange[0];
   const dir=V(e.Dir).add(new T.Vector3(rnd(1),rnd(1),rnd(1)).multiplyScalar(m.Range[0])).normalize();v.copy(dir.applyQuaternion(q)).multiplyScalar(sp)}
  if(!plane)o.material.rotation=(e.InitialRotation[0]+Math.random()*e.InitialRotationRange[0])*Math.PI/180;
  root.add(o);live.push({o,e,v,g:m.Gravity?V(m.Gravity):new T.Vector3,age:0,life:e.LifeTime[1][0]+rnd(e.LifeTimeRange[0])})}
 const drop=p=>{root.remove(p.o);p.o.material.dispose();if(p.o.isMesh)p.o.geometry.dispose()};
 return{
  start(){this.stop();clock=0},
  stop(){clock=-1;live.forEach(drop);live=[];emitters.forEach(x=>{x.burst=false;x.acc=0})},
  update(dt){if(clock<0)return;clock+=dt;
   for(const em of emitters){const t=clock-em.at,r=em.e.SpawnRate;if(t<0)continue;
    if(!em.burst){em.burst=true;for(let i=0;i<em.e.InitialSpawn[0];i++)spawn(em)}
    if(t<r[r.length-2][0]){em.acc=(em.acc||0)+curve(r,t)[0]*dt;while(em.acc>=1){em.acc--;spawn(em)}}}
   live=live.filter(p=>{p.age+=dt;const k=p.age/p.life;if(k>=1){drop(p);return false}
    p.v.addScaledVector(p.g,dt);p.o.position.addScaledVector(p.v,dt);
    const e=p.e,s=curve(e.ScaleVariation,k)[0];p.o.scale.set(e.Scale[0]*s,e.Scale[1]*s,1);
    p.o.material.color.fromArray(curve(e.Color,k));p.o.material.opacity=curve(e.Opacity,k)[0];return true});
   if(clock>6)this.stop()}}};
