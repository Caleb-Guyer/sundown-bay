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
    if(!r.tiles){
      const pips=[0,1,2,3,4,5,6];
      for(let i=pips.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pips[i],pips[j]]=[pips[j],pips[i]];}
      r.tiles={open:pips[0],hand:[[pips[2],pips[3]],[pips[1],pips[0]],[pips[1],pips[2]]],slot:0};
      return "Match the open end. A/D chooses a tile. F lays it.";
    }
    const q=r.tiles,tile=q.hand[q.slot];
    if(!tile.includes(q.open))return "That end has "+q.open+". Choose a tile with the same pips.";
    q.open=tile[tile[0]===q.open?1:0];q.hand.splice(q.slot,1);q.slot=0;
    if(!q.hand.length){book.dominoes=(book.dominoes||0)+1;r.tiles=null;return "Domino. The keeper enters your game in the visitors’ book.";}
    return "Laid. The open end is "+q.open+".";
  }
  function selection(r,delta){const q=r.tiles;if(!q)return false;q.slot=(q.slot+delta+q.hand.length)%q.hand.length;return true;}
  function hint(r,time){
    if(r.tiles){const q=r.tiles;return "Open "+q.open+" · A/D choose · F lay "+q.hand[q.slot].join(" | ");}
    if(r.ball){const t=(time-r.ball.at)/1.48;return t<.6?"Ball out · watch the wall":t<=1.14?"Return now · F":"Ball down · F to collect";}
    const a=activity(r);return a===yard?"Serve a wall ball":a===table?"Sit in on dominoes":"";
  }
  function fixtures(g,r){
    if(r.place==="ward"){
      for(const bed of beds){
        g.box(bed.x-.82,.95,bed.z-1.22,.34,.12,.29,"#59716c");
        g.box(bed.x-.82,1.2,bed.z-1.22,.35,.29,.10,"#dedbd0");g.box(bed.x-.82,1.2,bed.z-1.15,.28,.20,.035,"#3c625c");
        for(const [i,h] of [.025,.045,.095,.04].entries())g.box(bed.x-.92+i*.06,1.18,bed.z-1.12,.033,h,.015,"#b1c99d");
        g.box(bed.x-.81,.47,bed.z-1.22,.075,.87,.075,"#83908c");
      }
      g.box(5,2.12,2.57,1.1,.32,.08,"#41736e");g.box(5,2.12,2.63,.62,.053,.035,"#e7dfb7");
    }
    if(r.place==="county"||r.place==="island"){
      const color=r.place==="island"?"#667c7d":"#756f61";
      for(const z of [3.3,5.2]){g.box(3.12,.47,z,.94,.19,1.38,color);g.box(3.12,.62,z,.89,.11,1.31,"#92a394");g.box(3.12,.72,z-.40,.76,.09,.34,"#cec7b0");}
      g.box(6.95,1.68,2.61,.58,.37,.06,color);
    }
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
      // The lower landing opens east into receiving. The upper doorway opens into the ward.
      g.box(-101.51,.105,58.40,3.88,.11,2.08,"#c4beb0");
      g.box(-101.51,3.72,58.53,3.96,.21,2.1,"#b6c7b8");
      g.box(-103.51,1.81,58.43,.15,3.36,2.06,"#789e95");
      const x=-103.48;
      g.pole([x,3.66,57.82],[x,7.02,46.5],.09,"#416c68",5);
      for(let i=0;i<7;i++){
        const z=57.54-i*1.84,y=stairFloor(-102.2,z);
        g.box(x,y+1.46,z,.13,2.96,.10,"#668c83");
        g.box(x,y+.39,z,.15,.78,1.87,"#acbdab");
      }
      g.quad([-103.57,3.70,57.82],[-99.60,3.70,57.82],[-99.60,7.08,46.5],[-103.57,7.08,46.5],"#9aafa6");
      g.box(-101.55,7.07,44.94,4.0,.19,3.35,"#9aafa6");
      g.box(-103.49,5.45,44.90,.14,2.88,3.35,"#8daaa2");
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
