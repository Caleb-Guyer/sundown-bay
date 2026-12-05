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
  function clear(x,z,r){return Math.abs(x)<2.7-r&&z> -3.1+r&&z<1.8-r;}
  function record(r){
    const p={place:"booking"};
    if(r.visiting)p.visiting=true;
    if(clear(r.x,r.z,.23)&&Number.isFinite(r.yaw))Object.assign(p,{x:r.x,z:r.z,yaw:r.yaw});
    return p;
  }
  function draw(view,model){
    model("county/cell",g=>{
      g.box(0,-.12,0,6,.24,7,"#807d73");g.box(0,3.17,0,6,.24,7,"#8b9388");
      for(const x of [-2.95,2.95])g.box(x,1.48,0,.16,3.1,7,"#98a99f");
      g.box(0,1.48,-3.27,6,3.1,.15,"#9da99f");g.box(0,1.45,3.39,6,3.1,.14,"#b5b4a0");
      for(let x=-2.75;x<3;x+=.36)g.box(x,1.5,1.98,.055,3,.06,"#435550");
      for(const y of [.12,1.3,2.82])g.box(0,y,1.98,5.8,.065,.09,"#51635b");
      g.box(-1.9,.43,-.63,.68,.14,2.75,"#776256");g.box(1.65,1.0,2.65,1.85,.17,.68,"#a38569");
      g.box(.65,1.23,1.94,.21,.25,.10,"#c09f6e");g.box(0,3.01,0,1.48,.09,.34,"#eeeacc");
      g.box(-1.92,.55,-1.4,.61,.11,.47,"#b8c3ad");
      g.box(2.48,.69,-2.25,.63,.24,.44,"#b8beb4");g.box(2.64,.46,-2.25,.14,.38,.13,"#89968a");
      g.box(1.48,1.62,3.26,.84,.68,.06,"#516561");g.box(1.48,1.62,3.21,.71,.54,.04,"#dfd4b4");
      for(const y of [1.46,1.58,1.73])g.box(1.48,y,3.18,.46,.027,.025,"#756b52");
    });
    view.draw("county/cell");
  }
  function map(c,r){
    const w=c.canvas.width,h=c.canvas.height,s=Math.min(w/8,h/8);
    c.fillStyle="#46534e";c.fillRect(0,0,w,h);c.save();c.translate(w/2,h/2);c.scale(s,-s);
    c.fillStyle="#a7ad9f";c.fillRect(-2.85,-3.16,5.7,5.15);c.fillStyle="#425550";c.fillRect(-2.85,1.87,5.7,.13);
    c.fillStyle="#e8c89d";c.beginPath();c.arc(r.x,r.z,.19,0,Math.PI*2);c.fill();c.restore();
  }
  window.BayLockup={door,clear,record,draw,map,exterior};
})();
