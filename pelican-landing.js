/* The keepsakes face Neon Mile, between the south sash and the door of the flats. */
(() => {
  "use strict";
  const site={x:83.24,z:12.10,yaw:-Math.PI/2};
  const approach={x:81.15,z:13.10,yaw:-2.29};
  const colors=["#a66c53","#698d83","#374650"];
  const neighbor={id:"pelican-ines",name:"Inés Bell",role:"local",colors,skin:colors[0],shirt:colors[1],hair:"#543a36",...approach};
  neighbor.streetPost={...approach};
  const ivory="#e5d3ac",ink="#4b5654",brass="#b49a65",bottle="#426c69",wood="#745a46",black="#384645";
  const paper=["#dfc699","#e8cfaa","#dbbf95","#e9d2a1","#e4d3ad","#dec6ad","#dfc79f","#e7d5b3","#e4c79c"];
  const signatures=[
    [[0,0],[.05,.9],[.02,.2],[.10,.6],[.14,.15],[.24,.32]],
    [[0,.35],[.045,.9],[.08,.0],[.10,.78],[.135,.2],[.23,.55]],
    [[0,.1],[.04,.8],[.095,.75],[.04,.15],[.14,.50],[.23,.34]],
    [[0,.25],[.07,.94],[.07,.04],[.135,.77],[.16,.18],[.24,.31]],
    [[0,.1],[.02,.8],[.07,.3],[.09,.78],[.15,.18],[.24,.28]],
    [[0,.2],[.07,.9],[.095,.82],[.03,.20],[.18,.4],[.24,.30]],
    [[0,.0],[.04,.76],[.04,.22],[.105,.88],[.16,.22],[.22,.38]],
    [[0,.28],[.06,.86],[.046,.16],[.12,.64],[.16,.24],[.24,.42]],
    [[0,.2],[.03,.86],[.075,.64],[.03,.30],[.14,.5],[.24,.29]]
  ];
  const slot=i=>({x:(i%3-1)*.46,y:1.92-Math.floor(i/3)*.285});
  const front=h=>-.155+(2.11-h)*.40;
  function card(g,i,cx,cy,depth){
    const at=(x,y,d=0)=>[cx+x,cy+y,depth-.4*y+d];
    const quad=(x,y,w,h,col,d=0)=>g.quad(at(x,y,d),at(x+w,y,d),at(x+w,y+h,d),at(x,y+h,d),col);
    quad(-.195,-.109,.39,.218,paper[i]);quad(-.183,-.094,.021,.186,i%3===1?"#a9846a":"#bc9e74",.002);
    quad(-.139,.055,.160,.012,ink,.002);quad(-.139,.024,.241,.008,"#a09b84",.002);
    quad(.105,.047,.044,.028,"#ad8270",.003);quad(-.133,-.067,.266,.006,"#9b9983",.002);
    const points=signatures[i];
    for(let k=1;k<points.length;k++){
      const [ax,ay]=points[k-1],[bx,by]=points[k],u=-.13,v=-.065;
      g.quad(at(u+ax,v+ay*.078,.005),at(u+bx,v+by*.078,.005),at(u+bx+.006,v+by*.078+.006,.005),at(u+ax+.006,v+ay*.078+.006,.005),"#3f6466");
    }
  }
  function rail(g,x0,y0,x1,y1,w,col,z=.012){
    const at=(x,y)=>[x,y,front(y)+z],dx=x1-x0,dy=y1-y0,length=Math.hypot(dx,dy),a=dy*w/(2*length),b=-dx*w/(2*length);
    g.quad(at(x0+a,y0+b),at(x1+a,y1+b),at(x1-a,y1-b),at(x0-a,y0-b),col);
  }
  function board(g){
    const at=(x,y,d=0)=>[x,y,front(y)+d];
    g.quad(at(-.78,1.17),at(.78,1.17),at(.78,2.12),at(-.78,2.12),"#466761");
    for(const side of [-1,1]){
      g.quad(at(side*.78,1.17),at(side*.78,2.12),[side*.78,2.12,-.24],[side*.78,1.17,-.24],wood);
      rail(g,side*.762,1.16,side*.762,2.13,.056,wood,.026);
      rail(g,side*.729,1.17,side*.729,2.11,.016,brass,.035);
      rail(g,side*.786,1.54,side*.786,1.68,.034,brass,.046);
    }
    rail(g,-.79,2.14,.79,2.14,.071,wood,.033);rail(g,-.79,1.15,.79,1.15,.080,wood,.034);
    for(let i=0;i<9;i++)if(i!==1){const a=slot(i);card(g,i,a.x,a.y,front(a.y)+.012);}
    for(const x of [-.20,.20])rail(g,x,1.99,x,2.043,.014,"#a6ac96",.011);
    // Glass is legible from the two bright cut edges and broken diagonal reflections.
    rail(g,-.69,2.092,-.19,2.092,.012,"#c7d6c2",.047);
    rail(g,-.67,1.30,-.50,1.45,.014,"#b3c8b6",.044);
    rail(g,.39,1.91,.64,2.10,.017,"#c5d5c2",.044);
    rail(g,-.60,2.037,.60,2.037,.009,"#9fae96",.041);
  }
  function spray(g,x,y,z,paint,lean){
    g.pole([x,y,z],[x+lean,y+.33,z+.055],.012,"#58745c",4);
    g.tri([x+lean*.4,y+.15,z+.024],[x-.08,y+.25,z+.08],[x+lean*.6,y+.21,z+.035],"#82966d");
    const cx=x+lean,cy=y+.34,cz=z+.06;
    for(let i=0;i<5;i++){const a=i*2*Math.PI/5,b=a+.62;
      g.tri([cx,cy,cz],[cx+.103*Math.cos(a),cy+.035+.055*Math.sin(a),cz+.07*Math.sin(a)],[cx+.080*Math.cos(b),cy+.036+.05*Math.sin(b),cz+.07*Math.sin(b)],paint);}
    g.box(cx,cy+.012,cz+.023,.048,.045,.046,"#d5ad55");
  }
  function receiver(g){
    // The sill screws into the existing west wall.
    g.box(0,.94,.024,1.54,.112,.52,wood);g.box(0,.922,.282,1.54,.105,.029,"#ac8c64");
    for(const x of [-.51,.51])g.pole([x,.68,-.213],[x,.89,.204],.028,"#697a73",5);
    g.box(-.24,1.222,.012,.68,.437,.258,"#9e7455");g.box(-.24,1.23,.150,.632,.365,.025,black);
    g.box(-.36,1.221,.168,.359,.295,.018,"#af9873");
    for(let i=0;i<7;i++)g.box(-.360,1.108+i*.038,.180,.316,.013,.008,"#766b58");
    for(let i=0;i<4;i++)g.box(-.475+i*.081,1.220,.186,.008,.257,.008,"#c1a983");
    g.box(-.001,1.327,.17,.229,.072,.018,"#cbd2ae");
    for(let i=0;i<7;i++)g.box(-.095+i*.031,1.317,.181,.006,i%2?.012:.024,.004,ink);
    for(const x of [-.064,.055]){g.box(x,1.172,.178,.074,.073,.046,brass);g.box(x,1.186,.204,.008,.022,.006,black);}
    for(const x of [-.446,-.047])g.box(x,1.473,-.016,.034,.086,.043,black);
    g.box(-.247,1.510,-.015,.431,.034,.046,black);
    g.pole([.034,1.45,-.072],[.205,1.901,-.15],.011,"#c5cab7",5);
    g.cyl(.471,1.08,.034,.117,.087,.18,9,bottle);g.cyl(.471,1.196,.034,.078,.115,.074,9,bottle);
    spray(g,.45,1.22,.03,"#d5918d",-.14);spray(g,.47,1.22,0,"#e2cc87",.002);spray(g,.52,1.21,.06,"#c77c61",.11);
    g.box(.24,1.015,.175,.18,.014,.112,"#e6d5b5",-.28);
  }
  function lamp(g){g.box(0,2.31,-.088,.44,.077,.20,"#49655e");g.box(0,2.255,-.014,.36,.042,.095,ivory);}
  const models={file:board,broadcast:receiver,lamp,leaf:g=>card(g,1,0,0,0),
    tack:g=>g.box(0,0,.015,.034,.027,.017,brass),needle:g=>g.box(0,0,0,.024,.058,.009,"#ba5e50")};
  const existing=b=>b?.chapter==="closed"&&(b.choice==="file"||b.choice==="broadcast");
  const untouched={};
  function pieces(book,session,draw){
    if(!existing(book))return;
    draw(book.choice,0,0,0,0);draw("lamp",0,0,0,0);
    const visited=book.porch===book.choice,targets=BayPorchVisit.targets;
    const active=session?.choice===book.choice?session:null;
    const state=active||(!visited?(untouched[book.choice]??=BayPorchVisit.begin(book)):null);
    if(book.choice==="broadcast"){
      const dial=Number.isFinite(state?.position)?state.position:targets.radio;
      draw("needle",.002+dial*.096,1.329,.188,0);return;
    }
    const p=slot(1),u=Number.isFinite(state?.position)?(state.position-targets.card)*.29:0;
    const rotation=(state?.tilt||0)*.18,h=p.y,z=front(h)+.020;
    draw("leaf",p.x+u,h,z,rotation);
    if(!state||state.pinned||state.fastened)draw("tack",p.x+u-.153,h+.078,z-.031,0);
    if(!state||state.fastened)draw("tack",p.x+u+.153,h+.078,z-.031,0);
  }
  function world(list,model,see,book,session,night=0){
    if(!existing(book)||!see(site,38))return;
    pieces(book,session,(id,x,y,z,tilt)=>{
      const key="pelican-porch/"+id;model(key,models[id]);list.push([key,site.x-z,y,site.z+x,site.yaw,0,tilt,id==="lamp"?night*.62:0]);
    });
  }
  const prints=new Map();
  function print(id){
    if(prints.has(id))return prints.get(id);
    const mesh=new BayMesh();models[id](mesh);
    const art=BayDealerCars.sprite(mesh,0,0,(x,h,z,out)=>{out[0]=x+.037*h;out[1]=h;out[2]=z-.80*h;});
    prints.set(id,art);return art;
  }
  function map(c,px,py,s,visible,book,session,night=0,visitor=null){
    if(!existing(book)||s<2||!visible(px(site.x),py(site.z),s*4))return;
    let scale=s;
    if(visitor&&!visitor.driving&&s<16){
      const distance=Math.hypot(visitor.x-approach.x,visitor.z-approach.z);
      const close=Math.max(0,Math.min(1,(3.25-distance)/1.8));
      scale+=(Math.min(16,s*1.75)-s)*close;
    }
    c.save();c.translate(px(site.x),py(site.z));c.rotate(site.yaw);c.scale(scale,scale);
    // Rest the projected lamp against the west wall so the tilted face opens over the landing.
    c.translate(0,-1.55);
    pieces(book,session,(id,x,h,z,tilt)=>{
      const p=print(id);c.save();c.translate(x,-z+.691*h);if(tilt)c.rotate(tilt*.72);
      c.drawImage(p.canvas,p.left,p.top,p.w,p.h);
      if(id==="lamp"&&night>.25){c.fillStyle="#edd6a0";c.globalAlpha*=night*.6;c.fillRect(-.15,1.56,.30,.046);}
      c.restore();
    });c.restore();
  }
  window.BayPelicanLanding={site,approach,neighbor,existing,world,map};
})();
