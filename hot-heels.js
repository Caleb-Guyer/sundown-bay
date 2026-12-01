/* The late show in the old shoe outlet. Coordinates in the shop are in metres. */
(() => {
  "use strict";
  const door={x:87.4,z:-89,yaw:-Math.PI/2,name:"Hot Heels · Shoe Revue",kind:"shoe-shop"};
  const barber={x:87.4,z:-94.2,yaw:-Math.PI/2,name:"Sol’s Barber Shop",kind:"barber"};
  const cuts=["House cut","High top","Copper curls"];
  function haircut(list,model,mesh,actor,cut){
    if(!cut||!mesh?.head)return;
    const key="sols/cut"+cut;
    model(key,g=>{
      if(cut===1){g.box(0,.055,-.015,.285,.15,.26,"#3c3032");g.box(0,.135,-.02,.26,.035,.235,"#4d3c39");}
      else for(let i=0;i<9;i++){const a=i*Math.PI*2/9;g.cyl(.12*Math.cos(a),.055,-.025+.1*Math.sin(a),.066,.083,.13,7,i%2?"#a75b39":"#81472e");}
    });
    const h=mesh.head.map([0,1.80,-.005],[]),p=BayDriving.world(actor,h[0],h[2]);
    list.push([key,p.x,actor.y+h[1],p.z,actor.yaw]);
  }
  const poles=[-2.6,0,2.6],uppers=["#e85a59","#e3bd64","#57aaba"];
  function clear(x,z,r){return Math.abs(x)<4.7-r&&z> -4.4+r&&z<1.45-r;}
  function position(i,t){
    const beat=t*Math.PI*.92+i*2.2,step=Math.sin(beat*.5+i);
    const turn=i===2?beat+.34*Math.sin(beat*2):i===1?-beat*.78:beat;
    return {x:poles[i]+Math.sin(turn)*.48,z:3+Math.cos(turn)*.48,
      y:(i===1?.90:1.36)+(i===1?.38:.53)*step,yaw:turn+Math.PI/2,pitch:(i===1?.20:.32)*Math.sin(beat*2)};
  }
  function install(model){
    model("heels/shop",g=>{
      g.box(0,-.08,.3,10,.16,10,"#533e49");
      g.box(0,2.15,5.23,10,4.3,.18,"#703748");
      g.box(0,2.15,-4.58,10,4.3,.18,"#4d3a47");
      for(const x of [-4.9,4.9])g.box(x,2.15,.3,.18,4.3,10,"#463341");
      g.box(0,4.36,.3,10,.20,10,"#362c39");
      g.box(0,.17,3.33,9.65,.34,3.5,"#92585e");
      g.box(0,.25,1.56,9.65,.05,.05,"#ffb679");
      g.box(0,.012,-1.42,2.5,.02,5.8,"#7c394c");
      for(const x of [-1.16,1.16])g.box(x,.026,-1.43,.04,.014,5.8,"#c18f70");
      for(let j=-8;j<=8;j++)g.cyl(j*.52,.19,1.53,.042,.042,.055,6,"#ffd091");
      for(const x of [-3.95,3.95]){
        g.box(x,.37,-1.0,.59,.19,1.51,"#a06365");
        for(const z of [-1.54,-.46])g.box(x,.17,z,.41,.31,.09,"#9a856d");
      }
      for(let i=-8;i<=8;i++)g.box(i*.55,2.26,5.03,.29,3.9,.18,i%2?"#813c52":"#a95567");
      for(const x of poles){
        // Three swagged hems hang between the brass finials.
        for(let j=-3;j<=3;j++){
          const y=3.86+.38*(j*j/9);
          g.box(x+j*.37,y+.21,4.87,.40,.46,.09,"#582f40");
          g.box(x+j*.37,y-.022,4.81,.38,.034,.06,"#d2a16f");
        }
        g.cyl(x,.40,3,.87,.87,.12,16,"#bd8c68");
        g.cyl(x,2.36,3,.045,.045,3.96,8,"#f9d595");
        g.cyl(x,4.07,3,.33,.15,.22,12,"#e5af6f");
      }
      // Racks of cardboard boxes line the entrance, right down to the size tabs.
      for(const side of [-1,1])for(const y of [.65,1.27,1.89]){
        g.box(side*4.70,y,-1.4,.45,.08,3.1,"#b48c77");
        for(let i=0;i<4;i++){
          const z=-2.48+i*.7;g.box(side*4.61,y+.22,z,.42,.34,.59,i%2?"#ae745e":"#c39571");
          g.box(side*4.385,y+.23,z,.014,.13,.22,"#f2dfb8");
        }
      }
      g.box(0,1.1,-4.42,1.4,2.2,.07,"#935f58");
      g.box(.49,1,-4.35,.20,.06,.09,"#e9c184");
    });
    uppers.forEach((ink,i)=>model("heels/shoe"+i,g=>{
      const cream="#f5e4bc",dark="#4e3643";
      // Five cross-sections give the toe a round front and the instep its slope.
      function last(sections,side,top){
        const ring=([z,w,b,h])=>[[-w*.80,b,z],[w*.80,b,z],[w,b+(h-b)*.42,z],
          [w*.68,h,z],[-w*.68,h,z],[-w,b+(h-b)*.42,z]];
        const rings=sections.map(ring);
        for(let j=1;j<rings.length;j++)for(let k=0;k<6;k++){
          const a=rings[j-1],b=rings[j],n=(k+1)%6;
          g.quad(a[k],b[k],b[n],a[n],k===3?top:side);
        }
        for(const a of [rings[0],rings.at(-1)]){g.quad(a[0],a[1],a[2],a[5],side);g.quad(a[5],a[2],a[3],a[4],top);}
      }
      if(i===1){
        // Gold pump with an open arch, wine-red sole, ankle strap and narrow heel.
        last([[-.53,.15,.42,.57],[-.30,.21,.36,.53],[-.03,.17,.17,.29],[.35,.24,.06,.24],[.66,.10,.06,.14]],"#9c473d",ink);
        last([[.05,.14,.045,.10],[.35,.245,.028,.093],[.66,.10,.045,.091]],"#9b4146","#b96453");
        g.pole([0,.435,-.48],[0,.035,-.54],.036,"#d3a04f",7);
        for(const x of [-.16,.16])g.pole([x,.42,-.3],[x,.69,-.48],.027,ink,6);
        g.pole([-.16,.69,-.48],[.16,.69,-.48],.029,ink,6);g.box(.18,.65,-.45,.058,.08,.079,cream);
        return;
      }
      last([[-.56,.17,.045,.15],[-.37,.25,.028,.16],[0,.255,.018,.15],[.38,.28,.035,.15],[.62,.16,.083,.16]],i===2?"#a07759":cream,cream);
      last([[-.55,.16,.14,i===0?.63:.38],[-.35,.235,.14,i===0?.65:.44],[-.03,.24,.14,.45],[.33,.265,.14,.28],[.60,.15,.15,.23]],ink,i===2?cream:ink);
      g.box(0,i===0?.648:.439,-.34,.29,.025,.23,dark);
      for(const side of [-1,1]){
        const x=side*.249;
        g.pole([x,.21,-.32],[x,.32,-.04],.032,cream,5);
        g.pole([x,.32,-.04],[x,.25,.16],.032,cream,5);
      }
      for(let j=0;j<3;j++){
        const z=-.07+j*.092,h=.474-j*.042;
        g.pole([-.12,h,z],[.12,h-.022,z+.072],.017,cream,5);
        g.pole([.12,h+.004,z],[-.12,h-.018,z+.072],.017,cream,5);
      }
    }));
  }
  function draw(view,model,t){
    install(model);view.draw("heels/shop");
    for(let i=0;i<poles.length;i++){const p=position(i,t);view.draw("heels/shoe"+i,p.x,p.y,p.z,p.yaw,p.pitch);}
  }
  function map(c,r,t){
    const w=c.canvas.width,h=c.canvas.height,scale=Math.min(w/12,h/11);
    c.fillStyle="#342b34";c.fillRect(0,0,w,h);c.save();c.translate(w/2,h/2);c.scale(scale,-scale);
    c.fillStyle="#784b51";c.fillRect(-4.8,-4.5,9.6,9.7);c.fillStyle="#ae6b70";c.fillRect(-4.8,1.55,9.6,3.55);
    for(let i=0;i<3;i++){
      const p=position(i,t);c.fillStyle="#dfb378";c.beginPath();c.arc(poles[i],3,.82,0,Math.PI*2);c.fill();
      c.save();c.translate(p.x,p.z);c.rotate(-p.yaw);
      c.fillStyle=uppers[i];c.strokeStyle=i===1?"#a13e49":"#f3dfb6";c.lineWidth=.045;
      c.beginPath();c.moveTo(-.16,-.52);c.quadraticCurveTo(-.30,-.45,-.22,-.08);
      c.bezierCurveTo(-.28,.30,-.29,.57,-.04,.61);c.bezierCurveTo(.34,.63,.30,.16,.20,-.08);
      c.quadraticCurveTo(.29,-.55,.11,-.54);c.closePath();c.fill();c.stroke();
      c.fillStyle="#553c46";c.beginPath();c.ellipse(0,-.30,.14,i===1?.21:.12,0,0,2*Math.PI);c.fill();
      if(i!==1){c.strokeStyle="#ffebc8";for(let j=0;j<3;j++){c.beginPath();c.moveTo(-.13,-.09+j*.085);c.lineTo(.13,-.04+j*.085);c.stroke();}}
      c.restore();
    }
    c.fillStyle="#aef0d7";c.beginPath();c.arc(r.x,r.z,.24,0,Math.PI*2);c.fill();c.restore();
  }
  // Scott Joplin, Maple Leaf Rag. U.S. Marine Band, 1906. Public-domain recording.
  let record=null,spinning=false;
  function music(enabled){
    if(enabled===spinning)return;
    spinning=enabled;
    if(!enabled){record?.pause();return;}
    if(!record){record=new Audio("maple-leaf-1906.ogg");record.loop=true;record.volume=.26;}
    record.play().catch(()=>{});
  }
  window.BayHotHeels={door,clear,draw,map,position,music,barber,cuts,haircut};
})();
