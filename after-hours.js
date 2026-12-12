/* After Hours. The first clock is the split. Take the left at the next
   junction and run to the pair of chequered flags on the cross street. */
(() => {
  "use strict";
  const crews={
    ocean:{name:"Lena’s Surf Club",spare:"SURF 14",finish:"Palm backstretch",paint:"#b26a37",style:0},
    luna:{name:"Mo’s Matinee",spare:"ROW 25",finish:"Studio row",paint:"#546778",style:1},
    port:{name:"Caro’s Dock Special",spare:"DOCK 39",finish:"Foundry straight",paint:"#41736a",style:2}
  };
  const key=id=>"pinks/"+id;
  const count=x=>Number.isSafeInteger(x)&&x>0?Math.min(x,10000000):0;
  function read(data){
    const b={rev:count(data?.rev),bonus:count(data?.bonus),duels:count(data?.duels),wins:count(data?.wins),records:{},held:{}};
    for(const id of Object.keys(crews)){
      const row=data?.records?.[id];
      if(row)b.records[id]={wins:count(row.wins),starts:count(row.starts),best:Number.isFinite(row.best)&&row.best>0&&row.best<=46?row.best:null};
      const hold=data?.held?.[id];
      if(hold&&typeof hold.key==="string"){
        const title=BayMotorBook.read({titles:{[hold.key]:hold.title}}).titles[hold.key];
        if(title&&!title.unit)b.held[id]={key:hold.key,title};
      }
    }
    return b;
  }
  function rep(save){
    let score=save.afterHours.bonus;
    for(const row of Object.values(save.green.cards)){
      score+=10*count(row.wins)+4*Math.max(0,count(row.runs)-count(row.wins)-count(row.faults));
    }
    return score;
  }
  const level=n=>n<10?"New face":n<25?"Contender":n<60?"Headliner":"Local legend";
  const next=n=>n<10?(10-n)+" to unlock Outlaw":n<25?(25-n)+" to unlock pink slips":n<60?(60-n)+" to Local legend":"All events open";
  const holder=(book,k)=>k&&(book.held.ocean?.key===k?"ocean":book.held.luna?.key===k?"luna":book.held.port?.key===k?"port":null);
  function lock(save,r,v){
    const b=save.afterHours,k=v.garageKey,t=save.motorBook.titles[k];
    if(!t||t.lost||t.unit||b.held[r.id]||holder(b,k))return false;
    BayMotorBook.record(t,v);
    b.held[r.id]={key:k,title:t};delete save.motorBook.titles[k];b.rev++;return true;
  }
  function release(save,id){
    const b=save.afterHours,h=b.held[id];if(!h)return false;
    h.title.rev=(h.title.rev||0)+1;
    save.motorBook.titles[h.key]=h.title;delete b.held[id];b.rev++;return true;
  }
  function prize(save,r){
    const k=key(r.id);
    if(save.motorBook.titles[k]||holder(save.afterHours,k))return;
    save.motorBook.titles[k]={name:crews[r.id].name,plate:r.plate,rev:1};
    save.upgrades[k]={engine:true,tires:true};
    save.afterHours.rev++;
  }
  function pin(r){return {...r.grid,name:r.driver+" · "+r.street,kind:"green-start"};}
  function start(a,mode,bonus){
    const r=a.s.route;
    a.stakes={mode,bonus,stage:0,purse:r.pay*3+(bonus?75:0),corner:{...BayOnGreen.roadPoint(r,2.5,74),name:"Turn left",kind:"race-gate"},
      finish:{...BayOnGreen.roadPoint(r,-47,74.5),yaw:r.yaw-Math.PI/2,name:crews[r.id].finish,kind:"race-gate"}};
    a.tune=mode==="pinks"?1.21:1.10;
  }
  function extend(a){
    const r=a.s.route,q=BayOnGreen.relative(r,a.p);
    a.stakes.stage=1;a.stakes.prev=q;a.finished=false;a.extension=true;
  }
  // Both cars use the same traffic system up to the first clock. The rival
  // then follows the existing rounded left turn on the homeward racing line.
  function run(a,dt){
    const r=a.s.route,x=a.stakes,q=BayOnGreen.relative(r,a.p);
    const prev=x.prev;
    x.prev=q;a.clock+=dt;
    if(x.stage===1&&q.z>64&&q.z<83&&Math.abs(q.x)<10)x.stage=2;
    if(x.stage===2&&q.x<-9&&q.x>-30&&Math.abs(q.z-72)<9)x.stage=3;
    const tip=q.x+Math.sin(a.p.yaw-r.yaw)*bayCarLayout(a.p.kind).halfLength;
    const prevTip=prev.x+Math.sin(a.p.yaw-r.yaw)*bayCarLayout(a.p.kind).halfLength;
    if(x.stage===3&&prevTip> -47&&tip<=-47&&Math.abs(q.z-72)<7.4&&Math.sin(a.p.yaw-r.yaw)<-.60){
      a.clock-=dt*(tip+47)/(tip-prevTip);a.finished=true;
      return x.rival!=null&&x.rival<a.clock?"second":"first";
    }
    if(a.clock>45||q.z<r.finish-11||q.z>95||q.x>22||q.x< -56||
       q.x< -11&&Math.abs(q.z-72)>15||x.rival&&a.clock>x.rival+8)return "cancel";
  }
  function pace(a){
    const r=a.s.route,v=a.s.v,x=a.stakes,q=BayOnGreen.relative(r,v);
    const nose=q.x+Math.sin(v.yaw-r.yaw)*bayCarLayout(v.kind).halfLength;
    if(nose<=-47&&x.rival==null)x.rival=a.clock;
    if(q.z>=r.finish-10&&q.x> -48){
      v.pace=q.x< -9?Math.min(r.pace,12+(-q.x-9)*.85):Math.min(r.pace,10+Math.max(0,65-q.z)*.85);
    }
  }
  const progress=q=>q.z<66?q.z:74-Math.min(0,q.x);
  function hud(a){
    const x=a.stakes,r=a.s.route,p=BayOnGreen.relative(r,a.p),v=BayOnGreen.relative(r,a.s.v);
    const ahead=progress(p)>=progress(v)&&x.rival==null;
    return {place:ahead?"1 / 2":"2 / 2",target:x.stage>=2?x.finish:x.corner,
      direction:x.stage===0?"Pass the clock, then take the first left":x.stage===1?"Brake · Turn left at the junction":"Straight through the flags"};
  }
  function flags(list,model,q,ground){
    model("after-hours/flag",g=>{
      g.box(0,1.51,0,.09,3.02,.09,"#e4ab61");
      g.box(0,.38,0,.29,.76,.29,"#b84242");
      for(let y=0;y<3;y++)for(let x=0;x<6;x++)
        g.box(.135+.27*x,2.88-.27*y,0,.27,.27,.05,(x+y)%2?"#171f26":"#fff0cc");
    });
    for(const side of [-1,1]){
      const p=BayDriving.world(q,side*7.1-2.5,0);
      list.push(["after-hours/flag",p.x,ground(p.x,p.z),p.z,q.yaw+(side>0?Math.PI:0)]);
    }
  }
  window.BayAfterHours={crews,key,read,rep,level,next,holder,lock,release,prize,pin,start,extend,run,pace,hud,flags};
})();
