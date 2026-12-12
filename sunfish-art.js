/* Sunfish Point's fairground and light station share their footprints with the chart. */
(() => {
  "use strict";
  const cream="#f7e5ba",coral="#cd4d40",sea="#308b89",blue="#254959",gold="#edac45",wood="#aa7754";
  const lights=["#ffd589","#fc9390","#ffdfab","#ff986f"];
  const fair={x:-119.25,z:1134,w:3.6,d:7.6,h:3.9};
  const sheds=[{x:-124,z:1121,w:3.4,d:6,h:3.1},{x:-124,z:1147,w:3.4,d:6,h:3.1}];
  const wheel={x:-134,z:1130,w:4.8,d:14,h:1.45};
  const tower={x:46,z:1240},desk={x:38,z:1234.1,w:3.2,d:1.2,h:1.5};
  const cottage={x:56,z:1238,w:7.2,d:5.4,h:4.4};
  const posts=[{x:-112,z:1127.5},{x:-112,z:1140.5},{x:30,z:1234.1},{x:40.3,z:1234.1}];
  const ground=p=>BayNorthCounty.height(p.x,p.z);
  let junctions;
  function approaches(){
    if(junctions)return junctions;
    const summit=BayCut.routes.find(route=>route.id==="summit").points;
    const coast=BayCut.routes.find(route=>route.id==="sunfish").points;
    junctions=[-1,1].map(side=>{
      const fork=side<0?coast[0]:coast.at(-1),next=side<0?coast[1]:coast.at(-2);
      const from=summit[summit.indexOf(fork)-side];
      const heading=Math.atan2(fork.x-from.x,fork.z-from.z);
      const yaw=heading+side*.36,cos=Math.cos(yaw),sin=Math.sin(yaw);
      const x=fork.x-11*Math.sin(heading)+side*9.5*Math.cos(heading);
      const z=fork.z-11*Math.cos(heading)-side*9.5*Math.sin(heading);
      const feet=[-2.17,2.17].map(u=>({x:x+u*cos,z:z-u*sin,w:.16,d:.16,h:4.4}));
      return {x,z,side,yaw,feet,fork,course:Math.atan2(next.x-fork.x,next.z-fork.z)};
    });
    return junctions;
  }
  function destination(g,p){
    const {x,z,yaw,side}=p,y=ground(p)+3.24;
    for(const leg of p.feet){
      const low=ground(leg)-.12;
      g.box(leg.x,(y+low)/2,leg.z,.16,y-low,.16,"#847765",yaw);
    }
    const point=(u,v)=>[x+u*Math.cos(yaw)-.112*Math.sin(yaw),y+v,z-u*Math.sin(yaw)-.112*Math.cos(yaw)];
    g.box(x,y,z,7.04,2.42,.13,cream,yaw);
    g.box(x,y,z,6.87,2.24,.18,"#255949",yaw);
    const words=(u,v)=>point(u-side*.76,v);
    BayCutArt.signText(g,"SUNFISH",.143,cream,(u,v)=>words(u,v+.51));
    BayCutArt.signText(g,"POINT",.143,cream,(u,v)=>words(u,v-.48));
    const arrow=(u,v)=>point(u*side,v);
    g.quad(arrow(2,-.15),arrow(2.67,-.15),arrow(2.67,.15),arrow(2,.15),gold);
    g.tri(arrow(2.62,-.53),arrow(3.23,0),arrow(2.62,.53),gold);
  }
  // The two timing stripes follow the collision surface through both curved forks.
  function flags(g,p){
    const {fork,course}=p,s=Math.sin(course),c=Math.cos(course);
    function mark(i,j){
      const u=(i-8)*.5,v=(j-1)*.5,x=fork.x+u*c+v*s,z=fork.z-u*s+v*c;
      return [x,BayNorthCounty.floor(x,z)+.038,z];
    }
    for(let i=0;i<16;i++)for(let j=0;j<2;j++)
      g.quad(mark(i,j),mark(i+1,j),mark(i+1,j+1),mark(i,j+1),(i+j)%2?cream:"#303a42");
  }
  function obstacles(){
    const blocks=[fair,...sheds,wheel,cottage,desk,...posts.map(p=>({...p,w:.16,d:.16,h:4.9}))];
    for(const p of approaches())blocks.push(...p.feet);
    // Surface strips follow the circular foundation, including the narrower corners.
    for(let i=-3;i<=3;i++){
      const r=3.12,z=i*r/3.5;
      blocks.push({x:tower.x,z:tower.z+z,w:2*Math.sqrt(r*r-z*z),d:r/3.5,h:22});
    }
    return blocks.map(p=>({x:p.x,z:p.z,w:p.w,d:p.d,top:ground(p)+p.h,streetProp:true}));
  }
  function pennants(g,a,b){
    const x=a.x,z=a.z,length=b.z-z||b.x-x;
    for(const p of [a,b]){
      const h=ground(p);
      g.box(p.x,h+2.4,p.z,.16,4.8,.16,blue);
      g.box(p.x,h+4.84,p.z,.23,.14,.23,gold);
      g.box(p.x,h+.75,p.z,.17,.54,.17,cream);
    }
    const count=Math.round(length/.76);
    function point(i){
      const t=i/count;
      return [x+t*(b.x-x),ground(a)+4.72-2.65*t*(1-t),z+t*(b.z-z)];
    }
    for(let i=0;i<count;i++){
      const p=point(i),q=point(i+1),mid=point(i+.5);
      mid[0]+=.12;mid[1]-=.55;mid[2]+=.08;
      g.tri(p,q,mid,[coral,cream,sea,gold][i%4]);
      g.quad(p,q,[q[0],q[1]+.037,q[2]],[p[0],p[1]+.037,p[2]],blue);
    }
  }
  function booth(g){
    g.box(0,.48,0,fair.w,.96,fair.d,sea);
    g.box(0,1.01,0,3.82,.15,7.84,wood);
    g.box(-1.72,2.11,0,.16,2.14,7.6,blue);
    for(const s of [-1,1]){
      g.box(0,2.07,s*3.71,3.6,2.2,.18,coral);
      g.box(1.74,2.07,s*3.61,.2,2.2,.2,cream);
    }
    g.box(-.38,1.19,0,1.02,.22,5.85,"#edb060");
    for(let j=0;j<12;j++){
      const z=-3.96+j*.66,paint=j%2?cream:coral;
      g.quad([-1.87,3.6,z],[2.02,3.04,z],[2.02,3.04,z+.66],[-1.87,3.6,z+.66],paint);
      g.tri([2.02,3.04,z],[2.02,3.04,z+.66],[2.02,2.78,z+.33],paint);
      g.box(1.81,.44,z+.33,.04,.11,.47,j%2?cream:gold);
    }
    g.box(1.86,3.54,0,.2,.95,7.5,gold);
    g.box(1.97,3.54,0,.05,.8,7.33,blue);
  }
  function prizeShelf(g){
    // Three pyramids of six tins, each with a gold paper seal.
    for(const column of [-1.95,0,1.95])for(let row=0;row<3;row++)for(let i=0;i<3-row;i++){
      const z=column+(i-1+row*.5)*.34,y=1.5+row*.4;
      g.cyl(-.29,y,z,.15,.15,.4,6,[coral,cream,sea][(row+i)%3]);
      g.quad([-.13,y+.13,z],[-.13,y,z+.1],[-.13,y-.13,z],[-.13,y,z-.1],gold);
    }
    BayCutArt.signText(g,"BOTTLE ALLEY",.11,cream,(u,v)=>[2.01,3.54+v,u]);
    for(let i=-5;i<=5;i++)g.box(2.04,2.99,i*.65,.1,.12,.12,lights[(i+5)%4]);
    for(let i=0;i<3;i++)g.cyl(1.43,1.2,1.86+i*.29,.105,.112,.23,8,i===1?coral:cream);
  }
  // The footways stop at the edge of the shoulder, clear of the road mesh.
  const walks=[
    {x:-119.5,z:1134,w:9,d:27},
    {x:-111.65,z:1134,w:6.7,d:5},
    {x:38,z:1229.3,w:4.6,d:10.2}
  ];
  function boardwalk(g,path){
    const along=path.w>path.d,length=along?path.w:path.d,width=along?path.d:path.w;
    const half=width/2,count=Math.ceil(length/.49),plank=length/count;
    function pt(u,v){
      const x=path.x+(along?u:v),z=path.z+(along?v:u);
      return [x,BayNorthCounty.height(x,z)+.033,z];
    }
    function board(a,b,left,right,color){
      g.quad(pt(a,left),pt(a,right),pt(b,right),pt(b,left),color);
    }
    for(let i=0;i<count;i++){
      const a=i*plank-length/2;
      board(a,a+plank,-half+.18,half-.18,["#bd956d","#b18c67","#b59270","#af8b69"][i%4]);
    }
    for(const side of [-1,1])board(-length/2,length/2,side*(half-.18),side*half,cream);
  }
  function midway(g){
    boardwalk(g,walks[0]);boardwalk(g,walks[1]);
    pennants(g,posts[0],posts[1]);
    for(const [i,p] of sheds.entries()){
      const y=ground(p),paint=i?sea:coral;
      g.box(p.x,y+1.39,p.z,p.w,2.82,p.d,paint);
      g.box(p.x+1.71,y+1.56,p.z,.07,1.93,5.25,"#769591");
      for(let j=0;j<6;j++)g.box(p.x+1.76,y+.8+j*.3,p.z,.04,.055,5.2,"#9eb2a4");
      g.box(p.x+1.84,y+.58,p.z,.42,.12,5.33,gold);
      for(let j=0;j<8;j++){
        const z=p.z-3.2+j*.8;
        g.quad([p.x-1.93,y+2.92,z],[p.x+2.43,y+2.58,z],[p.x+2.43,y+2.58,z+.8],[p.x-1.93,y+2.92,z+.8],j%2?paint:cream);
      }
      g.box(p.x,y+2.99,p.z,3.5,.16,6.15,wood);
    }
    const {x,z,w,d}=wheel,y=ground(wheel);
    g.box(x,y+.59,z,w,1.43,d,sea);
    g.box(x,y+1.37,z,w+.1,.16,d+.14,cream);
    for(const side of [-1,1]){
      const axle=[x+side*1.72,y+10.5,z];
      for(const end of [-1,1])g.pole([x+side*2.13,y+1.4,z+end*4.65],axle,.26,blue,5);
      g.pole([x+side*1.85,y+10.5,z],[x,y+10.5,z],.46,gold,8);
    }
  }
  const radius=7.3,seats=10,step=2*Math.PI/seats;
  function rim(g){
    const at=(x,angle,r)=>[x,r*Math.cos(angle),r*Math.sin(angle)];
    for(let i=0;i<seats;i++){
      const angle=i*step;
      for(const side of [-1,1]){
        const p=at(side,angle,radius),q=at(side,angle+step,radius);
        g.pole(p,q,.16,i%2?coral:cream,4);
        g.pole([side*.4,0,0],p,.075,sea,4);
        g.pole(p,at(side,angle+step,radius-1.5),.053,gold,4);
        g.box(...p,.29,.28,.28,lights[i%4]);
      }
      g.pole(at(-1,angle,radius),at(1,angle,radius),.075,blue,4);
    }
  }
  function gondola(g,paint){
    g.box(0,-1.05,0,1.72,.74,1.28,paint);
    g.box(0,-.71,0,1.76,.11,1.37,cream);
    for(const side of [-1,1])g.box(side*.8,-.35,0,.08,.79,.095,blue);
    g.box(0,.02,0,1.78,.14,1.35,paint);
  }
  function beacon(g){
    const {x,z}=tower,y=ground(tower);
    g.cyl(x,y+.32,z,3.12,3.12,.72,16,"#857b70");
    for(let i=0;i<5;i++){
      const r=2.89-i*.225;
      g.cyl(x,y+2.4+i*3.5,z,r-.225,r,3.5,16,i%2?coral:cream);
      g.box(x,y+2.48+i*3.5,z-r+.103,.61,1.1,.145,blue);
    }
    g.box(x,y+1.44,z-2.84,1.7,2.97,.24,blue);
    g.box(x,y+1.37,z-2.99,1.33,2.76,.12,sea);
    g.box(x,y+2.10,z-3.061,.8,.57,.04,"#ffdfab");
    g.cyl(x,y+18.37,z,2.74,1.76,.5,16,blue);
    g.cyl(x,y+18.79,z,2.85,2.85,.34,16,coral);
    g.cyl(x,y+19.41,z,1.75,1.75,1,12,cream);
    g.cyl(x,y+20.85,z,1.46,1.46,1.9,12,"#4c746f");
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=a+Math.PI/6;
      const at=(r,h,t)=>[x+r*Math.cos(t),y+h,z+r*Math.sin(t)];
      g.pole(at(2.65,18.93,a),at(2.65,20.06,a),.05,blue,4);
      g.pole(at(2.65,20.06,a),at(2.65,20.06,b),.062,blue,4);
      g.pole(at(1.54,19.82,a),at(1.54,21.8,a),.078,blue,4);
    }
    g.cyl(x,y+21.83,z,2.18,2.18,.25,12,blue);
    g.cyl(x,y+22.64,z,.31,2.16,1.38,12,coral);
    g.cyl(x,y+23.85,z,.036,.17,1.35,6,gold);
  }
  function lantern(g){
    for(const side of [-1,1]){
      g.box(0,0,side*1.65,1.62,1.68,.17,"#ffd589");
      g.box(0,0,side*1.76,.78,1.13,.12,"#fff5cf");
    }
  }
  function station(g){
    boardwalk(g,walks[2]);
    pennants(g,posts[2],posts[3]);
    const {x,z,w,d}=cottage,y=ground(cottage);
    g.box(x,y+1.48,z,w,3,d,cream);
    g.box(x,y+.22,z,w+.04,.46,d+.04,blue);
    for(const side of [-1,1]){
      const eave=z+side*3.06;
      g.quad([x-3.94,y+4.43,z],[x+3.94,y+4.43,z],[x+3.94,y+2.93,eave],[x-3.94,y+2.93,eave],coral);
      const end=x+side*3.6;
      g.tri([end,y+2.95,z-2.71],[end,y+4.39,z],[end,y+2.95,z+2.71],cream);
      const wx=x+side*2.14;
      g.box(wx,y+1.66,z-2.73,1.56,1.39,.1,sea);
      for(const dx of [-.31,.31])g.box(wx+dx,y+1.68,z-2.8,.53,1.03,.08,"#5c8790");
    }
    g.box(x,y+1.11,z-2.74,1.20,2.22,.12,blue);
    const h=ground(desk);
    g.box(desk.x,h+.51,desk.z,desk.w,1.02,desk.d,sea);
    g.box(desk.x,h+1.08,desk.z,3.32,.12,1.29,wood);
    g.box(desk.x+.44,h+1.34,desk.z,.88,.4,.65,blue);
    g.box(desk.x+.38,h+1.39,desk.z-.34,.47,.16,.035,"#ffdfab");
    g.cyl(desk.x+.59,h+1.61,desk.z,.14,.16,.16,8,coral);
    g.box(desk.x-.64,h+1.152,desk.z-.09,.79,.022,.54,cream,-.23);
    g.box(desk.x,h+.62,desk.z-.63,2.95,.51,.08,blue);
    BayCutArt.signText(g,"POINT LIGHT",.054,cream,(u,v)=>[desk.x+u,h+.62+v,desk.z-.69]);
    const ring=(a,r)=>[posts[3].x+Math.cos(a)*r,h+1.53+Math.sin(a)*r,desk.z-.12];
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,b=a+Math.PI/8;
      g.quad(ring(a,.30),ring(a,.48),ring(b,.48),ring(b,.30),i%4===0?cream:coral);
    }
  }
  function world(list,model,see,clock,t=0){
    for(const p of approaches())if(see(p.fork,96)){
      const key=p.side<0?"sunfish/start":"sunfish/finish";
      model(key,g=>{destination(g,p);flags(g,p);});list.push([key,0,0,0]);
    }
    if(see(fair,155)){
      model("sunfish/midway",midway);list.push(["sunfish/midway",0,0,0]);
      model("sunfish/booth",booth);list.push(["sunfish/booth",fair.x,ground(fair),fair.z]);
      if(see(fair,52)){
        model("sunfish/prizes",prizeShelf);list.push(["sunfish/prizes",fair.x,ground(fair),fair.z]);
      }
      const y=ground(wheel)+10.5,angle=t*.19;
      model("sunfish/rim",rim);list.push(["sunfish/rim",wheel.x,y,wheel.z,0,angle]);
      // The hub spins around the X axis. Free-swinging seats stay upright.
      for(let i=0;i<seats;i++){
        const key=i%2?"sunfish/red-car":"sunfish/yellow-car",a=angle+step*i;
        if(i<2)model(key,g=>gondola(g,i?coral:gold));
        list.push([key,wheel.x,y+radius*Math.cos(a),wheel.z+radius*Math.sin(a)]);
      }
    }
    if(see(tower,230)){
      model("sunfish/tower",beacon);list.push(["sunfish/tower",0,0,0]);
      model("sunfish/beacon",lantern);list.push(["sunfish/beacon",tower.x,ground(tower)+20.85,tower.z,t*.85,0,0,.86]);
    }
    if(see(desk,120)){model("sunfish/station",station);list.push(["sunfish/station",0,0,0]);}
  }
  function chart(c,frame){
    const near=p=>!frame||Math.abs(frame.x-p.x)<frame.rx+30&&Math.abs(frame.z-p.z)<frame.rz+30;
    function rect(p,color){
      c.fillStyle=color;c.fillRect(p.x-p.w/2,p.z-p.d/2,p.w,p.d);
    }
    if(near(fair)){
      rect(walks[0],"#b4926e");rect(walks[1],"#b4926e");
      rect(wheel,sea);
      c.fillStyle=cream;c.fillRect(wheel.x-1.1,wheel.z-radius,2.2,2*radius);
      for(let i=0;i<seats;i++){
        const angle=i*step;if(Math.cos(angle)<0)continue;
        c.fillStyle=i%2?coral:gold;c.fillRect(wheel.x-.86,wheel.z+Math.sin(angle)*radius-.64,1.72,1.28);
      }
      for(const p of [fair,...sheds]){
        rect(p,cream);c.fillStyle=p===sheds[1]?sea:coral;
        for(let i=0;i<5;i++)c.fillRect(p.x-p.w/2,p.z-p.d/2+i*p.d/5,p.w,p.d/10);
      }
    }
    if(near(tower)){
      rect(walks[2],"#b4926e");
      rect(cottage,coral);rect(desk,sea);
      c.fillStyle=cream;c.fillRect(cottage.x-3.69,cottage.z-.13,7.38,.26);
      for(const [r,color] of [[3.12,blue],[2.71,cream],[2.16,coral],[.58,gold]]){
        c.fillStyle=color;c.beginPath();c.arc(tower.x,tower.z,r,0,Math.PI*2);c.fill();
      }
    }
  }
  window.BaySunfishArt={world,chart,obstacles};
})();
