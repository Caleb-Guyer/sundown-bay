/* Two homes on the same coast. All dimensions, fixtures and walking clearances are in metres. */
(() => {
  "use strict";
  const homes={
    flats:{
      east:17.5,floor:"#bbb3a2",wall:"#bbc9c6",trim:"#385c69",wood:"#936d4d",
      cloth:"#638797",table:{x:5.4,z:10.85,w:1.04,d:1.62},
      supper:{invitation:{x:8.05,z:14.2},sideboard:{x:15.37,z:9.24},setting:{x:6.8,z:11.1},guest:{x:6.52,z:9.45},tin:{x:4.6,z:12.66}},
      note:{x:7.13,z:14.5},dish:{x:16.78,z:9.14},tinShelf:{x:3.70,z:12.58},
      fruit:{counter:{x:16.80,y:.95,z:13.24},approach:{x:15.60,z:13.23}},
      windows:[[5.15,2.04],[10.7,3.36],[15.35,1.94]]
    },
    cottage:{
      east:22.5,floor:"#b58660",wall:"#dfcba9",trim:"#637968",wood:"#7c4e39",
      cloth:"#bc735a",table:{x:19.4,z:10.45,w:1.38,d:2.40},
      supper:{invitation:{x:11.1,z:13.52},sideboard:{x:20.06,z:6.1},setting:{x:17.8,z:10.5},guest:{x:17.85,z:8.85},tin:{x:18,z:12.78}},
      note:{x:11.90,z:13.25},dish:{x:21.72,z:6.12},tinShelf:{x:17.22,z:13.05},
      fruit:{counter:{x:21.62,y:.95,z:9.20},approach:{x:20.69,z:9.14}},
      windows:[[5.35,2.69],[12.1,3.40],[19.65,2.66]]
    }
  };
  for(const h of Object.values(homes))h.supper.table=h.table;
  function build(place){
    const h=homes[place],flat=place==="flats",parts=[],blocks=[],ink=h.trim,wood=h.wood;
    // The plan shows the top of each solid and textile, looking down through the roof.
    const box=(x,y,z,w,height,d,color,map=true)=>parts.push({x,y,z,w,height,d,color,map});
    const round=(x,y,z,r,height,color,map=true)=>parts.push({x,y,z,w:2*r,d:2*r,height,color,map,round:true});
    const solid=(x,z,w,d,top)=>blocks.push({x,z,w,d,top});
    const slab=(x,z,w,d,color)=>box(x,.009,z,w,.014,d,color);
    const feet=(x,z,w,d,top,color)=>{
      for(const sx of [-1,1])for(const sz of [-1,1])box(x+sx*(w*.5-.07),top*.5,z+sz*(d*.5-.07),.08,top,.08,color);
    };
    const trimWall=(x,z,w,d,color=h.wall)=>{
      box(x,1.64,z,w,3.28,d,color,false);box(x,.125,z,w+.07,.25,d+.07,ink,false);
    };
    const width=h.east-2.5,middle=(2.5+h.east)*.5;
    box(middle,-.08,10,width,.16,15,h.floor);box(10,-.08,20,5,.16,5,h.floor);
    box(middle,3.34,10,width,.13,15,flat?"#e1e3d5":"#e4d2ae",false);
    box(10,3.34,20,5,.13,5,h.wall,false);
    if(flat){
      // The flat's old linoleum comes in squares. The colored twist repeats along its inset border.
      for(let x=3.3;x<h.east;x+=1.2)box(x,.005,10,.023,.008,15,"#a2a398");
      for(let z=3.3;z<17.5;z+=1.2)box(middle,.005,z,width,.008,.023,"#a2a398");
      for(let x=3.4;x<17;x+=.72)slab(x,16.94,.26,.12,ink);
    }else{
      // Staggered wide boards and exposed woodwork run the length of the bungalow.
      for(let z=2.9,i=0;z<17.5;z+=.49,i++){
        box(middle,.005,z,width,.008,.025,"#90694e");
        for(let x=3+(i%3)*1.31;x<h.east;x+=4.5)box(x,.006,z-.24,.022,.009,.46,"#946e4e");
      }
      for(const x of [5.8,10.3,14.8,19.3])box(x,3.10,10,.17,.22,15,wood,false);
    }
    trimWall(2.5,10,.16,15);
    if(flat)trimWall(h.east,10,.16,15);
    else{
      const sill=1.02,lo=8.65,hi=12.85,cz=(lo+hi)*.5,span=hi-lo;
      trimWall(h.east,(2.5+lo)*.5,.16,lo-2.5);trimWall(h.east,(hi+17.5)*.5,.16,17.5-hi);
      box(h.east,sill*.5,cz,.16,sill,span,h.wall,false);box(h.east,2.99,cz,.16,.63,span,h.wall,false);
      box(h.east+.21,1.83,cz,.05,1.68,span,"#cbd5b9",false);
      box(h.east+.15,1.48,cz,.04,.99,span,"#819e7e",false);
      for(let i=0;i<10;i++){
        const z=lo+.23+i*.41;box(h.east+.10,1.40,z,.042,.81,.30,"#abb19a",false);
        if(i%3===0){box(h.east+.045,1.59,z,.07,.48,.43,"#638567",false);box(h.east-.012,1.71,z+.06,.052,.09,.11,"#c77769",false);}
      }
      box(h.east-.135,sill,cz,.38,.1,span+.18,wood);
      for(const z of [lo,lo+span/3,hi-span/3,hi])box(h.east-.07,1.84,z,.13,1.66,.07,ink,false);
      box(h.east-.07,1.88,cz,.12,.055,span,ink,false);
      for(const z of [lo-.29,hi+.29]){
        box(h.east-.12,1.84,z,.075,1.66,.43,ink,false);
        for(let i=0;i<6;i++)box(h.east-.17,1.19+i*.245,z,.035,.046,.36,"#96a38b",false);
      }
    }
    trimWall(5,17.5,5,.16);trimWall((h.east+12.5)/2,17.5,h.east-12.5,.16);
    for(const x of [7.5,12.5])trimWall(x,20,.16,5);
    trimWall(10,22.5,5,.16);
    box(10,1.09,22.36,1.12,2.18,.12,flat?ink:wood,false);
    box(10,1.20,22.28,.88,1.63,.06,flat?"#598492":"#b3926d",false);
    if(!flat){
      for(let x=9.66;x<=10.34;x+=.115)box(x,1.36,22.232,.035,1.2,.025,ink,false);
      for(const y of [.94,1.27,1.60])box(10,y,22.22,.81,.032,.03,ink,false);
    }
    box(10.38,.96,22.16,.11,.10,.14,"#c6a365",false);
    slab(10,21.58,1.42,.74,flat?"#4d625e":"#947255");
    // Window openings have a sill, a recessed view and a separate sash. The coat rail sits below the glass.
    let left=2.5;
    for(const [x,w] of h.windows){
      const edge=x-w/2,span=edge-left;
      if(span>.01)trimWall(left+span*.5,2.5,span,.17);
      box(x,.48,2.5,w,.96,.16,h.wall,false);box(x,2.94,2.5,w,.72,.16,h.wall,false);
      box(x,1.74,2.37,w,1.55,.035,flat?"#a9ccd0":"#bad0ac",false);
      box(x,1.24,2.405,w,.51,.035,flat?"#688e99":"#73947a",false);
      if(flat){
        for(const f of [-.31,-.05,.28]){
          const ht=f===-.05?.37:.23;
          box(x+f*w,1.48+ht*.5,2.435,w*.19,ht,.024,f<0?"#7d9295":"#849899",false);
        }
        box(x,1.93,2.47,w,.045,.045,"#69838a",false);
      }else{
        for(const [f,y] of [[-.36,1.54],[-.19,1.43],[.26,1.64],[.39,1.51]]){
          box(x+f*w,y,2.436,w*.23,.41,.03,"#587b63",false);
          box(x+f*w+.05,y+.09,2.46,.10,.08,.03,"#c97869",false);
        }
      }
      box(x,.97,2.62,w+.17,.10,.34,wood);box(x,2.58,2.6,w+.12,.11,.16,ink,false);
      for(const f of [-.5,0,.5])box(x+w*f,1.79,2.58,.065,1.6,.12,ink,false);
      left=edge+w;
    }
    trimWall((left+h.east)/2,2.5,h.east-left,.17);
    function partition(x,z,w,d,height,color){
      box(x,height/2,z,w,height,d,color);solid(x,z,w,d,height);
      box(x,height+.035,z,w+.05,.07,d+.05,wood);
    }
    partition(flat?7.45:8.1,5.05,.16,5.1,flat?2.1:2.87,flat?"#849a9a":"#c8b79a");
    const rug=(x,z,w,d,color,stripe)=>{
      slab(x,z,w,d,color);
      for(const n of [-1,-.77,.77,1])box(x,.023,z+n*(d*.5-.11),w-.09,.013,.055,stripe);
    };
    function bed(x,z,w,d){
      solid(x,z,w,d,.97);feet(x,z,w,d,.36,wood);
      box(x,.39,z,w,.2,d,wood);box(x,.58,z,w-.06,.21,d-.065,"#e3dbc3");
      box(x,.70,z+d*.12,w-.05,.065,d*.73,h.cloth);
      for(const i of [.10,.19,.28])box(x,.739,z+d*i,w-.08,.014,.052,flat?"#b2c2b8":"#dfb177");
      box(x,.85,z-d*.49,w+.045,.43,.10,wood);
      const count=w>1.6?2:1;
      for(let i=0;i<count;i++)box(x+(i-(count-1)*.5)*w*.49,.73,z-d*.29,w*.77/count,.14,.41,"#e2ddcb");
    }
    if(flat){bed(3.88,5.20,1.30,2.20);rug(5.5,5.71,1.36,2.07,"#8d7970","#d4b79d");}
    else{bed(5.4,3.78,2.22,1.81);rug(5.85,6.23,3.5,1.70,"#988254","#dec697");}
    function bench(x,z,w,d,back,color){
      solid(x,z,w,d,.85);feet(x,z,w,d,.31,wood);box(x,.36,z,w,.21,d,wood);
      box(x,.51,z,w-.07,.14,d-.04,color);box(x,.77,z+back*(d/2-.045),w,.45,.11,color);
    }
    const tb=h.table;solid(tb.x,tb.z,tb.w,tb.d,.80);feet(tb.x,tb.z,tb.w,tb.d,.74,wood);
    box(tb.x,.78,tb.z,tb.w,.09,tb.d,flat?"#c0b292":"#9d714e");
    for(const stand of [h.note,h.tinShelf]){
      solid(stand.x,stand.z,.71,.66,.78);feet(stand.x,stand.z,.68,.62,.71,wood);
      box(stand.x,.745,stand.z,.71,.07,.66,flat?"#738e8a":"#8f694e");
    }
    if(flat){
      bench(tb.x,tb.z-1.29,1.30,.67,-1,"#568683");bench(tb.x+.1,tb.z+1.23,1.16,.61,1,"#568683");
      box(tb.x-.24,.916,tb.z+.3,.22,.19,.12,"#c8a66d");
      box(tb.x-.23,1.04,tb.z+.31,.18,.13,.04,"#e1d7be");
      // A painted harbor chart hangs above the booth. Its pier, fish houses and ferry are cut from colored board.
      box(2.63,1.76,10.75,.12,1.22,2.68,wood,false);
      box(2.71,1.76,10.75,.06,1.10,2.56,"#d2b88a",false);
      box(2.75,1.77,10.75,.035,.90,2.34,"#92b2b0",false);
      box(2.782,1.57,10.75,.028,.46,2.34,"#527d87",false);
      box(2.80,1.69,10.25,.029,.095,.97,"#c0a278",false);
      for(const [z,ht] of [[9.98,.14],[10.17,.26],[10.38,.18]])box(2.817,1.75+ht*.5,z,.027,ht,.16,"#61767a",false);
      box(2.81,1.58,11.07,.027,.093,.48,"#b56750",false);
      box(2.832,1.66,11.10,.025,.085,.29,"#e1d3b0",false);
      for(const z of [10.76,11.34,11.67])box(2.82,1.45,z,.025,.026,.17,"#a6c0b7",false);
    }else{
      for(const z of [tb.z-1.60,tb.z+1.60])bench(tb.x,z,.61,.63,z<tb.z?-1:1,"#809474");
      box(tb.x,.837,tb.z,.34,.026,tb.d-.07,"#c88e63");
      round(tb.x+.23,.96,tb.z+.55,.13,.24,"#819587");
      for(const n of [-1,0,1]){
        box(tb.x+.23+n*.07,1.20,tb.z+.55,.023,.32,.023,"#537756");
        box(tb.x+.23+n*.07,1.37-Math.abs(n)*.04,tb.z+.55,.13,.065,.11,"#bb6356");
      }
    }
    // The street-facing flat has a continuous narrow galley; the bungalow has a freestanding range and pantry.
    const kitchenX=flat?16.81:21.73,kitchenZ=flat?9.24:6.13;
    const length=flat?4.4:4.8;solid(kitchenX,kitchenZ,.90,length,1.05);
    box(kitchenX,.49,kitchenZ,.84,.94,length,flat?"#728d8c":"#8c9a7d");
    box(kitchenX,1,kitchenZ,.95,.09,length+.04,"#c8c0a9");
    for(const offset of [-1.39,-.46,.48,1.41]){
      box(kitchenX-.438,.51,kitchenZ+offset,.045,.76,.76,flat?"#8ea59f":"#afaf8f");
      box(kitchenX-.47,.77,kitchenZ+offset,.05,.051,.26,"#886f50");
    }
    box(kitchenX,1.054,kitchenZ-.81,.57,.03,.69,"#697f80");
    box(kitchenX+.18,1.21,kitchenZ-.82,.055,.29,.055,"#7d8580");
    box(kitchenX+.1,1.34,kitchenZ-.82,.21,.05,.055,"#7d8580");
    box(kitchenX,1.052,kitchenZ+.95,.75,.025,.87,"#5e6662");
    for(const xo of [-.18,.18])for(const zo of [.72,1.16])round(kitchenX+xo,1.074,kitchenZ+zo,.12,.025,"#414b48");
    for(const dz of [-1.34,-.42,.5,1.42]){
      box(kitchenX+.28,2.13,kitchenZ+dz,.40,.69,.88,wood,false);
      box(kitchenX+.062,2.13,kitchenZ+dz,.04,.59,.78,flat?"#a1aba1":"#b5ac8c",false);
      box(kitchenX+.027,1.99,kitchenZ+dz-.25,.035,.11,.034,wood,false);
    }
    if(flat){
      solid(16.84,6.35,.84,.84,1.79);box(16.84,.89,6.35,.84,1.78,.84,"#d6d2b6");
      box(16.39,1.31,6.35,.060,.63,.76,"#bdc2ac");box(16.39,.52,6.35,.060,.89,.76,"#c3c7af");
      box(16.33,.90,6.07,.05,.29,.045,ink);box(16.35,1.35,6.18,.035,.16,.11,"#aa7165",false);
    }
    const fruit=h.fruit.counter;solid(fruit.x,fruit.z,.77,1.16,fruit.y);
    feet(fruit.x,fruit.z,.74,1.13,.87,wood);box(fruit.x,.909,fruit.z,.77,.082,1.16,h.trim);
    const seatX=flat?10.1:12.3,seatZ=flat?8.76:8.15;
    rug(seatX,seatZ+1.85,flat?3.75:4.6,flat?2.5:3.06,flat?"#9a7666":"#a17b62",flat?"#d2bda1":"#d3ac83");
    bench(seatX,seatZ,flat?2.37:3.02,.92,-1,flat?"#617782":"#8a9b80");
    box(seatX-.62,.69,seatZ-.06,.57,.26,.42,flat?"#ce9c6f":"#c9866c");
    const coffeeX=seatX+.39,coffeeZ=seatZ+1.70;
    solid(coffeeX,coffeeZ,1.03,.67,.46);feet(coffeeX,coffeeZ,1.03,.67,.40,wood);
    box(coffeeX,.434,coffeeZ,1.08,.068,.70,wood);
    for(const [i,col] of (flat?["#7e9ba0","#bb8b65"]:["#c39968","#758c85"]).entries()){
      box(coffeeX-.22+i*.035,.49+i*.042,coffeeZ-.07,.31,.041,.42,col);
    }
    // A single combination deck fits beside the papers, facing the clear side of the table.
    const deckX=coffeeX+.19;
    box(deckX,.584,coffeeZ,.54,.24,.28,flat?"#44535a":"#8b6850");
    for(const x of [deckX-.196,deckX+.196]){
      box(x,.578,coffeeZ+.147,.105,.168,.014,"#303a3b");
      for(let i=0;i<3;i++)box(x,.53+i*.04,coffeeZ+.156,.09,.008,.006,"#768177");
    }
    box(deckX,.602,coffeeZ+.149,.144,.081,.018,"#d7ba84");
    box(deckX,.61,coffeeZ+.161,.095,.027,.008,"#365158");
    for(let i=0;i<4;i++)box(deckX-.066+i*.042,.715,coffeeZ+.081,.03,.015,.062,i===0?"#a7644f":"#cac9b3");
    h.deck={x:deckX,z:coffeeZ+1.02};
    const lampX=seatX+(flat?1.66:2.03);
    solid(lampX,seatZ,.63,.66,1.25);feet(lampX,seatZ,.62,.63,.58,wood);box(lampX,.62,seatZ,.64,.08,.65,wood);
    round(lampX,.706,seatZ,.14,.07,ink);box(lampX,.94,seatZ,.049,.43,.049,wood);round(lampX,1.25,seatZ,.22,.29,flat?"#d4ad75":"#e2bc7d");
    // The pendant's short flex and enamel shade give the dining table its own light.
    box(tb.x,2.91,tb.z,.027,.73,.027,ink,false);round(tb.x,2.51,tb.z,.26,.13,flat?"#527f79":"#b78257",false);
    round(tb.x,2.43,tb.z,.21,.028,"#f0dca4",false);
    const wardrobe={x:15,z:3.35};solid(wardrobe.x,wardrobe.z,1.80,.55,1.81);
    box(15,.105,3.35,1.8,.15,.57,wood);
    for(const x of [14.16,15.84])box(x,.95,3.35,.065,1.76,.065,ink);
    box(15,1.78,3.35,1.74,.06,.07,ink);
    for(let i=0;i<4;i++){
      box(14.48+i*.35,1.54,3.35,.055,.37,.055,wood);
      box(14.48+i*.35,1.11,3.36,.33,.78,.22,["#608d94","#b77b62","#d7c487","#536b72"][i]);
    }
    box(15,1.37,17.35,1.30,.44,.09,flat?ink:wood,false);
    solid(15,17.08,1.30,.46,.79);feet(15,17.08,1.28,.44,.72,wood);box(15,.758,17.08,1.34,.078,.48,wood);
    for(let i=0;i<3;i++){
      const x=14.56+i*.42;
      box(x,1.43,17.22,.045,.07,.17,"#dfbf76",false);
      box(x,1.29,17.15,.035,.21,.045,"#d9bd86",false);
      box(x+.055,1.20,17.15,.12,.05,.045,"#d9bd86",false);
      box(x+.105,1.33,17.15,.105,.15,.045,["#d2a86d","#9aaea3","#c77f66"][i],false);
    }
    if(flat){
      // A folding iron and mending basket occupy the spare wall, separate from the clothes rail.
      solid(3.31,15.51,.73,1.48,.84);feet(3.31,15.51,.7,1.45,.76,ink);
      box(3.31,.81,15.51,.67,.11,1.44,"#8ba5a0");box(3.31,.95,15.38,.15,.21,.28,"#58696b");
      round(3.48,.23,14.35,.30,.43,"#ae8a65");round(3.48,.45,14.35,.21,.08,"#c9b3a0");
    }else{
      // Tile potting bench by the back door, with a can and terracotta starter pots.
      solid(20.57,15.53,2.05,.81,.97);feet(20.57,15.53,2,.77,.89,wood);
      box(20.57,.94,15.53,2.07,.09,.83,"#899282");
      for(let i=0;i<3;i++){
        const x=19.98+i*.44;round(x,1.11,15.54,.135,.24,"#b76f53");
        box(x,1.31,15.54,.09,.18,.11,"#5b795f");
      }
      box(21.34,1.14,15.52,.28,.32,.25,"#708b85");
    }
    const plan=parts.filter(b=>b.map).sort((a,b)=>(a.y+a.height*.5)-(b.y+b.height*.5));
    return {parts,blocks,plan};
  }
  const rooms=new Map();
  function room(place){if(!rooms.has(place))rooms.set(place,build(place));return rooms.get(place);}
  function draw(g,place){
    for(const b of room(place).parts){
      if(b.round)g.cyl(b.x,b.y,b.z,b.w*.5,b.w*.5,b.height,8,b.color);
      else g.box(b.x,b.y,b.z,b.w,b.height,b.d,b.color);
    }
  }
  function paintPlan(c,plan){
    for(const b of plan){
      c.fillStyle=b.color;
      if(b.round){c.beginPath();c.arc(b.x,b.z,b.w*.5,0,Math.PI*2);c.fill();}
      else c.fillRect(b.x-b.w*.5,b.z-b.d*.5,b.w,b.d);
    }
  }
  function map(c,place){
    const layout=room(place),width=homes[place].east-2.5,height=20;
    c.save();c.translate(.5,.5);c.scale(.2,.2);
    if(!layout.sheet&&c.drawImage){
      const sheet=document.createElement("canvas"),pixels=32;sheet.width=width*pixels;sheet.height=height*pixels;
      const ink=sheet.getContext("2d");
      if(ink){
        ink.scale(pixels,pixels);ink.translate(-2.5,-2.5);paintPlan(ink,layout.plan);layout.sheet=sheet;
      }
    }
    if(layout.sheet)c.drawImage(layout.sheet,2.5,2.5,width,height);
    else paintPlan(c,layout.plan);
    c.restore();
  }
  function clear(place,x,z,r){
    return !room(place).blocks.some(b=>Math.abs(x-b.x)<b.w*.5+r&&Math.abs(z-b.z)<b.d*.5+r);
  }
  const props={
    sleeve(g){g.box(0,.016,0,.17,.031,.112,"#c1b7a0");g.box(0,.035,0,.14,.008,.089,"#f5e4bc");g.box(-.01,.041,-.018,.087,.005,.012,"#4a6a77");},
    "pencil-note"(g){g.box(0,.008,0,.21,.013,.15,"#e9d7ad");for(let i=0;i<3;i++)g.box(-.018,.017,-.04+i*.026,.135-i*.022,.005,.006,"#717b71");},
    invite(g){g.box(0,.014,0,.31,.022,.24,"#ecd9ae");g.box(.05,.031,.024,.15,.013,.035,"#52818a");},
    recipe(g){g.box(0,.014,0,.37,.023,.26,"#ebd5a1");for(let i=0;i<3;i++)g.box(-.023,.030,-.08+i*.043,.18-i*.023,.009,.014,"#718079");},
    plates(g){for(let i=0;i<2;i++)g.cyl(0,.017+i*.035,0,.15,.13,.035,10,"#d3d5bf");},
    meal(g){g.cyl(0,.022,0,.17,.14,.043,10,"#d5d8c6");g.cyl(0,.052,0,.111,.1,.024,9,"#ad754b");g.box(.20,.012,0,.020,.017,.26,"#afb4a3");},
    tin(g){g.box(0,.09,0,.32,.18,.23,"#929d98");g.box(0,.18,0,.27,.018,.18,"#bc845d");g.box(.205,.010,0,.13,.02,.23,"#afbab2");},
    packed(g){g.box(0,.09,0,.32,.18,.23,"#929d98");g.box(0,.19,0,.34,.034,.25,"#b9bca8");g.box(.02,.218,0,.09,.021,.24,"#bf8059");}
  };
  function settings(r,show){
    if(r.deckSleeve){const p=homes[r.place].deck;show(r.deckSleeve,p.x-.21,.472,p.z-.82);}
    const s=r.supper;if(!s)return;const h=homes[r.place],tb=h.table;
    if(s.phase==="invite")show("invite",h.note.x,.78,h.note.z);
    if(s.phase==="plates")show("plates",h.dish.x,1.047,h.dish.z);
    if(s.phase==="carrying")show("plates",r.x+Math.sin(r.yaw+.3)*.59,1.09,r.z+Math.cos(r.yaw+.3)*.59);
    if(s.phase==="served"||s.phase==="finished"){
      for(const sign of [-1,1])show("meal",tb.x,.838,tb.z+sign*tb.d*.28);
      show(s.portion==="leona"?"packed":"tin",h.tinShelf.x,.78,h.tinShelf.z);
    }
    if(s.phase==="morning")show(s.portion==="leona"?"packed":"recipe",h.note.x,.78,h.note.z);
  }
  function supperDraw(view,model,r,drawFallen){
    settings(r,(type,x,y,z)=>{const key="home/supper/"+type;model(key,props[type]);view.draw(key,x,y,z);});
    const a=r.supper?.guest;if(!a)return;
    if(a.down&&drawFallen){drawFallen(a);return;}
    const key="home/guest/"+a.id;
    model(key,g=>buildBayPerson(g,...a.colors,0,"local",0));
    if(!a.down)a.yaw=Math.atan2(r.x-a.x,r.z-a.z);
    view.draw(key,a.x,a.down?.18:0,a.z,a.down?.yaw??a.yaw,a.down?1.49:0);
  }
  function supperMap(c,r){
    c.save();c.translate(.5,.5);c.scale(.2,.2);
    settings(r,(type,x,y,z)=>{
      c.fillStyle=type==="meal"||type==="plates"?"#e1e2cd":type==="tin"||type==="packed"?"#a9afa2":"#ead4a4";
      if(type==="meal"||type==="plates"){c.beginPath();c.arc(x,z,.19,0,Math.PI*2);c.fill();}
      else c.fillRect(x-.2,z-.13,.4,.26);
    });c.restore();
  }
  window.BayHomeRooms={has:place=>Object.hasOwn(homes,place),supper:place=>homes[place].supper,fruit:place=>homes[place].fruit,
    deck:place=>{room(place);return homes[place].deck;},
    walls:place=>room(place).blocks,clear,draw,map,supperDraw,supperMap};
})();
