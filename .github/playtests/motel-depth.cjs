module.exports=async function probe({js,waitFor}){
  const pixels=require("./street-pixels.cjs"),scenery=require("./scenery-indices.cjs");
  await js(`(()=>{const q=recQA,v=q.view,original=v.begin,draw=v.draw;
    q.sceneryShot=new Map();q.fixedFrames=0;Object.assign(q.hero,{x:134.84,z:-.58});
    v.begin=function(...args){if(!args[5]){args[0]={...args[0],x:130.24450508,y:3.38426878,z:-4.91093276,yaw:.87802248485,pitch:-.18143536349};q.fixedFrames++;}return original.apply(this,args);};
    v.draw=function(name,...args){if(this.models.get(name)?.worldSections&&!this.casting&&!this.effectPass&&!args[7]&&!args[9]&&!args.slice(0,6).some(Boolean))q.sceneryShot.set(name,[name,...args]);return draw.call(this,name,...args);};
  })()`);
  await waitFor("recQA.fixedFrames>=12");
  const result=await js(`(()=>{const v=recQA.view,rows=[...recQA.sceneryShot.values()],test=${scenery.toString()},pixels=${pixels.toString()};
    const report={};function sample(tag){
      const p=test(v,rows,recQA,pixels);report[tag]={names:p.draws,camera:p.camera,isolated:p.isolated,pixels:p.pixels,counts:p.counts};}
    sample('original');
    const threshold=rule=>{for(const [name] of rows){const l=v.models.get(name).cityList;if(!l)continue;
      for(const part of l.parts){part.originalBox??=part.box;part.box=part.originalBox&&rule(part,name);}
      l.states.fill(-2);
    }};
    threshold(()=>false);sample('keepAllSceneryFaces');
    threshold(p=>Math.min(p.bounds.hw,p.bounds.hh,p.bounds.hd)>.25);sample('keepThin');
    threshold(()=>true);
    for(const row of rows){const p=test(v,[row],recQA,pixels);report[row[0]]={isolated:p.isolated,pixels:p.pixels};}
    return report;})()`);
  console.log("PERF recorded scenery",JSON.stringify(result)); 
  console.log("PASS captured the live geometry and camera from the failing scene.");
};
