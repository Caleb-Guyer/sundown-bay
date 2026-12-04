const assert=require("node:assert/strict");
const comparePixels=require("./street-pixels.cjs");

module.exports=async function motelScenery(js,waitFor){
  const dock="gull-dock-key-far";
  await js(`(()=>{
    const v=recQA.view,subject=recQA.map.streetCar,begin=v.begin,draw=v.draw;
    const position={x:subject.x,z:subject.z};
    Object.assign(subject,{x:134.84,z:-.58});
    recQA.boardFrames=0;recQA.dockDraw=null;
    v.begin=function(...args){
      if(!args[5]){
        args[0]={...args[0],x:130.24450508,y:3.38426878,z:-4.91093276,yaw:.87802248485,pitch:-.18143536349};
        recQA.boardFrames++;
      }
      return begin.apply(this,args);
    };
    v.draw=function(name,...args){
      if(name===${JSON.stringify(dock)}&&!this.casting&&!this.effectPass)recQA.dockDraw=[name,...args];
      return draw.call(this,name,...args);
    };
    recQA.restoreMotelView=()=>{delete v.begin;delete v.draw;Object.assign(subject,position);};
  })()`);
  try{
    await waitFor("recQA.boardFrames>=3&&recQA.dockDraw");
    const pixels=await js(`(()=>{
      const v=recQA.view,model=v.models.get(${JSON.stringify(dock)}),prior=model.worldSections,scale=v.scale;
      if(!model.distanceReady)v.prepareDistanceMesh(model,v.cpu.get(${JSON.stringify(dock)}));
      const draw=enabled=>()=>{model.worldSections=enabled;v.draw(...recQA.dockDraw);};
      try{v.scale=.64;return (${comparePixels.toString()})(v,[],draw(true),draw(false),true);}
      finally{model.worldSections=prior;v.scale=scale;v.bound=null;}
    })()`);
    assert(pixels.painted>100,"The dock boards must be in the picture");
    assert.equal(pixels.silhouette,0);assert.equal(pixels.recolored,0);
    console.log("PASS motel view of the dock boards matches the authored faces",JSON.stringify(pixels));
  }finally{await js("recQA.restoreMotelView()");}
};
