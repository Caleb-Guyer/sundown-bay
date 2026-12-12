/* The fire lookout's wind desk, west ladder and observation book. */
(() => {
  "use strict";
  const x=52,z=956.5,deck=BayNorthCounty.height(x,z)+7.6;
  const ladder={id:"lookout",name:"lookout ladder",x:48.66,z,yaw:Math.PI/2,base:BayNorthCounty.height(48.66,z),platform:null,
    lip:49.14,topX:49.83,rung:.27,roof:"lookout"};
  const instrument={x:53.4,z:955.0},pole={x:54.14,z:958.05};
  const directions=["N","NE","E","SE","S","SW","W","NW"],key="sundownBay.ridgeWind.v1";
  const wrap=a=>(a%360+360)%360,cardinal=a=>directions[Math.round(wrap(a)/45)%8];
  function from(clock){
    const phase=clock.total*Math.PI/720;
    return wrap(Math.round(190+96*Math.sin(phase-.24)+37*Math.cos(phase*2.3)+clock.rain*44));
  }
  function log(){
    try{
      const r=JSON.parse(localStorage.getItem(key));
      if(r&&Number.isInteger(r.bearing)&&r.bearing>=0&&r.bearing<360&&Number.isInteger(r.day)&&r.day>0&&
         Number.isInteger(r.minute)&&r.minute>=0&&r.minute<1440&&Number.isInteger(r.error)&&r.error>=0&&r.error<=8)return r;
    }catch{}
    return null;
  }
  let latest=log();
  function tieSide(){return latest?(latest.bearing>=180?-1:1):0;}
  function contains(px,pz){return Math.abs(px-x)<=2.57&&Math.abs(pz-z)<=2.0;}
  function clear(px,pz){return contains(px,pz)&&Math.hypot(px-instrument.x,pz-instrument.z)>.62&&Math.hypot(px-pole.x,pz-pole.z)>.41&&
    !(Math.abs(px-(x-.75))<1.27&&pz>z+1.25);}
  function tower(g){
    const wood="#936e4e",rail="#dbc7a3",iron="#476462";
    const feet=[];
    for(const dx of [-2.50,2.5])for(const dz of [-1.88,1.88]){
      const px=x+dx,pz=z+dz,ground=BayNorthCounty.height(px,pz);feet.push([px,ground,pz]);
      g.box(px,(deck+1.08+ground)/2,pz,.22,deck+1.08-ground,.22,wood);
      g.box(px,ground+.055,pz,.52,.41,.52,"#aaa397");
    }
    for(const [a,b] of [[0,1],[2,3],[0,2],[1,3]]){
      const u=feet[a],v=feet[b];
      g.pole([u[0],u[1]+.65,u[2]],[v[0],deck-.59,v[2]],.065,wood,4);
      g.pole([v[0],v[1]+.65,v[2]],[u[0],deck-.59,u[2]],.065,wood,4);
    }
    g.box(x,deck-.15,z,5.76,.30,4.58,"#ab8a63");
    for(const h of [.56,1.02]){
      for(const dz of [-2.14,2.14])g.box(x,deck+h,z+dz,5.62,.11,.09,rail);
      g.box(x+2.75,deck+h,z,.09,.11,4.22,rail);
      for(const side of [-1,1])g.box(x-2.75,deck+h,z+side*1.4,.09,.11,1.55,rail);
    }
    for(const side of [-1,1]){
      g.box(x-2.75,deck+.51,z+side*.67,.12,1.03,.12,wood);
      const foot=BayNorthCounty.height(ladder.x+.27,z+side*.32)-.06;
      g.box(ladder.x+.27,(deck+1.04+foot)/2,z+side*.32,.09,deck+1.04-foot,.09,iron);
    }
    for(let h=.30;h<deck-ladder.base;h+=.30)g.box(ladder.x+.27,ladder.base+h,z,.11,.056,.69,"#d3b477");
    // A short corrugated roof shelters the radio. The rest of the deck is open to the sky.
    for(const dx of [-1.8,.3])for(const dz of [.53,1.99])g.box(x+dx,deck+1.16,z+dz,.11,2.32,.11,iron);
    g.box(x-.75,deck+2.37,z+1.27,2.7,.12,1.9,"#7b9183");
    g.box(x-.75,deck+1.18,z+1.96,2.18,.76,.09,"#748b7b");
    g.box(x-.75,deck+.91,z+1.73,2.22,.12,.57,rail);
    g.box(x-.81,deck+1.11,z+1.72,.48,.31,.27,"#3e504a");
    g.box(x-.88,deck+1.13,z+1.57,.19,.10,.02,"#c9bd88");
    g.cyl(instrument.x,deck+.51,instrument.z,.11,.17,1.02,7,iron);
    g.cyl(instrument.x,deck+1.06,instrument.z,.41,.36,.10,12,"#bb985d");
    g.cyl(instrument.x,deck+1.12,instrument.z,.32,.32,.026,12,"#e1d2a5");
    g.box(instrument.x,deck+1.15,instrument.z,.06,.06,.49,"#3e5349");
    g.box(pole.x,deck+1.45,pole.z,.10,2.90,.10,iron);
  }
  function sock(g){
    const rings=[[0,.275,0],[.37,.245,-.025],[.74,.205,-.10],[1.11,.15,-.16],[1.45,.09,-.24]];
    for(let i=1;i<rings.length;i++)for(let j=0;j<6;j++){
      const point=([along,r,h],k)=>[r*Math.cos(k*Math.PI/3),h+r*Math.sin(k*Math.PI/3),along];
      g.quad(point(rings[i-1],j),point(rings[i],j),point(rings[i],j+1),point(rings[i-1],j+1),i%2?"#c44e31":"#f3dfad");
    }
  }
  function world(list,model,see,clock,t){
    if(!see(ladder,105))return;
    model("ridge/fire-watch",tower);list.push(["ridge/fire-watch",0,0,0]);
    model("ridge/wind-sock",sock);
    const bearing=clock?from(clock):0;
    list.push(["ridge/wind-sock",pole.x,deck+2.91,pole.z,(bearing+180)*Math.PI/180+.035*Math.sin(t*2.8)]);
  }
  function chart(c,clock){
    c.save();c.translate(x,z);c.fillStyle="#6c735f";c.fillRect(-2,-3.2,6.2,4.65);
    c.fillStyle="#bba181";c.fillRect(-2.88,-2.29,5.76,4.58);c.fillStyle="#557267";c.fillRect(-2.10,.32,2.70,1.90);
    c.fillStyle="#e6d694";c.fillRect(-3.29,-.35,.48,.70);
    c.fillStyle="#e6d694";c.beginPath();c.arc(instrument.x-x,instrument.z-z,.41,0,Math.PI*2);c.fill();
    c.translate(pole.x-x,pole.z-z);c.rotate(-((clock?from(clock):0)+180)*Math.PI/180);
    c.fillStyle="#b95539";c.fillRect(-.25,0,.5,.49);c.fillStyle="#f4e3ba";c.fillRect(-.19,.49,.38,.5);c.fillStyle="#b95539";c.fillRect(-.13,.99,.26,.46);c.restore();
  }
  function sheet(clock,body,onCall){
    const bearing=from(clock),day=clock.day+1,minute=Math.floor(clock.minute);
    // The striped sock streams away from the wind. The settable brass arrow points into it.
    let pointer=wrap(Math.round((latest?.bearing??(bearing+100))/5)*5);
    const el=(tag,cls,txt)=>{const e=document.createElement(tag);e.className=cls;if(txt)e.textContent=txt;return e;};
    const dial=el("div","ridge-dial"),needle=el("i","ridge-index"),tail=el("i","ridge-sock");
    for(let i=0;i<8;i++){const e=el("span","ridge-cardinal",directions[i]),r=i*Math.PI/4;
      e.style.left=(50+42*Math.sin(r))+"%";e.style.top=(50-42*Math.cos(r))+"%";dial.append(e);}
    tail.style.transform="rotate("+wrap(bearing+180)+"deg)";dial.append(tail,needle);
    const strip=el("output","ridge-strip"),buttons=el("div","ridge-knobs");
    const hint=el("p","ridge-instructions","The striped tail points downwind. Turn the brass arrow into the wind, then radio Lee.");
    const status=el("p","ridge-reading");status.setAttribute("aria-live","polite");
    const render=()=>{needle.style.transform="rotate("+pointer+"deg)";strip.textContent=String(pointer).padStart(3,"0")+"°  "+cardinal(pointer);};
    function turn(step){pointer=wrap(pointer+step);status.textContent="";render();}
    function call(){
      const error=Math.abs((pointer-bearing+540)%360-180);
      if(error>8){status.textContent=error>90?"Lee: “That’s the tail. Give me the wind coming in.”":"Lee: “Swing it a little closer. I’ll hold.”";return;}
      const r={day,minute,bearing:pointer,error};latest=r;try{localStorage.setItem(key,JSON.stringify(r));}catch{}
      onCall(r);
    }
    for(const [label,fn] of [["A  ↶",()=>turn(-5)],["F  Radio Lee",call],["D  ↷",()=>turn(5)]]){
      const b=el("button","",label);b.type="button";b.addEventListener("click",fn);buttons.append(b);}
    dial.setAttribute("aria-label","Wind sock streaming toward "+cardinal(bearing+180));
    body.append(hint,dial,strip,buttons,status);
    if(latest)body.append(el("p","ridge-last","Last call · Day "+latest.day+" · "+BayHours.time(latest.minute)+" · "+String(latest.bearing).padStart(3,"0")+"° "+cardinal(latest.bearing)));
    render();return {turn,call};
  }
  window.BayRidgeWatch={ladder,deck,instrument,pole,contains,clear,world,chart,from,cardinal,sheet,tieSide,get latest(){return latest;}};
})();
