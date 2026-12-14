// Visual and audio layer for the BobaBird02 game prop. Call unlock() from a user gesture.
export async function bobaFX(T,scene,asset,base=new URL('.',import.meta.url)){
 const audio=new AudioContext(),load=async n=>audio.decodeAudioData(await (await fetch(new URL(n+'.wav',base))).arrayBuffer());
 const [pop,swap]=await Promise.all([load('Pop'),load('Refill')]);
 const sound=buf=>{const src=audio.createBufferSource();src.buffer=buf;src.connect(audio.destination);src.start()};
 const mixer=new T.AnimationMixer(asset.scene),action=mixer.clipAction(T.AnimationClip.findByName(asset.animations,'Refill'));
 action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;
 const geo=new T.SphereGeometry(.022,24,16),mat=new T.MeshStandardMaterial({color:0x291210,roughness:.14});
 const ring=new T.TorusGeometry(.025,.0018,6,36),shine=new T.MeshBasicMaterial({color:0xffb448});
 const pool=Array.from({length:8},()=>{const pearl=new T.Mesh(geo,mat),halo=new T.Mesh(ring,shine);scene.add(pearl,halo);pearl.visible=halo.visible=false;return {pearl,halo,t:2}});
 const root=asset.scene.getObjectByName('BobaRoot');
 let index=0,busy=false;
 mixer.addEventListener('finished',()=>busy=false);
 return {
 unlock:()=>audio.resume(),
 pop(){if(busy)return false;const p=pool[index++%pool.length];p.t=0;p.pearl.visible=p.halo.visible=true;p.halo.scale.setScalar(1);
 root.localToWorld(p.halo.position.set(3.37,.303,0));root.getWorldQuaternion(p.halo.quaternion);
 p.dir=new T.Vector3(1,0,0).applyQuaternion(p.halo.quaternion);p.halo.rotateY(Math.PI/2);p.pearl.position.copy(p.halo.position);sound(pop);return true},
 refill(){if(busy)return false;busy=true;action.reset().play();mixer.update(0);sound(swap);return true},
 update(dt){mixer.update(dt);for(const p of pool){if(p.t>=.8)continue;const t=p.t+=dt;
 p.pearl.position.copy(p.halo.position).addScaledVector(p.dir,1.18*t);p.pearl.position.y-=.28*t*t;
 p.halo.scale.setScalar(1+9*t);p.halo.visible=t<.105;p.pearl.visible=t<.8}},
 dispose(){mixer.stopAllAction();for(const p of pool)scene.remove(p.pearl,p.halo);[geo,mat,ring,shine].forEach(x=>x.dispose());audio.close()}
 };
}
