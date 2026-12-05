const assert=require("node:assert/strict");

// Hold movement keys in the remote browser. The room's collision and input code
// choose every position, including the crossing between the cell and reception.
async function walk({js,waitFor},targets){
  await js(`(()=>{
    const stops=${JSON.stringify(targets)},keys=new Set(),q=bookingQA;
    q.arrived=false;
    const set=want=>{
      for(const k of keys)if(!want.includes(k)){dispatchEvent(new KeyboardEvent("keyup",{code:k}));keys.delete(k);}
      for(const k of want)if(!keys.has(k)){dispatchEvent(new KeyboardEvent("keydown",{code:k}));keys.add(k);}
    };
    function move(){
      const r=q.room,p=stops[0],dx=p[0]-r.x,dz=p[1]-r.z;
      if(Math.hypot(dx,dz)<.22){
        stops.shift();if(!stops.length){set([]);q.arrived=true;return;}
      }else{
        const f=dx*Math.sin(r.yaw)+dz*Math.cos(r.yaw),s=dx*Math.cos(r.yaw)-dz*Math.sin(r.yaw);
        const want=[];
        if(Math.abs(f)>.11)want.push(f>0?"KeyW":"KeyS");
        if(Math.abs(s)>.11)want.push(s>0?"KeyD":"KeyA");
        set(want);
      }
      requestAnimationFrame(move);
    }
    move();return true;
  })()`);
  await waitFor("bookingQA.arrived",20000);
}

async function observe({js,waitFor}){
  await js(`window.bookingQA={};const currentBooking=BayLockup.action;
    BayLockup.action=function(r){bookingQA.room=r;return currentBooking(r);};true`);
  await waitFor("Boolean(bookingQA.room)");
}

async function release(controls,snap){
  const {js,waitFor,tap}=controls;
  await observe(controls);
  assert(!await js("bookingQA.room.visiting"));
  await walk(controls,[[.65,1.35]]);await tap("KeyF");
  await waitFor("bookingQA.room.cleared");
  await walk(controls,[[.65,3.5],[-1.4,4.4]]);await tap("KeyF");
  await waitFor("bookingQA.room.signed");
  if(snap)await snap("booking-counter");
  await walk(controls,[[.65,3.5],[4,5.5]]);await tap("KeyF");
  await waitFor("JSON.parse(localStorage.getItem('sundownBay.v1')).civic.room===null");
}
module.exports={release,walk,observe};
