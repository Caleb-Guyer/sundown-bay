/* Nell's two-colour hand press. A pull records the registration of the coral screen. */
(() => {
  "use strict";
  const key="sundownBay.twoInks.v1",navy="#173d47",coral="#bc4934",cream="#efdeb0";
  const press={x:-182.4,z:-29.7,yaw:-Math.PI/2,name:"Nell’s screen press"};
  const walls={
    south:{x:183.6,z:-122.6,yaw:-Math.PI/2,name:"Marlin Pier",reader:"Ida Lowe",style:3},
    north:{x:197.2,z:95.6,yaw:-Math.PI/2,name:"North Float",reader:"Abel Costa",style:5}
  };
  for(const [id,w] of Object.entries(walls)){
    w.inkId=id;w.curb={x:146.7,z:id==="south"?-119:85,name:w.name+" · Ocean Drive"};
  }
  const job={id:"two-inks",name:"Two Inks",by:"Nell Corso"};
  const pier=p=>p.luis==="aboard"?"north":"south";
  const score=p=>Math.max(0,100-Math.round(3*Math.hypot(p.x,p.y)));
  const grade=p=>score(p)>=94?"Clean register":score(p)>=75?"A hair out":"Double edge";
  function validate(p){
    if(!p||!["aboard","ashore","unknown"].includes(p.luis)||!(p.luis==="unknown"?p.second===null:
      Number.isInteger(p.second)&&p.second>=0&&p.second<86400))return null;
    if(![p.x,p.y].every(n=>Number.isInteger(n)&&Math.abs(n)<=16))return null;
    return {luis:p.luis,second:p.second,x:p.x,y:p.y};
  }
  function read(){
    let data;try{data=JSON.parse(localStorage.getItem(key));}catch{}
    const posted={};for(const id of ["north","south"]){
      const p=validate(data?.posted?.[id]);if(p&&pier(p)===id)posted[id]=p;
    }
    return {carried:validate(data?.carried),posted};
  }
  function write(book,wall){
    const pasted=wall&&book.posted[wall.inkId];
    Object.assign(book.posted,read().posted);
    if(pasted)book.posted[wall.inkId]=pasted;
    try{localStorage.setItem(key,JSON.stringify(book));}catch{/* Keep the session's edition. */}
  }
  class Pull{
    constructor(morning){
      this.kind="twoInks";this.pass=0;this.amount=0;this.lift=false;
      this.copy={luis:morning?.luis||"unknown",second:morning?.second??null,x:8,y:-6};
    }
    move(dx,dy){
      if(this.pass!==1||this.amount>0)return;
      this.copy.x=Math.max(-16,Math.min(16,this.copy.x+dx));
      this.copy.y=Math.max(-16,Math.min(16,this.copy.y+dy));
    }
    step(dt,down){
      if(!down){this.lift=false;return false;}
      if(this.lift||this.pass===2)return false;
      this.amount=Math.min(1,this.amount+dt*.72);
      if(this.amount<1)return false;
      this.pass++;this.amount=0;this.lift=true;return true;
    }
    words(){
      if(this.pass===0)return "Hold Space to pull the blue ink down the sheet. Esc leaves the press.";
      if(this.pass===1)return this.amount?"Hold Space to finish the coral pull.":
        "Match the coral crosses to the blue ones with the arrow keys. Hold Space to pull.";
      return grade(this.copy)+" · Enter rolls your print for "+walls[pier(this.copy)].name+". T pulls a fresh sheet.";
    }
  }
  function arrival(p){
    return p.luis==="aboard"?"Eighteen of us. See the pair of tins up front? Luis kept the blue one between his shoes.":
      p.luis==="ashore"?"Seventeen on deck. That little figure by the bollard is Luis. I stood right there with him.":
      "That’s the Luz all right. They used to let the kids stand up front so they could watch her come in.";
  }
  function remark(p){
    if(score(p)<75)return "Nell would call that a double edge. I like it. Makes the Luz look like she’s moving.";
    if(p.luis==="unknown")return "Haven’t seen that old roof painted red in years.";
    return p.luis==="aboard"?"I used to watch those two tins come off first. Then Luis. Always in that order.":
      "There’s the bell. You could hear it all the way from the ice house. He must have heard it too.";
  }
  function poly(c,color,points){
    c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();c.fill();
  }
  function word(c,what,x,y,font,color){
    c.fillStyle=color;c.font=font;c.fillText(what,x,y);
  }
  function marks(c,color){
    c.fillStyle=color;
    for(const x of [18,462])for(const y of [18,300]){
      c.fillRect(x-7,y-1,14,2);c.fillRect(x-1,y-7,2,14);
    }
  }
  function blue(c,p){
    marks(c,navy);
    word(c,"PORT SOL  /  LANDING CREW",35,40,"bold 13px monospace",navy);
    word(c,"THE SIX",30,107,"900 78px Georgia, serif",navy);
    word(c,"O’CLOCK BOAT",33,140,"bold 34px Georgia, serif",navy);
    c.fillStyle=navy;c.fillRect(35,150,408,3);
    poly(c,navy,[[59,208],[310,208],[328,204],[312,224],[93,230],[69,223]]);
    poly(c,navy,[[106,202],[117,179],[275,179],[298,204],[282,202],[269,187],[126,187],[118,203]]);
    for(let x=132;x<273;x+=19)c.fillRect(x,182,4,26);
    c.fillRect(169,169,4,12);c.fillRect(165,167,19,3);
    poly(c,navy,[[244,201],[246,191],[251,191],[253,201],[257,206],[240,206]]);
    c.beginPath();c.arc(248,188,3.5,0,7);c.fill();
    c.fillRect(69,198,2,12);c.fillRect(92,199,2,11);c.fillRect(69,198,36,2);
    word(c,"LUZ",100,224,"bold 8px monospace",cream);
    c.fillStyle=cream;for(const x of [274,284,294]){c.beginPath();c.arc(x,219,1.5,0,7);c.fill();}
    for(let i=0;i<5;i++)poly(c,navy,[[37+i*11,239+i*4],[284-i*9,231+i*5],[364-i*16,233+i*5],[246,236+i*5]]);
    c.fillStyle=navy;c.fillRect(340,210,104,5);for(const x of [350,383,426])c.fillRect(x,215,4,22);
    c.fillRect(391,203,8,7);c.fillRect(389,202,12,2);
    c.beginPath();c.moveTo(318,206);c.quadraticCurveTo(351,222,393,205);c.lineWidth=1.4;c.strokeStyle=navy;c.stroke();
    word(c,p.second===null?"DEPARTURE BOOK":"LOG  "+BaySixSharp.time(p.second),35,284,"bold 16px monospace",navy);
    word(c,"BAY ICE  /  N. CORSO",270,284,"bold 13px monospace",navy);
  }
  function red(c,p){
    c.save();c.translate(p.x,p.y);marks(c,coral);c.fillStyle=coral;
    c.beginPath();c.arc(383,96,46,0,Math.PI*2);c.fill();
    c.textAlign="center";word(c,p.luis==="unknown"?"LUZ":p.luis==="aboard"?"18":"17",383,105,"bold 41px Georgia, serif",cream);
    word(c,p.luis==="unknown"?"FERRY":"ABOARD",383,122,"bold 10px monospace",cream);c.textAlign="left";
    poly(c,coral,[[106,178],[268,174],[277,180],[103,185]]);
    poly(c,coral,[[76,213],[304,211],[298,215],[87,219]]);
    const x=p.luis==="ashore"?358:290,y=p.luis==="ashore"?210:208;
    if(p.luis!=="unknown"){
      poly(c,coral,[[x-2,y-12],[x+3,y-12],[x+5,y-6],[x+3,y-5],[x+4,y],[x+1,y],[x,y-5],[x-1,y],[x-4,y],[x-2,y-6],[x-5,y-6]]);
      c.beginPath();c.arc(x+.5,y-15,2.75,0,7);c.fill();
      for(const side of [-1,1]){c.fillRect(x+side*6-2,y-4,5,3.5);c.strokeStyle=coral;c.lineWidth=1;c.strokeRect(x+side*6-1,y-6,2.8,2.5);}
    }
    c.fillRect(36,261,407,2);c.restore();
  }
  let stock=null;
  function paper(){
    if(!stock){
      stock=document.createElement("canvas");stock.width=480;stock.height=318;
      const c=stock.getContext("2d");c.fillStyle=cream;c.fillRect(0,0,480,318);
      for(let i=0;i<850;i++){c.fillStyle=i%2?"#e6d3a7":"#f4e4c1";c.fillRect(i*139%479,(i*67+(i%11)*17)%317,1+i%3,1);}
    }return stock;
  }
  function printed(c,p){c.drawImage(paper(),0,0);blue(c,p);red(c,p);}
  const sheets=new WeakMap();
  function sheet(p){
    if(!sheets.has(p)){const s=document.createElement("canvas");s.width=480;s.height=318;printed(s.getContext("2d"),p);sheets.set(p,s);}
    return sheets.get(p);
  }
  function detail(canvas,p){
    const c=canvas.getContext("2d");canvas.width=1000;canvas.height=500;
    c.fillStyle="#283937";c.fillRect(0,0,1000,500);c.drawImage(sheet(p),164,28,672,445);
  }
  function bench(canvas,r){
    if(canvas.width!==1000||canvas.height!==500){canvas.width=1000;canvas.height=500;}
    const c=canvas.getContext("2d");c.save();c.fillStyle="#4c5047";c.fillRect(0,0,1000,500);
    for(let i=0;i<14;i++){c.fillStyle=i%2?"#52554a":"#59594c";c.fillRect(0,i*37,1000,1+i%3);}
    for(const [y, ink] of [[157,navy],[262,coral]]){
      c.fillStyle="#a69a7d";c.fillRect(75,y,64,49);c.fillStyle="#d4c5a3";c.fillRect(79,y+13,56,23);
      c.fillStyle=ink;c.beginPath();c.ellipse(107,y,32,9,0,0,7);c.fill();
    }
    c.translate(221,63);c.scale(1.17,1.17);
    c.fillStyle="#302e29";c.fillRect(-15,-12,518,352);c.fillStyle="#ab865c";c.fillRect(-20,-18,520,351);
    c.drawImage(paper(),0,0);
    if(r.pass>0)blue(c,r.copy);
    if(r.pass===2)red(c,r.copy);
    else{
      const layer=r.pass===0?blue:red;
      c.save();c.globalAlpha=.17;layer(c,r.copy);c.restore();
      if(r.pass===1&&r.amount===0){c.save();c.translate(r.copy.x,r.copy.y);marks(c,coral);c.restore();}
      c.save();c.beginPath();c.rect(0,0,480,r.amount*318);c.clip();layer(c,r.copy);c.restore();
      c.fillStyle="#8c6647";c.fillRect(-10,r.amount*318-10,499,11);
      c.fillStyle="#424644";c.fillRect(-9,r.amount*318,497,5);
      c.fillStyle=r.pass?coral:navy;c.fillRect(-8,r.amount*318+4,495,3);
      c.fillStyle="#bf9e72";c.fillRect(144,r.amount*318-19,190,11);
    }c.restore();
  }
  function table(g){
    for(const x of [-.80,.80])for(const z of [-.32,.32])g.box(x,.48,z,.08,.96,.08,"#506660");
    g.box(0,.97,0,1.91,.12,.91,"#ad8459");g.box(-.12,1.054,0,1.2,.07,.76,"#594a38");
    g.box(-.12,1.095,.01,1.06,.018,.64,cream);g.box(-.12,1.14,-.17,1.15,.08,.075,"#93724e");
    for(const [i,ink] of [navy,coral].entries()){
      g.cyl(.72,1.12,-.21+i*.38,.105,.105,.18,8,"#afa385");g.cyl(.72,1.22,-.21+i*.38,.099,.099,.012,8,ink);
    }
  }
  function board(g){
    for(const x of [-.73,.73])g.box(x,.89,0,.09,1.78,.12,"#716950");
    g.box(0,1.37,0,1.98,1.42,.14,"#6b7368");g.box(0,1.37,.081,1.89,1.31,.026,"#b7ab89");
    for(const z of [-.49,.45])g.box(z,1.75,.103,.35,.27,.014,"#d8c69e");
  }
  function map(c,x,y,s,isPress,hung){
    c.fillStyle=isPress?"#796044":"#6b7368";c.fillRect(x-s*.42,y-s,.84*s,2*s);
    c.fillStyle=isPress||hung?cream:"#b7ab89";c.fillRect(x-s*.35,y-s*.71,s*(isPress?.55:.23),1.36*s);
    if(isPress){c.fillStyle=coral;c.fillRect(x-s*.18,y+s*.75,.27*s,.18*s);}
  }
  window.BayTwoInks={key,press,walls,job,pier,grade,read,write,Pull,arrival,remark,bench,detail,sheet,table,board,map};
})();
