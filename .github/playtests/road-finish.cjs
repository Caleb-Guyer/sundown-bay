const assert=require("node:assert/strict");

// Compare the moving print with the full panel painter at the same pose.
module.exports=async function roadFinish(js){
  const result=await js(`(()=>{
    const c=document.createElement("canvas");c.width=c.height=112;
    const g=c.getContext("2d",{willReadFrequently:true}),v={kind:"coupe",color:"#9a5241",yaw:0,soil:[1,.84,.69,.91],rinse:[.32,.58,0,.12],doorSide:-1};
    let paintCalls=0,copies=0;const fill=g.fill.bind(g),draw=g.drawImage.bind(g);
    g.fill=(...args)=>{paintCalls++;return fill(...args);};g.drawImage=(...args)=>{copies++;return draw(...args);};
    function paint(low,scale,angle){
      g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,112,112);g.translate(56.35,55.73);g.rotate(angle);
      BayRoadGlass.map(g,v,0,0,scale,0,low);return g.getImageData(0,0,112,112).data;
    }
    function compare(a,b){
      let ink=0,other=0,delta=0,overlap=0;
      for(let i=3;i<a.length;i+=4){ink+=a[i];other+=b[i];delta+=Math.abs(a[i]-b[i]);overlap+=Math.min(a[i],b[i]);}
      return {ratio:other/ink,overlap:overlap/ink,delta,ink};
    }
    let overlap=1,ratioLow=1,ratioHigh=1,liveFills=0;
    paint(true,7,0);
    for(const s of [5,7.6,12.8])for(const a of [0,.45,1.24,2.61]){
      v.yaw=a*.37;const reference=paint(false,s,a),before=paintCalls,actual=paint(true,s,a);
      liveFills+=paintCalls-before;
      const d=compare(reference,actual);overlap=Math.min(overlap,d.overlap);ratioLow=Math.min(ratioLow,d.ratio);ratioHigh=Math.max(ratioHigh,d.ratio);
    }
    const beforeWash=paint(true,13,.3);v.soil[0]=0;v.rinse[0]=0;v.damage={right:.6};v.color="#438878";
    paint(true,13,.3);const after=paint(true,13,.3),wash=compare(beforeWash,after),newReference=compare(paint(false,13,.3),after);
    v.doorAngle=.82;const open=paint(true,13,.3),openError=compare(paint(false,13,.3),open).delta;
    v.doorAngle=0;v.passengerDoor=.73;const passengerError=compare(paint(false,13,.3),paint(true,13,.3)).delta;
    v.soil.fill(0);v.rinse.fill(0);const clean=paint(true,13,.3).every(n=>n===0);
    return {overlap,ratioLow,ratioHigh,liveFills,copies,wash:1-wash.ratio,newOverlap:newReference.overlap,openError,passengerError,clean};
  })()`);
  console.log("PERF moving paint",JSON.stringify(result));
  assert(result.copies>=12&&result.liveFills===0,"Closed panels should travel with the car in one draw");
  assert(result.overlap>.75&&result.ratioLow>.82&&result.ratioHigh<1.18,"The print must cover the same panels at every heading");
  assert(result.wash>.05&&result.newOverlap>.8&&result.clean,"Washing, denting or repainting must replace the previous finish");
  assert.equal(result.openError+result.passengerError,0,"The opening doors follow their hinges exactly");
};
