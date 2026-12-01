/* Public pontoons east of the mail float. Each flying-club aircraft has its own berth. */
(() => {
  "use strict";
  const gates=[{z:-2,name:"Coral 7"},{z:12,name:"Bluebird 9"}];
  const terminal={x:217,z:-13.4,id:"marlin",name:"Marlin Seaplane Airport",kind:"air-dock"};
  class ClubPlane extends BayPelicanAir.Line{
    constructor(gate){
      super(BayPelicanAir.read(null));this.callsign=gate.name;
      this.home={...BayPelicanAir.site("marlin"),name:"Marlin Field · "+gate.name,
        berth:{x:221.4,z:gate.z,yaw:Math.PI/2},exit:{x:217.2,y:.40,z:gate.z,yaw:Math.PI/2}};
      Object.assign(this.plane,this.home.berth);
    }
    get dock(){return this.home;}
    get target(){return this.home;}
    controls(){return false;}
    berthNear(){return !this.plane.airborne&&Math.abs(this.plane.speed)<3.15&&Math.hypot(this.plane.x-this.home.berth.x,this.plane.z-this.home.berth.z)<5.2?this.home:null;}
  }
  function apron(list,model,see,t,lines,active){
    if(see(terminal,165)){
      model("marlin-field/pier",g=>{
        g.box(0,.33,0,28,.30,3.10,"#ad9274");
        for(let x=-13;x<=13;x+=2){g.box(x,.493,0,.035,.015,3.04,"#856e5b");if(x%4===-1||x%4===3)g.box(x,-.12,-1.35,.25,1.12,.24,"#6e6558");}
        for(const x of [-4,10]){g.box(x,.51,-.6,1.1,.035,.23,"#f7c169");g.box(x,.51,.9,1.1,.035,.23,"#f7c169");}
      });
      model("marlin-field/hangar",g=>{
        g.box(0,1.54,0,7.5,3.08,5.2,"#a9b4a1");g.box(0,3.23,0,8.2,.34,5.8,"#427b79");
        g.box(0,1.28,2.64,5.7,2.54,.08,"#465b60");
        for(let i=-2;i<=2;i++)g.box(i*1.06,2.14,2.69,.86,.56,.06,"#a8cbc2");
        g.box(-2.8,.74,2.78,.69,1.48,.08,"#dba377");g.box(3.1,4.1,0,.08,2,.08,"#655d56");
      });
      model("marlin-field/sock",g=>{for(let j=0;j<5;j++)g.box(0,-j*.055,j*.22,.33-j*.045,.34-j*.041,.23,j%2?"#ede3c8":"#dc7455");});
      model("marlin-field/buoy",g=>{g.cyl(0,.12,0,.36,.24,.44,8,"#e8b14d");g.box(0,.51,0,.10,.46,.10,"#ece5c4");});
      list.push(["marlin-field/pier",216,-.10,1.8,-Math.PI/2],["marlin-field/hangar",201,.15,-24,0],
        ["marlin-field/sock",204.1,5.15,-24,.52+.32*Math.sin(t*.48)]);
      for(const z of [-5,13])for(const x of [267,290,313,336])list.push(["marlin-field/buoy",x,0,z,0]);
    }
    for(const line of lines){
      const p=line.plane;
      if(!see(p,120))continue;
      const close=see(p,38),trim=line.callsign==="Coral 7"?"#ce735d":line.callsign?"#487ba6":"#488276";
      if(line!==active&&!close){
        const id="marlin-field/distant/"+trim;
        model(id,g=>{
          g.box(0,1.72,0,1.24,1.1,4.1,"#e4dbc3");g.box(0,2.5,.7,1.16,.54,1.24,"#617775");
          g.box(0,2.73,.35,8.1,.15,1.48,trim);g.box(0,1.94,-2.76,.47,.52,2,"#e4dbc3");
          g.box(0,2.25,-3.48,2.9,.13,.74,trim);g.box(0,2.55,-3.5,.13,1.02,.8,trim);
          for(const x of [-.99,.99])g.box(x,.26,.02,.43,.39,4.28,"#938e7f");
        });
        list.push([id,p.x,p.y||0,p.z,p.yaw,p.pitch||0,-(p.bank||0)]);continue;
      }
      if(line!==active)BayFloatplaneArt.world(list,p,t,{near:true,pilot:false,guest:false,onWater:!p.airborne});
      if(line.callsign&&close&&!line.inside){
        const id="marlin-field/wingtips/"+trim;
        model(id,g=>{for(const x of [-3.68,3.68])g.box(x,2.83,.25,.57,.12,1.12,trim);});
        list.push([id,p.x,p.y||0,p.z,p.yaw,p.pitch||0,-(p.bank||0)]);
      }
    }
  }
  function horizon(view,model){
    model("marlin-field/horizon",g=>{
      // Extend the coast below the playable terrain. The visible edge meanders around the bay.
      for(let z=-1200;z<1200;z+=80){
        const edge=k=>200+22*Math.sin(k*.006)+12*Math.cos(k*.014);
        const a=edge(z),b=edge(z+80);
        g.quad([-1400,-2.2,z],[-1400,-2.2,z+80],[b,-2.2,z+80],[a,-2.2,z],"#9da88b");
        g.quad([a,-2.2,z],[b,-2.2,z+80],[b+5,-2.2,z+80],[a+5,-2.2,z],"#d6bd97");
        g.quad([a+5,-2.2,z],[b+5,-2.2,z+80],[1500,-2.2,z+80],[1500,-2.2,z],"#448e95");
      }
    });
    view.draw("marlin-field/horizon");
  }
  window.BayMarlinField={gates,terminal,ClubPlane,apron,horizon};
})();
