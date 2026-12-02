/* Cora hid the rent roll in a racing jacket. Nilo lays it lining-up on his cutting table. */
(() => {
  "use strict";
  const parts=["Care label","Outside pocket","Inside welt"];
  const spots=[[286,57],[214,156],[366,122]];
  function begin(){return {part:0,phase:"search",examined:-1,pull:0,autoPull:false};}
  function select(s,i){
    if(s.phase==="found"||!Number.isInteger(i)||i<0||i>=parts.length)return;
    s.part=i;s.examined=-1;s.phase="search";s.autoPull=false;
  }
  function inspect(s){
    if(s.phase!=="search")return;
    s.examined=s.part;
    if(s.part===2)s.phase="thread";
  }
  function step(s,dt,held){
    if(s.phase!=="thread"||!(held||s.autoPull)||!Number.isFinite(dt)||dt<=0)return;
    s.pull=Math.min(1,s.pull+Math.min(.1,dt)*.8);
    if(s.pull===1){s.phase="found";s.autoPull=false;}
  }
  function caption(s){
    if(s.phase==="found")return "Leona’s on top. See the little dents in the paper? She pressed hard enough to sign the next eight.";
    if(s.phase==="thread")return "Feel that blue loop under the lining? Pull it toward you. Keep the paper flat.";
    if(s.examined===0)return "Cora wrote on the care label. “1B. Inside left. Blue thread.” Left is on your right when the jacket’s facing you.";
    if(s.examined===1)return "An old pit pass. Whoever drove number fourteen wanted twenty cents back for a coffee.";
    return "Nilo spreads the jacket on the counter. “She sewed those cards in before the locks changed. Cora always leaves washing instructions.”";
  }
  function polygon(g,fill,points){
    g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);
    g.closePath();g.fillStyle=fill;g.fill();
  }
  function seam(g,ink,points,dash=[]){
    g.beginPath();g.strokeStyle=ink;g.lineWidth=1.4;g.setLineDash(dash);
    g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.stroke();g.setLineDash([]);
  }
  const marks=new WeakMap();
  function draw(canvas,s){
    const stamp=[s.part,s.examined,s.phase,Math.floor(s.pull*70)].join("/");
    if(marks.get(canvas)===stamp)return;
    const g=canvas.getContext?.("2d");if(!g)return;marks.set(canvas,stamp);
    const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
    const word=(words,x,y,size,ink,font="monospace")=>{g.font=size+"px "+font;g.fillStyle=ink;g.fillText(words,x,y);};
    rect(0,0,600,238,"#766352");
    for(let y=10;y<238;y+=29){seam(g,"#705d50",[[0,y],[168,y+2],[377,y-1],[600,y+1]]);}
    rect(0,214,600,24,"#baa17a");
    for(let i=0;i<60;i++){rect(i*10,215,1,i%5===0?11:5,"#5b5143");if(i%10===0)word(String(i),i*10+3,233,8,"#554b3d");}
    polygon(g,"#493e37",[[85,138],[153,46],[231,31],[275,22],[311,23],[351,30],[425,44],[493,133],[467,159],[400,119],[406,208],[179,208],[184,122],[114,162]]);
    polygon(g,"#d0a64b",[[89,132],[153,42],[243,26],[278,18],[310,18],[346,26],[420,40],[489,128],[466,151],[398,110],[402,202],[178,202],[184,113],[113,155]]);
    polygon(g,"#b88439",[[89,132],[179,43],[158,86],[118,154]]);
    polygon(g,"#b88439",[[486,127],[419,47],[433,90],[467,150]]);
    polygon(g,"#294f54",[[192,78],[243,31],[281,27],[295,42],[318,26],[345,29],[395,74],[390,195],[190,195]]);
    polygon(g,"#34585a",[[246,35],[286,41],[293,190],[186,198],[201,106]]);
    for(let i=0;i<7;i++){
      const x=199+i*28;seam(g,"#486565",[[x,91],[x+6,137],[x-1,192]],[3,4]);
    }
    polygon(g,"#edc36a",[[243,26],[276,18],[293,40],[271,66],[234,42]]);
    polygon(g,"#d8ad54",[[310,18],[345,26],[358,43],[311,68],[294,40]]);
    seam(g,"#8d6a38",[[116,147],[162,81],[184,56]],[4,3]);seam(g,"#8d6a38",[[468,143],[419,79],[403,54]],[4,3]);
    seam(g,"#ecd592",[[180,195],[290,191],[396,195]],[5,3]);
    rect(276,48,36,17,"#dcd9b7");word("1B",280,61,12,"#344d59");
    polygon(g,"#b88c44",[[184,142],[243,133],[245,147],[187,157]]);
    seam(g,"#e0c98e",[[188,145],[241,137]],[2,3]);
    seam(g,"#9a865b",[[330,118],[385,103],[388,111],[332,126]]);
    const gap=8+s.pull*15;
    polygon(g,"#172e30",[[330,119],[386,104],[386,104+gap],[333,124]]);
    if(s.pull>0){
      const lift=s.pull*51;
      for(let i=0;i<9;i++){
        const x=335+i*1.65,y=113-lift+i*1.2;
        rect(x+1,y+1,44,Math.min(lift+3,29),"#a99068");rect(x,y,43,Math.min(lift+2,28),i%2?"#d7c8ab":"#dfcfa7");
        if(lift>26){seam(g,"#a1aaa0",[[x+3,y+15],[x+39,y+15]]);word(i===8?"L. BELL":"RENT",x+3,y+10,7,"#52625d");}
      }
    }
    seam(g,"#69b3c9",[[360,118],[367+8*s.pull,126],[377+12*s.pull,122],[369,116]]);
    if(s.examined===1){rect(187,119,44,22,"#dbb7a1");word("PIT 14",191,134,10,"#594b4a");}
    if(s.phase!=="found"){
      const [x,y]=spots[s.part];g.strokeStyle="#fff0b4";g.lineWidth=2;g.beginPath();g.arc(x,y,17,0,Math.PI*2);g.stroke();
    }
    word("TURNSTILE",15,28,12,"#efe2c4");word("ALTERATIONS",15,43,9,"#dfcfaf");
  }
  window.BayRentJacket={parts,begin,select,inspect,step,caption,draw};
})();
