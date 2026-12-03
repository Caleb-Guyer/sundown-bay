/* The public stair, visitors' gates and rooms use the same coordinates for prompts, art and saves. */
(() => {
  "use strict";
  const stairs={id:"clinic-stairs",kind:"clinic-stairs",name:"Palm County Clinic · ward stairs",x:-102.2,z:58.2};
  const landing={x:-102.2,z:44.8,y:4.08,yaw:0};
  const beds=[{x:23.6,z:5,id:"window",name:"Odessa King",colors:["#8b604e","#c4d8cc","#648082"],line:"They told me to rest. I can still hear that ice truck from the second floor."},
    {x:23.6,z:15,id:"court",name:"Luís Mena",colors:["#b38360","#8cb5b1","#536d78"],line:"From this window you can tell which way the ferry's going by the gulls."}];
  const yard={x:14.2,z:5,name:"Wall ball"},table={x:12,z:5,name:"Annex dominoes"};
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  function stairFloor(x,z){
    if(Math.abs(x-stairs.x)>1.2||z<43.5||z>59.1)return null;
    return .16+3.92*clamp((58.5-z)/11.9,0,1);
  }
  function atExit(r){return r.visiting&&Math.hypot(r.x-5,r.z-5)<1.65;}
  function activity(r){
    const place=r.place==="county"?yard:r.place==="island"?table:null;
    return place&&Math.hypot(r.x-place.x,r.z-place.z)<1.55?place:null;
  }
  function incoming(patient,bed){
    return {x:bed.x,z:bed.z,y:0,yaw:-Math.PI/2,name:patient?.name||bed.name,colors:patient?.colors||bed.colors,
      role:"local",id:"ward-"+bed.id,line:patient?.careThanks||bed.line,streetPost:true};
  }
  function turn(r,time,book){
    if(r.place==="county"){
      if(!r.ball){r.ball={at:time,hits:0};return "Wait for the return. Press F as the ball reaches the chalk line.";}
      const t=(time-r.ball.at)/1.48;
      if(t<.60)return "Too early. Watch the ball come back.";
      if(t>1.14){const n=r.ball.hits;r.ball=null;return "Ball down. Rally of "+n+". Press F to serve again.";}
      r.ball.hits++;book.wallBest=Math.max(book.wallBest||0,r.ball.hits);r.ball.at=time;
      return "Return "+r.ball.hits+" · Yard record "+book.wallBest;
    }
    if(!r.tiles){r.tiles={chain:[2,5,1],hand:[4,2,3],next:0,slot:0};return "Match the open end. A/D chooses a tile. F lays it.";}
    const q=r.tiles,left=q.chain[q.next],right=q.hand[q.slot];
    if(right!==left)return "That end has "+left+". Choose a tile with the same pips.";
    q.hand.splice(q.slot,1);q.slot=0;q.next++;
    if(q.next===1)q.chain[1]=3;if(q.next===2)q.chain[2]=4;
    if(!q.hand.length){book.dominoes=(book.dominoes||0)+1;r.tiles=null;return "Domino. The keeper enters your game in the visitors’ book.";}
    return "Laid. The open end is "+q.chain[q.next]+".";
  }
  function selection(r,delta){const q=r.tiles;if(!q)return false;q.slot=(q.slot+delta+q.hand.length)%q.hand.length;return true;}
  function hint(r,time){
    if(r.tiles){const q=r.tiles;return "Open "+q.chain[q.next]+" · A/D choose · F lay "+q.hand[q.slot];}
    if(r.ball){const t=(time-r.ball.at)/1.48;return t<.6?"Ball out · watch the wall":t<=1.14?"Return now · F":"Ball down · F to collect";}
    const a=activity(r);return a===yard?"Serve a wall ball":a===table?"Sit in on dominoes":"";
  }
  function fixtures(g,r){
    if(r.place==="county"){
      g.box(15,.95,2.58,3.6,1.75,.08,"#607e72");g.box(15,.9,2.64,3.25,.06,.04,"#edd0a1");
      g.box(14.2,.025,5,2.3,.035,.09,"#e0bc85");
    }else if(r.place==="island"){
      g.box(12,.71,4.09,1.35,.16,.76,"#956b48");for(const x of [11.5,12.5])g.box(x,.34,4.09,.1,.7,.48,"#706554");
      for(let i=0;i<5;i++)g.box(11.59+i*.18,.81,4.09,.15,.06,.23,i%2?"#e1ca9c":"#4d5653");
    }
  }
  function ball(view,model,r,t){
    if(r.place!=="county")return;
    model("county/yard-ball",g=>g.cyl(0,0,0,.115,.115,.18,8,"#ce8350"));
    const u=r.ball?clamp((t-r.ball.at)/1.48,0,1):1,d=Math.abs(2*u-1);
    view.draw("county/yard-ball",14.2+.23*Math.sin(u*6),r.ball?.hits>=0&&u<1?1+.50*Math.sin(u*Math.PI):.14,2.8+2.24*d);
  }
  function exterior(list,model,see){
    if(!see(stairs,115))return;
    model("clinic/upper-ward",g=>{
      for(let i=0;i<20;i++){const z=58.5-(i+.5)*.595,y=.16+3.92*(i+1)/20;
        g.box(-102.2,y/2,z,2.4,y,.598,i%2?"#aab2a5":"#bec2b1");}
      g.box(-101.4,3.94,44.9,4.0,.28,3.5,"#adb0a0");
      for(const x of [-103.35,-101.04]){g.pole([x,1.05,58.45],[x,5.0,46.55],.055,"#477c75",5);
        for(let i=0;i<=4;i++){const z=58.4-i*2.93;g.box(x,stairFloor(-102.2,z)+.44,z,.08,.88,.08,"#477c75");}}
      g.box(-94.65,5.53,49.45,9.86,3.18,18.5,"#c0cebb");g.box(-94.65,7.2,49.45,10.26,.19,18.9,"#709088");
      for(const z of [43,48.2,53.4,56.8]){g.box(-99.64,5.75,z,.09,1.28,2.05,"#80a3a0");g.box(-89.66,5.75,z,.09,1.28,2.05,"#80a3a0");}
      g.box(-99.65,5.18,44.9,.09,2.45,1.35,"#497572");g.box(-99.74,6.74,44.9,.09,.42,1.64,"#ddcc9f");
    });list.push(["clinic/upper-ward",0,0,0]);
  }
  window.BayCountyVisits={stairs,landing,beds,stairFloor,atExit,activity,turn,selection,hint,fixtures,ball,exterior,incoming};
})();
