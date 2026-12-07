/* Fittings along the Island Annex relief route. Coordinates are in metres. */
(() => {
  "use strict";
  const iron="#3e514f",brass="#ab8c55",cream="#e4d5af",timber="#795e47",glass="#8bbdb2";
  const crew=[
    {id:"annex-dalia",name:"Dalia Cruz",x:6.77,z:13.66,skin:"#a16e54",shirt:"#517b7a",pants:"#454f50",role:"local",style:4},
    {id:"annex-keeper",name:"Annex keeper",x:26.3,z:16.05,skin:"#a97960",shirt:"#566272",pants:"#343f48",role:"fisher",style:2},
    {id:"annex-deckhand",name:"Ferry master",x:66.55,z:39.52,skin:"#755244",shirt:"#c29553",pants:"#374c55",role:"dockhand",style:5}
  ];
  function actors(r){
    return r.actors||(r.actors=crew.map(a=>({...a,y:0,yaw:0,streetPost:true})));
  }
  function counter(g){
    g.box(0,.47,0,2.56,.93,.86,timber);
    g.box(0,.98,0,2.73,.10,.98,"#4f483e");
    for(const x of [-.84,0,.84]){
      g.box(x,.61,.44,.75,.44,.04,"#8f7153");
      g.box(x,.66,.48,.19,.04,.06,brass);
    }
    // The blotter stays on the desk when Dalia hands over the book.
    g.box(0,1.04,.04,1.08,.018,.69,"#486c61");
    g.box(-.84,1.06,-.18,.34,.06,.29,iron);
    g.pole([-.84,1.09,-.18],[-.84,1.54,-.18],.029,brass);
    g.pole([-.84,1.54,-.18],[-.68,1.6,-.08],.029,brass);
    g.cyl(-.67,1.55,-.08,.08,.18,.13,8,"#486559");
    g.box(.9,1.07,.05,.27,.065,.32,cream);
    g.pole([.91,1.10,.05],[.91,1.32,.05],.016,brass);
  }
  function ledger(g){
    g.box(0,1.07,.05,.74,.05,.49,"#634639");
    for(const x of [-.165,.165]){
      g.box(x,1.113,.05,.319,.05,.445,cream);
      for(let n=0;n<4;n++)g.box(x,1.142,-.07+n*.075,.23-n*.019,.006,.012,"#776f64");
    }
    g.box(.035,1.145,.22,.028,.009,.16,"#aa694b");
  }
  function lens(g){
    g.box(0,.14,0,1.34,.28,1.24,"#777f72");
    g.cyl(0,.54,0,.34,.45,.55,8,iron);
    g.cyl(0,.88,0,.61,.49,.14,10,brass);
    // Alternating tapered courses catch daylight like the ridges of a Fresnel optic.
    for(let i=0;i<5;i++){
      const radius=.39+.105*Math.sin(Math.PI*i/4);
      g.cyl(0,1.04+i*.154,0,radius-.06,radius,.15,10,i%2?glass:"#accfc2");
    }
    for(const x of [-.49,.49])for(const z of [-.28,.28])g.pole([x,.92,z],[x,1.84,z],.027,brass);
    g.cyl(0,1.84,0,.52,.61,.13,10,brass);
    g.cyl(0,2.05,0,.12,.52,.31,10,iron);
    g.cyl(0,2.24,0,.10,.12,.12,8,brass);
    g.box(.0,.60,.43,.34,.18,.04,brass);
  }
  function phone(g){
    g.box(0,1.42,0,.94,1.42,.34,"#884e40");
    g.box(0,2.16,.035,1.06,.115,.51,"#523d34");
    g.box(0,1.48,.186,.76,1.05,.055,"#a3624d");
    g.box(0,1.76,.23,.47,.20,.045,cream);
    for(const x of [-.23,.23])g.box(x,1.54,.31,.13,.18,.18,iron);
    g.pole([-.23,1.55,.34],[.23,1.55,.34],.057,iron,6);
    g.pole([.25,1.50,.31],[.26,1.10,.32],.023,iron);
    g.pole([.26,1.10,.32],[.14,1.02,.21],.023,iron);
    g.cyl(0,2.29,0,.095,.14,.15,7,brass);
  }
  function seawall(g){
    // Step down from the prison's high-water sill to the head of the ferry berth.
    for(let i=0;i<5;i++){
      const z=1.7+i*.54,top=-i*.15;
      g.box(0,top-.37,z,3.58,.73,.57,i%2?"#707d73":"#808a7b");
      g.box(0,top+.004,z+.225,3.58,.018,.092,cream);
    }
    g.box(0,-.83,5.22,4.9,.25,2.23,"#716357");
    for(const x of [-2,2]){
      g.pole([x,1.01,1.57],[x,.34,4.78],.044,iron);
      for(const i of [0,2,4]){const z=1.7+i*.54;g.pole([x,-.2-i*.15,z],[x,1.00-i*.15,z],.042,iron);}
      g.cyl(x,-.84,5.9,.14,.16,1.5,7,timber);
    }
    g.box(0,-1.53,15,40,.12,24,"#567d7a");
    for(let i=0;i<6;i++)g.box(-11+i*4.06,-1.462,8+(i%3)*3.9,1.5+i%2,.016,.085,"#a1b4a2");
    g.box(1.65,.15,.92,.55,.30,.55,"#777b6c");
    g.cyl(1.65,.77,.92,.067,.13,1.13,7,iron);
    g.cyl(1.65,1.39,.92,.22,.32,.13,8,brass);
    g.cyl(1.65,1.86,.92,.07,.31,.22,8,iron);
    for(const x of [-.18,.18])for(const z of [-.14,.14])g.pole([1.65+x,1.42,.92+z],[1.65+x,1.79,.92+z],.019,iron);
  }
  const stations=[
    {id:"counter",x:5,z:13.28,build:counter},
    {id:"lens",x:23.44,z:15.55,build:lens},
    {id:"phone",x:55,z:22.76,build:phone},
    {id:"steps",x:65,z:40.98,build:seawall}
  ];
  const lensLit=g=>g.cyl(1.65,1.60,.92,.19,.21,.34,8,"#ffe5a1");
  const lensUnlit=g=>g.cyl(1.65,1.60,.92,.19,.21,.34,8,"#80735c");
  function draw(view,model,r,drawFallen){
    function part(id,build,site){
      const key="annex-gallery/"+id;model(key,build);view.draw(key,site.x,0,site.z);
    }
    for(const s of stations){
      if(Math.hypot(s.x-r.x,s.z-r.z)>29)continue;
      part(s.id,s.build,s);
      if(s.id==="counter"&&r.step===0)part("ledger",ledger,s);
      if(s.id==="steps")part(r.step>=3?"boarding-light":"lamp-glass",r.step>=3?lensLit:lensUnlit,s);
    }
    for(const a of actors(r)){
      if(Math.hypot(a.x-r.x,a.z-r.z)>29)continue;
      if(a.down&&drawFallen){drawFallen(a);continue;}
      const key="annex-gallery/"+a.id;
      model(key,g=>buildBayPerson(g,a.skin,a.shirt,a.pants,0,a.role,0));
      if(!a.down)a.yaw=Math.atan2(r.x-a.x,r.z-a.z);
      view.draw(key,a.x,a.down?.18:0,a.z,a.yaw,a.down?1.49:0);
    }
  }
  function map(c,r){
    c.save();c.translate(.5,.5);c.scale(.2,.2);
    const box=(x,z,w,d,ink)=>{c.fillStyle=ink;c.fillRect(x-w/2,z-d/2,w,d);};
    const disc=(x,z,radius,ink)=>{c.fillStyle=ink;c.beginPath();c.arc(x,z,radius,0,Math.PI*2);c.fill();};
    const [desk,optic,call,steps]=stations;
    box(desk.x,desk.z,2.73,.98,timber);
    if(r.step===0){
      box(desk.x-.22,desk.z,.38,.6,cream);box(desk.x+.22,desk.z,.38,.6,cream);
    }
    disc(optic.x,optic.z,.81,iron);disc(optic.x,optic.z,.60,brass);disc(optic.x,optic.z,.42,glass);
    box(call.x,call.z+.10,1.12,.76,"#a3624d");box(call.x,call.z+.15,.67,.21,iron);
    // The viewport leaves a narrow margin beyond the last tile.
    box(steps.x,steps.z+2.52,4.44,1.5,"#587b79");
    for(let i=0;i<4;i++)box(steps.x,steps.z+1.46+i*.34,3.32,.14,cream);
    disc(steps.x+1.65,steps.z+.92,.35,r.step>=3?"#ffe5a1":"#80735c");
    c.restore();
  }
  window.BayAnnexGallery={actors,draw,map};
})();
