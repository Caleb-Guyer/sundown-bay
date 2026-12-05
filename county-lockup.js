(() => {
  "use strict";
  const door={x:-78,z:-52,yaw:Math.PI/2,name:"County booking desk",kind:"station"};
  function exterior(list,model){
    const id="county/booking-entrance";
    model(id,g=>{
      g.box(-1.72,1.46,0,.28,2.90,4.02,"#afa48e");
      g.box(-1.53,1.28,0,.14,2.5,1.56,"#3f5658");
      for(const z of [-.37,.37]){g.box(-1.44,1.66,z,.06,1.11,.64,"#729393");g.box(-1.39,.99,z,.06,.055,.49,"#d9cda9");}
      for(const z of [-1.68,1.68]){g.box(-.38,1.36,z,.14,2.74,.14,"#6c7b77");g.box(-.38,.36,z,.28,.72,.28,"#afa48e");}
      g.box(-.98,2.82,0,2.18,.24,4.16,"#4a6c70");g.box(.12,2.84,0,.04,.10,3.95,"#dbc69a");
      const letters={J:["111","001","001","101","111"],A:["010","101","111","101","101"],I:["111","010","010","010","111"],L:["100","100","100","100","111"]};
      [..."JAIL"].forEach((c,i)=>letters[c].forEach((row,j)=>[...row].forEach((on,k)=>{
        if(on==="1")g.box(-1.48,2.57-j*.047,-.63+(i*4+k)*.082,.05,.048,.080,"#f1deb1");
      })));
    });list.push([id,door.x,0,door.z]);
  }
  const spots={
    cell:{x:.65,z:-1.8,yaw:0},wicket:{x:.65,z:1.35},
    desk:{x:-1.40,z:4.40},exit:{x:4,z:5.50},
    visitor:{x:3.65,z:5.25,yaw:-1.73}
  };
  const cellWidth=2.86,lobbyWidth=5,barZ=2,gateX=.65,gateWidth=1.44;
  const navy="#355359",ink="#354445",mint="#90a79d",enamel="#d3d0b9",cream="#ece4ca";
  const brass="#bb9966",wood="#986e4c",grain="#71513e",steel="#66787a";
  const obstacles=[
    {x:-2.10,z:-.73,w:1.03,d:2.16}, // bunk
    {x:2.55,z:-2.33,w:.53,d:.55}, // washbasin
    {x:1.90,z:6.85,w:2.26,d:.70}, // waiting bench
    {x:-3.81,z:4.65,w:2.48,d:5.30} // public face of property counter
  ];
  function clear(x,z,pad=.23){
    if(!Number.isFinite(x)||!Number.isFinite(z)||z<=-3.25+pad||z>=7.35-pad)return false;
    if(Math.abs(x)>=((z<barZ+pad)?cellWidth:lobbyWidth)-pad)return false;
    if(Math.abs(z-barZ)<.08+pad&&Math.abs(x-gateX)>gateWidth/2-pad)return false;
    return obstacles.every(o=>Math.abs(x-o.x)>=o.w/2+pad||Math.abs(z-o.z)>=o.d/2+pad);
  }
  function canWalk(r,x,z,pad=.23){
    if(!clear(x,z,pad))return false;
    if(r.visiting)return z>barZ+.08+pad;
    if(!r.cleared)return z<barZ-.08-pad;
    const plate=gateX+(gateWidth+.06)*(r.gateOpen??1);
    return Math.abs(z-barZ-.09)>=.055+pad||Math.abs(x-plate)>=gateWidth/2+pad;
  }
  function record(r){
    const p={place:"booking"};
    if(r.visiting===true)p.visiting=true;
    else if(r.cleared===true){p.cleared=true;if(r.signed===true)p.signed=true;}
    if(canWalk(p,r.x,r.z)&&Number.isFinite(r.yaw))Object.assign(p,{x:r.x,z:r.z,yaw:r.yaw});
    return p;
  }
  function spawn(raw={}){
    const saved=record(raw),start=saved.visiting?spots.visitor:saved.cleared?{x:.65,z:3.32,yaw:-.91}:spots.cell;
    return {kind:"booking",pitch:-.06,stride:0,bob:0,gateOpen:saved.cleared?1:0,...start,...saved};
  }
  function step(r,dt){
    if(r.cleared)r.gateOpen=Math.min(1,(r.gateOpen??0)+dt*2.25);
  }
  function action(r){
    if(!r.visiting&&!r.cleared)return Math.hypot(r.x-spots.wicket.x,r.z-spots.wicket.z)<.94?"release":null;
    if(r.z<=barZ)return null;
    if(Math.hypot(r.x-spots.desk.x,r.z-spots.desk.z)<1.32)return "desk";
    return (r.visiting||r.signed)&&Math.hypot(r.x-spots.exit.x,r.z-spots.exit.z)<1.04?"exit":null;
  }
  function sign(g,x,y,z,yaw,width,text,size,field=navy){
    const sn=Math.sin(yaw),cs=Math.cos(yaw);
    g.box(x,y,z,width,size*8,.055,field,yaw);
    BayCutArt.signText(g,text,size,cream,(u,v)=>[x-u*cs+.032*sn,y+v,z+u*sn+.032*cs]);
  }
  function ceilingLight(g,x,z){
    g.box(x,3.15,z,1.48,.10,.51,steel);
    g.box(x,3.09,z,1.38,.035,.42,"#e5e3c8");
    for(const off of [-.46,0,.46])g.box(x+off,3.065,z,.027,.018,.42,"#b9c1b1");
  }
  function barredPanel(g,left,right,z){
    const width=right-left,mid=(left+right)*.5;
    for(const y of [.18,1.06,2.66])g.box(mid,y,z,width,.07,.075,steel);
    const count=Math.ceil(width/.27);
    for(let i=0;i<=count;i++)g.box(left+width*i/count,1.42,z,.044,2.83,.06,navy);
  }
  function holding(g){
    g.box(0,-.09,-.625,5.9,.18,5.27,"#9e9e91");
    g.box(0,3.29,-.625,5.90,.17,5.27,enamel);
    for(const side of [-1,1]){
      g.box(side*2.95,1.60,-.625,.18,3.23,5.3,enamel);
      g.box(side*2.84,.51,-.625,.045,1.03,5.3,mint);
      g.box(side*2.81,1.05,-.625,.045,.07,5.30,steel);
    }
    g.box(0,1.60,-3.34,6,3.23,.18,enamel);
    g.box(0,.53,-3.23,5.73,1.06,.06,mint);g.box(0,1.08,-3.19,5.76,.07,.04,steel);
    g.box(0,2.59,-3.21,1.83,.65,.055,navy);g.box(0,2.59,-3.16,1.68,.50,.035,"#bac6bd");
    for(const x of [-.47,0,.47])g.box(x,2.59,-3.13,.035,.50,.035,steel);
    g.box(-2.10,.40,-.73,1.03,.16,2.16,steel);g.box(-2.10,.54,-.73,.98,.14,2.10,"#b3b5a0");
    g.box(-2.10,.65,-1.41,.75,.105,.49,cream);g.box(-2.10,.62,-.06,.99,.065,.67,"#81928c");
    for(const z of [-1.4,-.06])g.box(-2.10,.19,z,.79,.37,.08,steel);
    g.box(2.55,.85,-2.33,.56,.19,.58,"#bcc1b4");g.box(2.70,.53,-2.33,.09,.56,.10,steel);
    g.box(2.70,1.02,-2.33,.17,.11,.055,steel);
    barredPanel(g,-2.89,gateX-gateWidth/2,barZ);barredPanel(g,gateX+gateWidth/2,2.89,barZ);
    g.box(0,3.04,barZ,5.9,.46,.20,enamel);
    sign(g,.65,2.98,1.88,Math.PI,1.66,"RELEASE",.040);
    ceilingLight(g,0,-.5);
  }
  function lobby(g){
    const wall="#dddbc8",tile="#b6a997",trim="#406771";
    g.box(0,-.085,4.68,10.2,.17,5.43,"#c6bda8");
    g.box(0,3.29,4.68,10.2,.17,5.43,wall);
    for(const x of [-4,-2,0,2,4])g.box(x,.002,4.69,.014,.003,5.32,tile);
    for(const z of [3.3,5.3])g.box(0,.002,z,9.95,.003,.014,tile);
    g.box(0,1.60,7.43,10.2,3.22,.16,wall);
    g.box(0,.52,7.32,10.03,1.04,.06,mint);g.box(0,1.05,7.28,10.03,.07,.06,trim);
    g.box(0,.09,7.26,10.03,.17,.065,steel);
    for(const x of [-5.09,5.09]){
      g.box(x,1.6,4.68,.18,3.22,5.55,wall);g.box(x*.979,.51,4.68,.07,1.025,5.44,mint);
    }
    for(const s of [-1,1])g.box(s*3.98,1.60,1.97,2.2,3.22,.15,wall);
    // Street-facing public doors. The light beyond the wired glass picks out the entrance.
    const dz=spots.exit.z;
    for(const s of [-1,1]){
      g.box(4.94,1.20,dz+s*.48,.13,2.4,.945,trim);
      g.box(4.86,1.65,dz+s*.48,.045,1.16,.76,"#a6c0be");
      g.box(4.828,1.58,dz+s*.48,.02,.09,.76,"#c7d0ba");
      g.box(4.82,.99,dz+s*.48,.05,.08,.69,brass);
      g.box(4.84,.29,dz+s*.48,.03,.31,.75,steel);
    }
    sign(g,4.88,2.64,dz,-Math.PI/2,1.57,"STREET",.049);
    // The old public counter runs along the west wall. The open middle sash frames the clerk.
    g.box(-2.86,.58,4.64,.50,1.15,5.29,wood);
    g.box(-2.57,1.20,4.64,.86,.13,5.34,grain);
    for(const z of [2.36,3.45,4.55,5.66,6.78])g.box(-2.60,.58,z,.05,.94,.05,brass);
    for(const z of [3.05,6.23]){
      g.box(-2.91,1.98,z,.09,1.48,1.07,navy);
      g.box(-2.85,1.98,z,.037,1.28,.91,"#94adab");
      g.box(-2.82,2.04,z,.025,.04,.91,steel);
    }
    g.box(-2.91,2.85,4.64,.13,.24,5.29,trim);
    sign(g,-2.80,2.83,4.5,Math.PI/2,2.61,"PROPERTY",.060);
    sign(g,-2.568,1.035,4.54,Math.PI/2,.93,"I MOYA",.026,grain);
    // A stack of numbered sacks, claim slips and an oak pigeonhole shelf.
    g.box(-4.80,1.70,6.23,.32,1.22,2.09,grain);
    for(let j=0;j<3;j++)for(let k=0;k<3;k++){
      const z=5.56+.67*j,y=1.30+.37*k;
      g.box(-4.59,y,z,.17,.27,.62,ink);
      if((j+2*k)%3!==1){
        g.box(-4.44,y-.035,z,.20,.17,.39,(j+k)%2?brass:"#b69779");
        g.box(-4.328,y-.010,z-.07,.02,.078,.122,cream);
      }
    }
    g.box(-2.48,1.288,4.49,.34,.035,.48,"#294951");
    g.box(-2.47,1.310,4.49,.29,.014,.42,cream);
    for(const z of [4.38,4.45,4.52])g.box(-2.48,1.321,z,.17,.008,.010,ink);
    g.box(-2.53,1.295,4.81,.25,.03,.024,navy,-.35);
    // A wall bench beneath the bay windows, with a folded local paper left on its end.
    g.box(1.90,.52,6.85,2.26,.12,.54,wood);g.box(1.90,.88,7.09,2.26,.42,.11,wood);
    for(const x of [1.02,2.78])g.box(x,.27,6.85,.09,.51,.43,navy);
    g.box(2.57,.59,6.87,.39,.025,.25,cream);g.box(2.57,.608,6.86,.25,.009,.036,ink);
    g.box(1.78,2.05,7.29,3.08,1.03,.11,navy);
    g.box(1.78,2.05,7.21,2.92,.88,.055,"#baccc0");
    g.box(1.78,1.86,7.17,2.90,.44,.03,"#8ca8a7");g.box(1.35,1.85,7.14,1.05,.12,.022,"#809493");
    for(const x of [.34,1.79,3.22])g.box(x,2.05,7.11,.055,.94,.05,enamel);
    g.box(1.78,1.54,7.18,3.21,.092,.29,cream);
    // Small analog clock over the old booking window.
    g.box(-.75,2.48,7.29,.66,.66,.12,navy);g.box(-.75,2.48,7.21,.55,.55,.025,cream);
    g.pole([-.75,2.48,7.18],[-.59,2.53,7.18],.021,ink,4);
    g.pole([-.75,2.48,7.18],[-.82,2.67,7.18],.014,ink,4);
    ceilingLight(g,1.4,4.2);ceilingLight(g,-3.3,5.9);
  }
  function officer(g){
    buildBayPerson(g,"#946c54","#718c8b","#394f56",0,"local",2,undefined,{distant:true,moving:false});
    g.box(-.099,1.38,.14,.073,.081,.021,brass);
    g.box(.094,1.345,.14,.091,.031,.021,ink);
    g.box(0,1.15,.24,.27,.042,.19,grain);g.box(0,1.174,.24,.24,.01,.17,cream);
  }
  function draw(view,model,r={},t=0){
    model("county/cell",holding);view.draw("county/cell");
    model("county/public-desk",lobby);view.draw("county/public-desk");
    model("county/booking-gate",g=>barredPanel(g,-gateWidth/2,gateWidth/2,0));
    view.draw("county/booking-gate",gateX+(gateWidth+.06)*(r.gateOpen??(r.cleared?1:0)),0,barZ+.09);
    model("county/booking-officer",officer);
    const x=-3.38,z=4.44,heading=Number.isFinite(r.x)?Math.max(.88,Math.min(2.31,Math.atan2(r.x-x,r.z-z))):Math.PI/2;
    view.draw("county/booking-officer",x,.008*Math.sin(t*1.8),z,heading);
  }
  function map(c,r){
    const w=c.canvas.width,h=c.canvas.height,scale=Math.min(w/11.8,h/12.5);
    c.fillStyle="#435454";c.fillRect(0,0,w,h);c.save();c.translate(w/2,h/2);c.scale(scale,-scale);c.translate(0,-2.05);
    const rect=(x,z,width,depth,color)=>{c.fillStyle=color;c.fillRect(x-width/2,z-depth/2,width,depth);};
    const label=(s,x,z,size)=>{c.save();c.translate(x,z);c.scale(1,-1);c.fillStyle=ink;c.textAlign="center";c.font="bold "+size+"px sans-serif";c.fillText(s,0,0);c.restore();};
    rect(0,-.62,5.72,5.25,"#9e9e91");rect(0,4.68,10,5.35,"#c6bda8");
    for(const [i,o] of obstacles.entries())rect(o.x,o.z,o.w,o.d,[mint,steel,wood,grain][i]);
    const a=gateX-gateWidth/2,b=gateX+gateWidth/2;
    rect((a-cellWidth)/2,barZ,a+cellWidth,.12,navy);rect((b+cellWidth)/2,barZ,cellWidth-b,.12,navy);
    rect(gateX+(gateWidth+.06)*(r.gateOpen??(r.cleared?1:0)),barZ,gateWidth,.08,brass);
    rect(4.94,spots.exit.z,.15,1.89,brass);rect(-3.38,4.44,.32,.32,mint);
    label("BOOKING",0,-2.12,.34);label("PROPERTY DESK",-1.71,3.57,.25);label("LOBBY",.71,6.26,.42);
    c.fillStyle="#f2ca87";c.beginPath();c.arc(r.x,r.z,.19,0,Math.PI*2);c.fill();c.restore();
  }
  window.BayLockup={door,spots,clear,canWalk,record,spawn,action,step,draw,map,exterior};
})();
