module.exports = function clinicStairs({js, key, waitFor}) {
  async function forwardUntil(condition) {
    await key("keyDown", "KeyW");
    try { await waitFor(condition, 15000); }
    finally { await key("keyUp", "KeyW"); }
  }

  async function walkOutside(x, z) {
    // Latch arrival on a rendered frame, even when CDP polls more slowly.
    await js(`{const goal=q.stairWalk={reached:false};(function steer(){
      if(q.stairWalk!==goal)return;
      const dx=${x}-q.h.x,dz=${z}-q.h.z;
      q.rig.yaw=q.rig.wantedYaw=Math.atan2(dx,dz);
      if(Math.hypot(dx,dz)<.23)goal.reached=true;
      requestAnimationFrame(steer);
    })();}`);
    try {
      if (!await js("q.stairWalk.reached")) await forwardUntil("q.stairWalk.reached");
    } finally { await js("q.stairWalk=null"); }
  }
  return {forwardUntil, walkOutside};
};
