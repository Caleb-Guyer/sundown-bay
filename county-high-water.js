/* A washed-in bait-shop sign carries one rider out of the county yard. */
(() => {
  "use strict";
  const board={x:55.8,z:16.2,label:"Ride the Red Mullet out through the flood"};
  const gates=[{x:-2.6,z:17},{x:2.8,z:37},{x:-1.6,z:57}],end=69;
  const edge=4.55,clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const rust="#a44e3a",ochre="#dc944f",bone="#eadab1",water="#407574",timber="#6c6554";
  function read(v){
    if(!v||!Number.isInteger(v.passed)||v.passed<0||v.passed>gates.length)return null;
    const passed=v.passed,lo=passed?gates[passed-1].z:0,hi=gates[passed]?.z??end;
    const lean=Number.isFinite(v.lean)?clamp(v.lean,-1,1):0;
    return {passed,x:Number.isFinite(v.x)?clamp(v.x,-edge,edge):0,z:Number.isFinite(v.z)?clamp(v.z,lo,hi):lo,lean};
  }
  function launch(){return {passed:0,x:0,z:0,lean:0};}
  function step(v,dt,steer){
    if(v.z>=end)return;
    const next=gates[v.passed],target=clamp(steer,-1,1);
    v.lean+=(target-v.lean)*(1-Math.exp(-7*dt));
    v.x=clamp(v.x+(target*3.9+.46*Math.sin(v.z*.23+.4))*dt,-edge,edge);
    v.z=Math.min(end,v.z+dt*(4.2+.48*Math.sin(v.z*.29)));
    if(next&&v.z>=next.z){
      if(Math.abs(v.x-next.x)>1.55){
        const last=gates[v.passed-1];
        v.z=last?last.z+.6:0;v.x=last?last.x:0;v.lean=0;return "eddy";
      }
      v.passed++;return "gate";
    }
    if(v.z===end)return "land";
  }
  function hint(v){
    return v.z===end?["F","Step onto Salt Creek Ice Landing"]:
      ["A / D",gates[v.passed]?"Steer between the striped floats · "+(v.passed+1)+" of 3":"Ride the current to the ice landing"];
  }
  function fish(g){
    g.box(0,.11,0,1.15,.15,2.3,rust);g.box(0,.13,.73,.80,.18,1.26,ochre);
    g.tri([-.39,.22,1.27],[.39,.22,1.27],[0,.22,1.62],ochre);
    g.tri([-.19,.20,-1.08],[-.70,.2,-1.69],[.28,.20,-1.09],rust);
    g.tri([.28,.20,-1.09],[.70,.2,-1.69],[-.19,.20,-1.08],rust);
    for(const side of [-1,1]){g.cyl(side*.28,.231,.96,.105,.105,.024,8,bone);g.cyl(side*.28,.25,.96,.045,.045,.015,8,"#364946");}
    for(const z of [-.70,-.31,.08])g.box(0,.203,z,.82,.025,.045,bone);
  }
  function yard(view,model,r){
    if(Math.hypot(r.x-board.x,r.z-board.z)>27)return;
    model("county-float/breach",g=>{
      g.box(62,-.10,15,9.2,.16,5.0,water);
      for(const side of [-1,1]){
        g.box(57.51,1.18,15+2.27*side,.42,2.36,.55,"#a29378");
        g.box(57.45,.63,15+1.85*side,.56,1.26,.43,"#b1a289");
        g.box(57.74,.16,15+1.42*side,.61,.32,.70,"#8e8771");
        for(let i=0;i<3;i++)g.box(59.0+i*2.6,.009,15+(.32+i*.43)*side,.92,.025,.12,"#8caaa2");
      }
    });view.draw("county-float/breach");
    model("county-float/fish",fish);view.draw("county-float/fish",board.x,.06,board.z,-.72,0,.08);
  }
  function draw(view,model,v,t,look){
    model("county-float/channel",g=>{
      g.box(0,-.28,32,15,.42,89,water);
      for(const side of [-1,1])for(let j=0;j<9;j++){
        const z=j*10-7,h=1.3+j%3*.32;
        g.box(side*7.08,h*.5-.12,z,.62,h,9.7,"#827f69");
        g.box(side*7.07,h-.09,z,.75,.18,9.74,bone);
        if(j<5){g.box(side*7.3,h+1.45,z,.22,2.9,.21,"#586561");g.box(side*7.31,h+2.38,z+.92,.07,.07,2.04,"#586561");}
        g.box(side*5.6,.025,z+.47,.62,.032,1.9,"#70918b");
      }
      for(const gate of gates)for(const side of [-1,1]){
        const x=gate.x+side*1.72;
        g.cyl(x,.13,gate.z,.32,.39,.46,10,rust);g.cyl(x,.45,gate.z,.18,.26,.22,10,bone);
        g.pole([x,.52,gate.z],[x,1.61,gate.z],.035,timber,6);
        g.tri([x,1.57,gate.z],[x+side*.73,1.44,gate.z],[x,1.27,gate.z],ochre);
      }
      g.box(0,.17,end+2.8,12,.46,3.7,timber);
      for(let i=-5;i<=5;i++)g.box(i*1.06,.41,end+2.8,.035,.02,3.5,bone);
    });view.draw("county-float/channel",0,0,0);
    model("county-float/fish",fish);const lift=.04*Math.sin(t*3.4);
    view.draw("county-float/fish",v.x,lift,v.z,v.lean*.10,.018*Math.sin(t*2.3),-v.lean*.13);
    const key="county-float/rider/"+look.join("/");
    model(key,g=>buildBayPerson(g,...look,0,"local",0));
    view.draw(key,v.x,.21+lift,v.z,v.lean*.1,.09,-v.lean*.13);
  }
  function map(c,v){
    const w=c.canvas.width,h=c.canvas.height,s=Math.min(w/17,h/24),cx=w/2;
    const px=x=>cx+x*s,py=z=>h*.76-(z-v.z)*s;
    c.fillStyle="#515e53";c.fillRect(0,0,w,h);c.fillStyle=water;c.fillRect(px(-7),0,14*s,h);
    for(let i=0;i<21;i++){
      const z=i*4-6,y=py(z);if(y<0||y>h)continue;
      c.fillStyle="#79a19a";c.fillRect(px(-5.4+(i%4)*.26),y,s*.56,2);c.fillRect(px(4.5+i%2),y-s,s*.63,2);
    }
    for(const gate of gates)for(const side of [-1,1]){
      const x=px(gate.x+side*1.72),y=py(gate.z);
      c.fillStyle=rust;c.beginPath();c.arc(x,y,s*.34,0,Math.PI*2);c.fill();c.fillStyle=bone;c.fillRect(x-s*.19,y-s*.08,s*.38,s*.16);
    }
    c.fillStyle=timber;c.fillRect(px(-6),py(end+4.65),12*s,3.7*s);
    c.save();c.translate(px(v.x),py(v.z));c.rotate(v.lean*.10);
    c.fillStyle=ochre;c.beginPath();c.moveTo(0,-1.55*s);c.lineTo(.57*s,-.62*s);c.lineTo(.49*s,1.08*s);c.lineTo(.7*s,1.68*s);c.lineTo(0,1.37*s);c.lineTo(-.7*s,1.68*s);c.lineTo(-.49*s,1.08*s);c.lineTo(-.57*s,-.62*s);c.closePath();c.fill();
    c.fillStyle=rust;c.fillRect(-.39*s,-.1*s,.78*s,.76*s);c.fillStyle=bone;c.fillRect(-.19*s,-.3*s,.38*s,.34*s);c.restore();
  }
  window.BayHighWater={board,gates,end,read,launch,step,hint,fish,yard,draw,map};
})();
