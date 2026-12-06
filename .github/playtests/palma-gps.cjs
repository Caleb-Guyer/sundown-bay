const assert=require("node:assert/strict");

// Read the same radar canvas the driver sees and project samples using this frame's heading.
function inspectRoute(){
  const radar=q.radar,points=radar.route.points,canvas=document.querySelector("#mini");
  const {width:w,height:h}=canvas,pixels=canvas.getContext("2d").getImageData(0,0,w,h).data;
  const cos=Math.cos(radar.rotation||0),sin=Math.sin(radar.rotation||0);
  let seen=0,purple=0,offRoad=null;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z));
    for(let j=1;j<=steps;j++){
      const x=a.x+(b.x-a.x)*j/steps,z=a.z+(b.z-a.z)*j/steps;
      if(!BayMotorPark.surface(x,z,.25))offRoad??={x,z,segment:i};
      const dx=(x-radar.cx)*radar.scale,dy=(radar.cz-z)*radar.scale;
      const sx=Math.round(w/2+cos*dx+sin*dy),sy=Math.round(h/2-sin*dx+cos*dy);
      if(Math.hypot(sx-w/2,sy-h/2)>Math.min(w,h)*.44||
          Math.hypot(x-radar.player.x,z-radar.player.z)<7||Math.hypot(x-radar.target.x,z-radar.target.z)<5)continue;
      seen++;
      let painted=false;
      for(let my=sy-2;my<=sy+2&&!painted;my++)for(let mx=sx-2;mx<=sx+2;mx++){
        const k=(my*w+mx)*4;
        if(pixels[k]===202&&pixels[k+1]===155&&pixels[k+2]===255){painted=true;break;}
      }
      if(painted)purple++;
    }
  }
  return {seen,purple,offRoad,points:points.length,turn:radar.route.turn};
}

module.exports=function palmaGPS({js,key,tap,send,verify,snap}){
  async function checkRoute(id,gate=0){
    const end=gate?`BayMotorPark.byId("${id}").points[${gate}]`:`BayMotorPark.byId("${id}").start`;
    await verify(`(()=>{const radar=q.radar,line=radar?.route?.points,goal=${end},v=q.parkCar;
      return radar?.streetCar===v&&line?.length>=2&&Math.hypot(line[0].x-v.x,line[0].z-v.z)<2&&
        Math.hypot(radar.target.x-goal.x,radar.target.z-goal.z)<.2&&
        Math.hypot(line.at(-1).x-goal.x,line.at(-1).z-goal.z)<.2;})()`);
    const sample="("+inspectRoute+")()";
    const report=await js(sample);
    assert(!report.offRoad,id+" GPS crosses grass: "+JSON.stringify(report));
    // A moving car marker can briefly cover the purple stroke on the shortest clay leg.
    await verify(`(()=>{const r=${sample};return !r.offRoad&&r.seen>=4&&r.purple>=3&&r.purple>=r.seen*.35;})()`,4500);
  }
  async function missTurn(){
    await checkRoute("club");
    const original=await js("q.radar.route.meters");
    await key("keyDown","KeyW");
    try{await verify("q.parkCar.x<52",15000);}finally{await key("keyUp","KeyW");}
    await js("BayDriving.settle(q.parkCar);true");
    await checkRoute("club");
    assert(await js("q.radar.route.meters>"+(original+4)),"Missing the fork adds a return leg to the grid");
    await snap("palma-gps-wrong-turn");
    console.log("PASS the paved grid stayed marked after taking the dirt access road, with the return route visible on the minimap.");
  }
  async function clayPin(){
    await js(`{const p=BayMotorPark.byId("clay").points[5];BayDriving.settle(q.parkCar);
      Object.assign(q.parkCar,{x:p.x,z:p.z,yaw:Math.PI/3});}`);
    await tap("KeyM");await verify("!!document.querySelector('.atlas-county')");
    await js(`{const select=document.querySelector(".atlas-county");select.value="palma-paddock";
      select.dispatchEvent(new Event("change"));}`);
    await verify("document.querySelector('.atlas-location').textContent.includes('Palma Motor Park')");
    const point=await js(`(()=>{const rect=document.querySelector(".pause-canvas").getBoundingClientRect();
      const scale=Math.min(rect.width/555,rect.height/425),start=BayMotorPark.byId("clay").start,center=BayMotorPark.paddock;
      return {x:rect.left+rect.width/2+(start.x-center.x)*scale,y:rect.top+rect.height/2-(start.z-center.z)*scale};})()`);
    for(const type of ["mousePressed","mouseReleased"])await send("Input.dispatchMouseEvent",{type,...point,button:"left",buttons:type==="mousePressed"?1:0,clickCount:1});
    await verify("JSON.parse(localStorage.getItem('sundownBay.v1')).civic.nav?.id==='clay'");
    await tap("KeyM");await checkRoute("clay");await snap("palma-gps-clay-grid");
  }
  async function crossGate(id){
    await verify("document.querySelector('#objectiveText').textContent.includes('Gate 1/')");
    await checkRoute(id,1);
    const held=new Set(),deadline=Date.now()+22000;
    try{
      while(Date.now()<deadline){
        if(await js("document.querySelector('#objectiveText').textContent.includes('Gate 2/')"))break;
        const desired=await js(`(()=>{const v=q.parkCar,n=BayMotorPark.byId("${id}").points[1],p=BayDriving.local(v,n.x,n.z);
          const turn=Math.atan2(p.x,p.z)-.13*(v.yawRate||0);
          return [v.speed<9?"KeyW":"",turn>.04?"KeyD":turn<-.04?"KeyA":""].filter(Boolean);})()`);
        for(const code of held)if(!desired.includes(code)){await key("keyUp",code);held.delete(code);}
        for(const code of desired)if(!held.has(code)){await key("keyDown",code);held.add(code);}
        await new Promise(resolve=>setTimeout(resolve,65));
      }
    }finally{for(const code of held)await key("keyUp",code);}
    await verify("document.querySelector('#objectiveText').textContent.includes('Gate 2/')");
    await checkRoute(id,2);await snap("palma-gps-"+id+"-gate");
    console.log("PASS",id,"radar route followed the track to both gates after the player crossed the first checkpoint.");
  }
  return {missTurn,clayPin,crossGate};
};
