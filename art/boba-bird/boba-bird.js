// Three.js r160, classic script. Original decorative prop, forward -Z.
(function(global){
 global.makeBobaBird=function(T){
 const root=new T.Group(), body=new T.Group(), mats=new Map();
 root.name='BobaBird'; root.add(body);body.rotation.y=Math.PI/2;body.scale.setScalar(.1);
 const ink=0x24223f,mint=0x36d3bf,cream=0xffedc5,pink=0xff546d,gold=0xffad32,tea=0xda874c;
 function mesh(geo,c,x,y,z){
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.85,flatShading:true}));
 const m=new T.Mesh(geo,mats.get(c));body.add(m);m.position.set(x,y,z);return m}
 function slab(p,d,c,z=0){
 const s=new T.Shape(p.map(([x,y])=>new T.Vector2(x,y)));
 return mesh(new T.ExtrudeGeometry(s,{depth:d,bevelSize:.025,bevelThickness:.02,bevelSegments:1}),c,0,0,z-d/2)}
 function cyl(x,y,z,r,h,c,axis='y',b=r){
 const m=mesh(new T.CylinderGeometry(r,b,h,16),c,x,y,z);
 if(axis==='z')m.rotation.x=Math.PI/2;if(axis==='x')m.rotation.z=-Math.PI/2;return m}
 function bead(x,y,z,r,c){return mesh(new T.IcosahedronGeometry(r,1),c,x,y,z)}
 slab([[-2,-.24],[-.52,-.45],[-1.24,-2.44],[-2.4,-2.29]],.87,ink);
 slab([[-2.43,-2.1],[-1.14,-2.25],[-1.22,-2.54],[-2.55,-2.36]],1.02,pink);
 slab([[-2.77,.47],[-2.34,.96],[1.43,.96],[2,.42],[1.8,-.7],[-1.95,-.7],[-2.77,-.18]],1.31,ink);
 slab([[-2.56,.42],[-2.2,.79],[1.44,.79],[1.8,.27],[1.65,-.5],[-1.91,-.5],[-2.56,-.1]],1.43,mint);
 for(const [x,r,l,c] of [[2.27,.74,1.41,cream],[1.89,.79,.23,pink],[2.78,.81,.23,ink],[3.21,.94,.69,gold],[3.58,1,.24,pink],[3.714,.77,.05,ink],[3.751,.52,.04,mint],[3.782,.35,.03,ink]])cyl(x,.09,0,r,l,c,'x');
 for(let i=0;i<12;i++){let a=i*Math.PI/6;bead(3.25,.09+.94*Math.cos(a),.94*Math.sin(a),.082,cream)}
 cyl(-2.92,.1,0,.52,.8,pink,'x');cyl(-3.36,.1,0,.63,.2,ink,'x');
 for(const s of [-1,1]){
 for(let i=0;i<3;i++){
 let y=-1.02-i*.36,x=-1.75-i*.1;
 slab([[x-.25,y],[x+.32,y-.07],[x+.26,y-.21],[x-.3,y-.13]],.04,mint,.456*s);
 slab([[-2.37+i*.33,.17],[-2.11+i*.33,.47],[-1.94+i*.33,.47],[-2.2+i*.33,.17]],.04,ink,s*.74)}
 slab([[-1.49,.04],[-.25,.31],[.37,-.17],[-.76,-.58],[-1.12,-.52],[-.83,-.29],[-1.32,-.31]],.1,cream,s*.76);
 const disc=(x,y,z,r,c)=>cyl(x,y,s*z,r,.09,c,'z');
 disc(.66,.14,.8,1.03,ink);disc(.66,.14,.88,.91,cream);
 slab([[1.15,.21],[1.94,.02],[1.15,-.16]],.1,gold,s*.97);
 disc(.92,.28,.97,.18,ink);disc(.96,.34,1.03,.047,cream);
 slab([[.61,.48],[1.21,.39],[1.2,.28],[.61,.36]],.06,ink,s*1.06);
 disc(.49,-.05,.97,.14,pink);
 slab([[.26,1.04],[.06,1.37],[.47,1.19],[.55,1.48],[.84,1.04]],.09,pink,s*.84);
 }
 cyl(-1.18,1.59,0,.68,1.32,tea,'y',.49);
 cyl(-1.18,2.18,0,.69,.2,cream);cyl(-1.18,2.33,0,.79,.16,ink);cyl(-1.18,2.46,0,.75,.12,mint);
 cyl(-1.33,2.86,0,.13,.86,pink).rotation.z=.32;
 for(let j=0;j<2;j++)for(let i=0;i<10;i++){let a=(i+j*.5)*Math.PI/5;bead(-1.18+(.496+.045*j)*Math.cos(a),1.16+j*.28,(.496+.045*j)*Math.sin(a),.14,ink)}
 root.userData.art='珍珠鴿 / Boba Bird';
 return root;
 };
})(globalThis);
