/* The late show in the old shoe outlet. Coordinates in the shop are in metres. */
(() => {
  "use strict";
  const door={x:87.4,z:-89,yaw:-Math.PI/2,name:"Hot Heels · Live Revue",kind:"shoe-shop"};
  const barber={x:87.4,z:-94.2,yaw:-Math.PI/2,name:"Sol’s Barber Shop",kind:"barber"};
  const cuts=["House cut","High top","Copper curls"];
  function haircut(list,model,mesh,actor,cut){
    if(!cut||!mesh?.head)return;
    const key="sols/cut"+cut;
    model(key,g=>{
      if(cut===1){g.box(0,.055,-.015,.285,.15,.26,"#3c3032");g.box(0,.135,-.02,.26,.035,.235,"#4d3c39");}
      else for(let i=0;i<9;i++){const a=i*Math.PI*2/9;g.cyl(.12*Math.cos(a),.055,-.025+.1*Math.sin(a),.066,.083,.13,7,i%2?"#a75b39":"#81472e");}
    });
    const h=mesh.head.map([0,1.80,-.005],[]),p=BayDriving.world(actor,h[0],h[2]);
    list.push([key,p.x,actor.y+h[1],p.z,actor.yaw]);
  }
  const poles=[-2.6,0,2.6],uppers=["#e85a59","#e3bd64","#57aaba"];
  function clear(x,z,r){return Math.abs(x)<4.7-r&&z> -4.4+r&&z<1.45-r;}
  function position(i,t){
    const beat=t*Math.PI*.92+i*2.2,step=Math.sin(beat*.5+i);
    const turn=i===2?beat+.34*Math.sin(beat*2):i===1?-beat*.78:beat;
    return {x:poles[i]+Math.sin(turn)*.48,z:3+Math.cos(turn)*.48,
      y:(i===1?.90:1.36)+(i===1?.38:.53)*step,yaw:turn+Math.PI/2,pitch:(i===1?.20:.32)*Math.sin(beat*2)};
  }
  function install(model){
    model("heels/shop",g=>{
      g.box(0,-.08,.3,10,.16,10,"#533e49");
      g.box(0,2.15,5.23,10,4.3,.18,"#703748");
      g.box(0,2.15,-4.58,10,4.3,.18,"#4d3a47");
      for(const x of [-4.9,4.9])g.box(x,2.15,.3,.18,4.3,10,"#463341");
      g.box(0,4.36,.3,10,.20,10,"#362c39");
      g.box(0,.17,3.33,9.65,.34,3.5,"#92585e");
      g.box(0,.25,1.56,9.65,.05,.05,"#ffb679");
      g.box(0,.012,-1.42,2.5,.02,5.8,"#7c394c");
      for(const x of [-1.16,1.16])g.box(x,.026,-1.43,.04,.014,5.8,"#c18f70");
      for(let j=-8;j<=8;j++)g.cyl(j*.52,.19,1.53,.042,.042,.055,6,"#ffd091");
      for(const x of [-3.95,3.95]){
        g.box(x,.37,-1.0,.59,.19,1.51,"#a06365");
        for(const z of [-1.54,-.46])g.box(x,.17,z,.41,.31,.09,"#9a856d");
      }
      for(let i=-8;i<=8;i++)g.box(i*.55,2.26,5.03,.29,3.9,.18,i%2?"#813c52":"#a95567");
      for(const x of poles){
        // Three swagged hems hang between the brass finials.
        for(let j=-3;j<=3;j++){
          const y=3.86+.38*(j*j/9);
          g.box(x+j*.37,y+.21,4.87,.40,.46,.09,"#582f40");
          g.box(x+j*.37,y-.022,4.81,.38,.034,.06,"#d2a16f");
        }
        g.cyl(x,.40,3,.87,.87,.12,16,"#bd8c68");
        g.cyl(x,2.36,3,.045,.045,3.96,8,"#f9d595");
        g.cyl(x,4.07,3,.33,.15,.22,12,"#e5af6f");
      }
      // Racks of cardboard boxes line the entrance, right down to the size tabs.
      for(const side of [-1,1])for(const y of [.65,1.27,1.89]){
        g.box(side*4.70,y,-1.4,.45,.08,3.1,"#b48c77");
        for(let i=0;i<4;i++){
          const z=-2.48+i*.7;g.box(side*4.61,y+.22,z,.42,.34,.59,i%2?"#ae745e":"#c39571");
          g.box(side*4.385,y+.23,z,.014,.13,.22,"#f2dfb8");
        }
      }
      g.box(0,1.1,-4.42,1.4,2.2,.07,"#935f58");
      g.box(.49,1,-4.35,.20,.06,.09,"#e9c184");
    });
    for(const [i,shirt] of uppers.entries()){
      const name="heels/performer"+i,skin=["#ae785b","#815444","#c38d71"][i],cloth=["#544c68","#3b5c67","#66526a"][i];
      model(name+"/body",g=>{
        g.cyl(0,1.21,0,.23,.18,.57,8,shirt);g.box(-.085,1.30,.175,.14,.04,.036,"#f8d89f");
        g.cyl(0,1.64,0,.157,.13,.31,8,skin);g.cyl(0,1.80,-.02,.168,.16,.12,8,cloth);
        g.cyl(0,1.86,-.02,i===1?.22:.155,.12,i===2?.14:.07,9,cloth);
        g.cyl(0,.99,0,.193,.19,.13,8,cloth);g.box(0,1.025,.161,.065,.055,.035,"#eacd92");
      });
      model(name+"/sleeve",g=>g.pole([0,0,0],[0,-.28,0],.075,shirt,7));
      model(name+"/hand",g=>{g.pole([0,0,0],[0,-.25,0],.049,skin,7);g.box(0,-.255,0,.086,.09,.06,skin);});
      model(name+"/leg",g=>g.pole([0,0,0],[0,-.43,0],.088,cloth,7));
      model(name+"/shin",g=>{g.pole([0,0,0],[0,-.39,0],.069,cloth,7);g.box(0,-.39,.064,.145,.095,.255,"#efe3c3");});
    }
  }
  function occupants(room,t){
    room.actors??=poles.map((_,i)=>({role:"local",style:i,streetPost:true}));
    room.actors.forEach((actor,i)=>{if(!actor.down)Object.assign(actor,position(i,t),{y:.33});});return room.actors;
  }
  function dancer(view,i,t,p){
    const name="heels/performer"+i,beat=p.down?i:t*3.1+i*2.09;
    const sway=Math.sin(beat),bob=.027*(1-Math.cos(beat*2)),base=p.down?.55:.33+bob;
    const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
    const put=(part,x,y,z,pitch=0,roll=0)=>{
      if(p.down){const h=y;y=-z;z=h;pitch+=Math.PI/2;}
      view.draw(name+"/"+part,p.x+x*cs+z*sn,base+y,p.z+z*cs-x*sn,p.yaw,pitch,roll);
    };
    put("body",0,0,0,0,.045*sway);
    for(const s of [-1,1]){
      const swing=s*Math.sin(beat)*.36,arm=.64+s*.4*sway,spread=s*(.48+.29*Math.cos(beat+.6));
      put("leg",s*.105,.91,0,swing);
      put("shin",s*.105,.91-.43*Math.cos(swing),-.43*Math.sin(swing),-.50*Math.max(0,-s*sway));
      put("sleeve",s*.197,1.44,0,arm,spread);
      put("hand",s*.197+.28*Math.sin(spread),1.44-.28*Math.cos(arm)*Math.cos(spread),-.28*Math.sin(arm),arm-1.08,spread+s*.12);
    }
  }
  function draw(view,model,t,room={}){install(model);view.draw("heels/shop");occupants(room,t).forEach((a,i)=>dancer(view,i,t,a));}
  function map(c,r,t){
    const w=c.canvas.width,h=c.canvas.height,scale=Math.min(w/12,h/11);
    c.fillStyle="#342b34";c.fillRect(0,0,w,h);c.save();c.translate(w/2,h/2);c.scale(scale,-scale);
    c.fillStyle="#784b51";c.fillRect(-4.8,-4.5,9.6,9.7);c.fillStyle="#ae6b70";c.fillRect(-4.8,1.55,9.6,3.55);
    for(let i=0;i<3;i++){
      const p=occupants(r,t)[i];c.fillStyle="#dfb378";c.beginPath();c.arc(poles[i],3,.82,0,Math.PI*2);c.fill();
      c.save();c.translate(p.x,p.z);c.rotate(-p.yaw);
      const swing=p.down?0:Math.sin(t*3.1+i*2.09);if(p.down)c.scale(1,2.6);
      c.strokeStyle=uppers[i];c.lineWidth=.14;c.beginPath();c.moveTo(-.44,-.1+swing*.18);c.lineTo(-.16,.02);c.lineTo(.16,.02);c.lineTo(.44,-.1-swing*.18);c.stroke();
      c.fillStyle=uppers[i];c.beginPath();c.ellipse(0,0,.245,.164,0,0,2*Math.PI);c.fill();
      c.fillStyle=["#684c47","#514548","#77584e"][i];c.beginPath();c.arc(0,.026,.143,0,2*Math.PI);c.fill();
      c.restore();
    }
    c.fillStyle="#aef0d7";c.beginPath();c.arc(r.x,r.z,.24,0,Math.PI*2);c.fill();c.restore();
  }
  // Scott Joplin, Maple Leaf Rag. U.S. Marine Band, 1906. Public-domain recording.
  const records=[
    {name:"Funkorama",artist:"Kevin MacLeod",file:"funkorama.mp3",duration:201.456},
    {name:"Funky Chunk",artist:"Kevin MacLeod",file:"funky-chunk.mp3",duration:239.020},
    {name:"Maple Leaf Rag",artist:"U.S. Marine Band, 1906",file:"maple-leaf-1906.ogg",duration:114.835}
  ];
  const duration=records.reduce((sum,track)=>sum+track.duration,0),prefix="sundownBay.glovebox.v1.";
  function advance(head,seconds){
    head.offset=(head.offset+seconds)%duration;
    while(head.offset>=records[head.index].duration){
      head.offset-=records[head.index].duration;head.index=(head.index+1)%records.length;
    }
  }
  class Decks{
    constructor(){
      this.clock=0;this.last=null;this.active=new Set();this.heads=new WeakMap();
      this.club={index:0,offset:0,at:0};
    }
    tick(now,running){
      if(this.last!==null&&running)this.clock+=Math.max(0,(now-this.last)/1000);
      this.last=running?now:null;
    }
    floor(){
      advance(this.club,this.clock-this.club.at);this.club.at=this.clock;return this.club;
    }
    forCar(v){
      let head=this.heads.get(v);
      if(!head||head.key!==v.garageKey){
        this.active.delete(v);
        let saved=null;
        if(v.garageKey)try{saved=JSON.parse(localStorage.getItem(prefix+v.garageKey));}catch{}
        const index=Number.isInteger(saved?.index)&&records[saved.index]?saved.index:0;
        const offset=Number.isFinite(saved?.offset)&&saved.offset>=0&&saved.offset<records[index].duration?saved.offset:0;
        const station=["sol","marea","breaker","off"].includes(saved?.station)?saved.station:null;
        head={key:v.garageKey,index,offset,station,at:this.clock,cue:0};
        this.heads.set(v,head);if(station)this.active.add(v);
      }
      if(head.station)advance(head,this.clock-head.at);
      head.at=this.clock;v.archiveRecord=head.station;v.recordIndex=head.index;
      return head;
    }
    write(v){
      const {key,index,offset,station}=this.forCar(v);
      if(key)try{localStorage.setItem(prefix+key,JSON.stringify({index,offset,station}));}catch{}
    }
    change(v,station,index){
      const head=this.forCar(v);
      if(index!==undefined){head.index=index;head.offset=0;head.cue++;}
      head.station=station;
      if(station)this.active.add(v);else this.active.delete(v);
      this.write(v);return head;
    }
    checkpoint(){for(const v of this.active)this.write(v);}
    reload(key,cars){
      if(key!==null&&!key?.startsWith(prefix))return;
      for(const v of cars){
        if(key!==null&&prefix+v.garageKey!==key)continue;
        this.heads.delete(v);this.forCar(v);
      }
    }
    nearest(listener){
      let nearest=null,range=34;
      for(const v of this.active){
        if(!v.upgrades?.subwoofer||v.wrecked)continue;
        const d=Math.hypot(v.x-listener.x,v.z-listener.z);
        if(d<range){range=d;nearest=v;}
      }
      return nearest?{vehicle:nearest,gain:(1-range/34)**2}:null;
    }
  }
  let record=null,source=null,index=-1,cue=0,boost=false,tone=null,deck=null,seek=0;
  function align(){
    if(source&&record.readyState>=1&&Math.abs(record.currentTime-seek)>.03)record.currentTime=seek;
  }
  function music(head,sub=false,distanceGain=1){
    if(!head){if(source){source=null;record.pause();}return;}
    if(!record){
      record=new Audio();record.preload="none";record.volume=.30;
      record.addEventListener("loadedmetadata",align);
      record.addEventListener("playing",align);
    }
    if(sub!==boost){
      boost=sub;
      if(boost&&!tone&&typeof AudioContext!=="undefined"){
        try{deck=new AudioContext();const src=deck.createMediaElementSource(record);tone=deck.createBiquadFilter();
          tone.type="lowshelf";tone.frequency.value=135;src.connect(tone);tone.connect(deck.destination);
        }catch{tone=null;}
      }
      if(tone)tone.gain.value=boost?7:0;
    }
    const volume=(boost?.43:.30)*distanceGain;
    if(Math.abs(record.volume-volume)>.005)record.volume=volume;
    seek=head.offset;
    if(source===head&&index===head.index&&cue===head.cue){
      if(record.readyState>=2&&!record.seeking&&Math.abs(record.currentTime-seek)>.4)align();
      return;
    }
    source=head;cue=head.cue;
    if(index!==head.index){index=head.index;record.src=records[index].file;}
    align();if(deck?.state==="suspended")deck.resume().catch(()=>{});
    record.play().catch(()=>{});
  }
  window.BayHotHeels={door,clear,draw,map,position,occupants,music,records,Decks,barber,cuts,haircut};
})();
