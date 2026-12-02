/* Dalia's relief boat takes the lead line back over the island channel. */
(() => {
  "use strict";
  const title="The Sounding Book",berth=BayAnnexLaunch.berth;
  const marks=[
    {id:"pilings",name:"Old Pile",x:268,z:-90,depth:2.4,bottom:"silt",radio:"Two point four. Black silt on the lead. That's where the old pilings used to stand."},
    {id:"splice",name:"Cable Splice",x:294,z:-61,depth:4.8,bottom:"shell",radio:"Four point eight. See that bit of shell? My father used to get the same on his line here."},
    {id:"bell",name:"Red No. 6",x:348,z:-6,depth:7.2,bottom:"gravel",radio:"Seven point two. Gravel. That's the last blank in the book. Take us home."}
  ];
  const markRadius=6.5,berthRadius=3.25,workingSpeed=1.25,holdTime=1.4;
  function fileRank(stage){
    if(stage==="public"||stage==="private")return 3;
    return stage==="letter"?2:stage==="desk"?1:0;
  }
  const launchYaw=Math.atan2(marks[0].x-berth.x,marks[0].z-berth.z);
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const validNumber=(value,min,max)=>Number.isFinite(value)?clamp(value,min,max):0;
  function read(raw){
    if(!raw||!Array.isArray(raw.readings))return null;
    const readings=[];
    for(const mark of marks){
      if(raw.readings[readings.length]!==mark.id)break;
      readings.push(mark.id);
    }
    const water=Number.isFinite(raw.x)&&Number.isFinite(raw.z)&&Number.isFinite(raw.yaw)&&BayMarina.fits(raw.x,raw.z,raw.yaw);
    const yaw=water?Math.atan2(Math.sin(raw.yaw),Math.cos(raw.yaw)):launchYaw;
    const speed=water?validNumber(raw.speed,-5,32):0;
    return {x:water?raw.x:berth.x,z:water?raw.z:berth.z,yaw,speed,
      vx:water&&Number.isFinite(raw.vx)?clamp(raw.vx,-32,32):Math.sin(yaw)*speed,
      vz:water&&Number.isFinite(raw.vz)?clamp(raw.vz,-32,32):Math.cos(yaw)*speed,readings};
  }
  class Session{
    constructor(boat,raw){
      const data=read(raw)||{x:berth.x,z:berth.z,yaw:launchYaw,speed:0,vx:0,vz:0,readings:[]};
      const {readings,...pose}=data;
      this.boat=boat;this.readings=readings;this.done=false;this.hold=0;
      Object.assign(boat,pose,{dock:null,steer:0,yawRate:0,trim:0,throttle:0});
      boat.wake.length=0;
    }
    get count(){return this.readings.length;}
    target(){return marks[this.count]||berth;}
    snapshot(){
      const {x,z,yaw,speed,vx,vz}=this.boat;
      return {x,z,yaw,speed,vx,vz,readings:this.readings.slice()};
    }
    inRange(){
      const target=this.target();
      return Math.hypot(this.boat.x-target.x,this.boat.z-target.z)<=(target===berth?berthRadius:markRadius);
    }
    prompt(){
      const target=this.target(),home=target===berth;
      if(this.done)return ["","Sounding book filed at Marlin Pier"];
      if(!this.inRange())return ["WASD",home?"Return to Dalia's berth at Marlin Pier":"Steer to "+target.name+" · sounding "+(this.count+1)+" of 3"];
      if(Math.hypot(this.boat.vx,this.boat.vz)>workingSpeed)return ["S",home?"Slow alongside the landing":"Slow beside "+target.name+" to lower the line"];
      return ["F",(home?"Hold to tie up":"Hold to take sounding")+(this.hold?" · "+Math.floor(100*this.hold/holdTime)+"%":"")];
    }
    step(dt,t,input){
      if(this.done||!Number.isFinite(dt)||dt<=0)return null;
      const boat=this.boat,delta=Math.min(dt,.25),substeps=Math.ceil(delta*30);
      const stepTime=delta/substeps;
      for(let i=0;i<substeps;i++){
        BayMarina.helm(boat,stepTime,input.gas,input.back,input.steer,false,t-delta+(i+1)*stepTime);
        if(!input.line||!this.inRange()||Math.hypot(boat.vx,boat.vz)>workingSpeed){this.hold=0;continue;}
        this.hold+=stepTime;
        if(this.hold+1e-8<holdTime)continue;
        const mark=this.target();this.hold=0;
        if(mark!==berth){
          this.readings.push(mark.id);
          return {kind:"reading",mark,radio:mark.radio};
        }
        this.done=true;
        Object.assign(boat,berth,{speed:0,vx:0,vz:0,yawRate:0,steer:0,throttle:0});
        return {kind:"tied",mark:berth,radio:"Hand me the book. Next crew gets to leave on figures we took ourselves."};
      }
      return null;
    }
  }
  window.BayIslandSoundings={title,marks,berth,markRadius,berthRadius,workingSpeed,holdTime,fileRank,read,Session};
})();
