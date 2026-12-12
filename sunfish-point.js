/* Sunfish Point. The coastal sprint follows the exact survey used for the road and GPS. */
(() => {
  "use strict";
  const road=[
    [13,935],[-16,952],[-52,971],[-67,998],[-57,1028],[-61,1055],[-86,1075],
    [-101,1098],[-101,1134],[-101,1156],[-86,1181],[-63,1203],[-36,1217],
    [0,1217],[38,1217],[74,1217],[104,1199],[125,1171],[133,1137],
    [123,1103],[93,1078],[79,1051],[90,1021],[110,996],[108,968],[79,937]
  ];
  const sites=[
    {id:"bottle-alley",kind:"sunfish",x:-115,z:1134,name:"Bottle Alley · carnival toss",title:"Bottle Alley",curb:{x:-107.6,z:1134}},
    {id:"point-light",kind:"sunfish",x:38,z:1231,name:"Point Light · lighthouse signals",title:"Point Light",curb:{x:38,z:1223.6}}
  ];
  function read(raw){
    const scores={};
    for(const place of sites){
      const n=raw?.[place.id];
      scores[place.id]=Number.isSafeInteger(n)&&n>=0&&n<=(place===sites[0]?9:5)?n:0;
    }
    return scores;
  }
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const cream="#fff0c8",ink="#163640",gold="#ffbe55",green="#90ecc6",red="#d65640";
  function rect(c,x,y,w,h,color){
    c.fillStyle=color;c.fillRect(x,y,w,h);
  }
  function circle(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  function polygon(c,points,color){
    c.fillStyle=color;c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();c.fill();
  }
  function text(c,words,x,y,color=cream,size=15,align="center"){
    c.fillStyle=color;c.font="bold "+size+"px Consolas, monospace";c.textAlign=align;c.fillText(words,x,y);
  }
  function tin(c,x,y,col){
    rect(c,x-14,y-17,28,34,col);rect(c,x-12,y-17,4,34,"#ffffff46");
    rect(c,x-15,y+15,30,3,cream);rect(c,x-15,y-17,30,3,cream);
    polygon(c,[[x-7,y],[x,y-8],[x+7,y],[x,y+8]],cream);
  }
  function ball(c,x,y,r){
    circle(c,x,y,r,"#9e462e");circle(c,x,y-2,r*.92,"#ffc565");circle(c,x-r*.27,y-r*.43,r*.34,cream);
  }
  function drawAlley(c,r){
    rect(c,0,0,640,320,"#713935");
    for(let i=0;i<24;i++)rect(c,22+i*25,32,24,181,i%2?"#296263":"#27595c");
    for(let i=0;i<16;i++){
      const x=i*40,color=i%2?"#e7654e":cream;
      rect(c,x,0,40,28,color);circle(c,x+20,26,20,color);
      circle(c,x+20,30,5,i%2?cream:gold);
    }
    for(const x of [0,617]){
      rect(c,x,0,23,248,red);
      for(let y=20;y<230;y+=25)circle(c,x+11,y,4,gold);
    }
    rect(c,0,192,640,19,"#924e39");rect(c,0,190,640,6,"#edaf69");
    rect(c,0,209,640,111,"#102e35");
    for(const [i,x] of r.racks.entries()){
      const n=r.cans[i],color=[red,"#da9940","#459bb0"][i];
      if(n>0)tin(c,x-16,172,color);
      if(n>1)tin(c,x+16,172,color);
      if(n>2)tin(c,x,137,color);
      if(n===0)text(c,"CLEAR",x,164,green,18);
    }
    for(const f of r.flying){
      c.save();c.translate(f.x,f.y);c.rotate(f.spin);tin(c,0,0,red);c.restore();
    }
    const aim=r.aim;
    if(!r.throwing&&!r.done){
      polygon(c,[[aim-7,207],[aim,195],[aim+7,207]],gold);
      rect(c,aim-1,101,2,90,"#fff4c59e");
      ball(c,aim,229,13);
    }
    if(r.throwing){
      const u=r.throwing.age/.46;
      ball(c,aim,229-(75+r.throwing.bias)*u-89*Math.sin(Math.PI*u),14-6*u);
    }
    text(c,"POWER",38,289,cream,15,"left");rect(c,100,277,405,12,"#436368");
    rect(c,100+405*(r.sweet-.125),274,405*.25,18,green);
    rect(c,98+405*r.power,269,5,28,gold);
    for(let i=0;i<r.left;i++)ball(c,535+i*22,284,8);
    text(c,r.message,320,81,cream,17);
  }
  // The lamp's horizontal travel is measured at the skiff's waterline.
  function drawLight(c,r){
    rect(c,0,0,640,320,"#172d49");
    for(let i=0;i<34;i++)circle(c,(i*137)%640,5+i*37%58,i%3?.9:1.4,"#eddfaf");
    circle(c,526,52,22,"#ffe1a1");circle(c,516,46,20,"#172d49");
    polygon(c,[[0,78],[65,55],[112,73],[170,66],[234,84],[476,84],[566,66],[600,72],[640,60],[640,105],[0,105]],"#214357");
    rect(c,0,84,640,236,"#154956");
    for(let i=0;i<80;i++){
      const x=(i*149+r.time*(6+i%5))%680-32;
      rect(c,x,90+i*83%223,12+i%23,2,i%4?"#327381":"#407e84");
    }
    const b=r.boat;
    const lit=Math.abs(r.aim-b.x)<39,beamEnd=320+(r.aim-320)*240/(326-b.y);
    polygon(c,[[307,327],[beamEnd-68,86],[beamEnd+68,86],[333,327]],lit?"#fff5b977":"#fff2aa43");
    circle(c,320,325,27,ink);circle(c,320,325,19,gold);circle(c,320,325,14,cream);
    c.save();c.translate(b.x,b.y+Math.sin(r.time*3)*2);c.scale(b.v>0?1:-1,1);
    polygon(c,[[-26,0],[29,-3],[18,9],[-18,9]],cream);
    rect(c,-13,-15,24,14,red);rect(c,-9,-12,15,7,ink);rect(c,-4,-25,2,11,cream);
    circle(c,-3,-26,4,lit?green:gold);
    c.restore();
    rect(c,b.x-23,b.y+17,46,5,ink);rect(c,b.x-23,b.y+17,46*r.lock,5,green);
    for(let i=0;i<5;i++)circle(c,39+i*21,32,6,i<r.score?green:"#4f7282");
    text(c,r.message,320,39,cream,17);
    text(c,Math.ceil(r.remaining)+" s",604,38,gold,18,"right");
  }
  class Round{
    constructor(site,body,best,reward){
      this.site=site;this.alley=site===sites[0];this.best=best;this.reward=reward;
      const canvas=document.createElement("canvas");
      canvas.className="sunfish-game";canvas.width=640;canvas.height=320;
      canvas.setAttribute("aria-label",site.name);
      this.canvas=canvas;this.ctx=canvas.getContext?.("2d");
      this.line=document.createElement("p");this.line.className="sunfish-tally";
      this.tip=document.createElement("p");this.tip.className="sunfish-tip";
      body.append(canvas,this.line,this.tip);
      this.reset();
    }
    reset(){
      this.score=0;this.time=0;this.aim=320;this.done=false;this.started=false;
      this.canvas.dataset.phase="ready";
      if(this.alley){
        this.racks=[132,320,508];this.cans=[3,3,3];this.flying=[];
        this.left=4;this.power=0;this.charging=false;this.throwing=null;
        this.sweet=.47+Math.random()*.31;
        this.message="Clear all three stacks";
        this.tip.textContent="A / D to aim   ·   Hold Space and release in the mint band";
      }else{
        this.remaining=26;this.newBoat();this.message="Press Space to start the night watch";
        this.tip.textContent="Steer the light with A / D. Keep each boat lit until its bar fills.";
      }
      this.draw();
    }
    newBoat(){
      const side=this.score%2?1:-1;
      this.boat={x:320+side*(150+Math.random()*110),v:-side*(46+this.score*12),y:133+Math.random()*68};
      this.lock=0;
    }
    press(){
      if(this.done){this.reset();return;}
      if(this.alley){
        if(this.throwing||this.charging)return;
        this.charging=true;this.charge=0;
      }else this.message="Guide the skiff to shore";
      this.started=true;this.canvas.dataset.phase="playing";
    }
    release(){
      if(!this.charging)return;
      this.charging=false;this.left--;
      this.throwing={age:0,bias:(this.power-this.sweet)*182};
    }
    strike(){
      const bias=this.throwing.bias;
      this.throwing=null;
      const i=this.racks.findIndex((x,j)=>this.cans[j]&&Math.abs(this.aim-x)<40);
      const error=Math.abs(bias);
      const hit=i<0||error>54?0:Math.min(this.cans[i],error<=22.76&&Math.abs(this.aim-this.racks[i])<28?3:1);
      this.message=hit===3?"Clean sweep!":hit?"One down":i<0?"Wide of the stack":bias>0?"Too high":"Too low";
      for(let j=0;j<hit;j++){
        this.flying.push({x:this.racks[i],y:159,spin:0,vx:(j-1)*95,vy:-165-40*j});
      }
      if(hit){this.cans[i]-=hit;this.score+=hit;}
      this.sweet=.40+Math.random()*.43;this.power=0;
      if(!this.left||this.score===9)this.finish();
    }
    finish(){
      this.done=true;this.best=Math.max(this.score,this.best);
      this.canvas.dataset.phase="done";
      const pay=this.alley?this.score*9+(this.score===9?69:0):this.score*28+(this.score===5?85:0);
      this.reward(this.score,pay);
      this.message=(this.alley?"Cans down":"Boats home")+"  "+this.score+"   +$"+pay;
      this.tip.textContent="Space for another round   ·   Esc to leave";
    }
    step(dt,dir){
      if(this.done&&!this.flying?.length)return;
      this.time+=dt;
      if(this.alley){
        if(!this.throwing&&!this.done)this.aim=clamp(this.aim+dir*dt*294,44,596);
        if(this.charging){
          this.charge+=dt*1.06;this.power=1-Math.abs(this.charge%2-1);
        }
        if(this.throwing){
          this.throwing.age+=dt;
          if(this.throwing.age>=.46)this.strike();
        }
        for(const f of this.flying){
          f.vy+=dt*880;f.x+=f.vx*dt;f.y+=f.vy*dt;f.spin+=dt*(f.vx<0?-7:7);
        }
        if(this.flying.length)this.flying=this.flying.filter(f=>f.y<231);
      }else if(this.started){
        this.aim=clamp(this.aim+dir*dt*300,30,610);
        const b=this.boat;
        b.x+=b.v*dt;
        if(b.x<39||b.x>601){b.x=clamp(b.x,39,601);b.v*=-1;}
        const lit=Math.abs(this.aim-b.x)<39;
        this.lock=clamp(this.lock+dt*(lit?1.15:-.66),0,1);
        this.remaining=Math.max(0,this.remaining-dt);
        if(this.lock>=1){this.score++;if(this.score<5)this.newBoat();}
        if(!this.remaining||this.score===5)this.finish();
      }
      this.draw();
    }
    draw(){
      const line=(this.alley?"Cans  ":"Boats  ")+this.score+(this.alley?" / 9":" / 5")+"   ·   Best  "+this.best;
      if(this.line.textContent!==line)this.line.textContent=line;
      if(!this.ctx)return;
      if(this.alley)drawAlley(this.ctx,this);else drawLight(this.ctx,this);
    }
  }
  window.BaySunfish={road,sites,read,Round};
})();
