/* Dalia's sounding gear. The pencil chart in the book uses the same marks as the floats. */
(() => {
  "use strict";
  const ink="#293f43", cream="#fff0cd", wood="#866647", brass="#cf9f52", cord="#f6deb1";
  const markings=[
    {number:"1",paint:"#dfa435",color:"Amber"},
    {number:"2",paint:"#36899e",color:"Blue"},
    {number:"6",paint:"#b34d3d",color:"Red"}
  ];
  const strokes={
    "1":[[[-.12,.10],[.02,.23],[.02,-.22]],[[-.13,-.22],[.16,-.22]]],
    "2":[[[-.13,.13],[-.06,.22],[.10,.22],[.15,.15],[.13,.05],[-.14,-.19],[-.14,-.22],[.16,-.22]]],
    "6":[[[.12,.19],[.04,.23],[-.07,.18],[-.14,.02],[-.13,-.15],[-.06,-.22],[.09,-.21],[.15,-.12],[.13,-.02],[.04,.03],[-.12,-.01]]]
  };
  const pierCard={x:243.42,y:.37,z:-119.70,yaw:Math.PI*.5};
  // The filed copy hangs clear of the sailing book and the wheelhouse. Point -Z faces the reader.
  const pierFiled={x:243.51,y:.37,z:-117.86,yaw:Math.PI*.5};
  const kitFiled={x:195.28,z:333.48,y:0,yaw:.85};
  const axle={x:1.03,y:1.20,z:.76};
  function strip(g,x,y,z,X,Y,width,color){
    const dx=X-x,dy=Y-y,length=Math.hypot(dx,dy)||1,u=dy*width/(2*length),v=-dx*width/(2*length);
    g.quad([x+u,y+v,z],[X+u,Y+v,z],[X-u,Y-v,z],[x-u,y-v,z],color);
  }
  function numeral(g,number){
    for(const side of [-1,1])for(const path of strokes[number]){
      for(let i=1;i<path.length;i++){
        const [x,y]=path[i-1],[X,Y]=path[i];
        strip(g,-side*x,1.17+y,.19*side,-side*X,1.17+Y,.053,ink);
      }
    }
  }
  function floatModel(g,i){
    const {paint,number}=markings[i];
    g.cyl(0,.13,0,.60,.53,.33,8,ink);
    g.cyl(0,.43,0,i===1?.45:.29,.59,.42,8,paint);
    if(i===0){
      g.box(0,1.04,0,.17,1.20,.18,wood);
      g.cyl(0,1.71,0,0,.34,.46,6,paint);
    }else if(i===1){
      g.cyl(0,1.03,0,.11,.14,1.06,6,cream);
      for(const sign of [-1,1])g.pole([-.29,1.63+sign*.25,0],[.29,1.63-sign*.25,0],.088,paint,4);
    }else{
      for(const sign of [-1,1])g.pole([sign*.39,.54,0],[sign*.22,1.59,0],.061,paint,5);
      g.box(0,1.56,0,.55,.11,.17,paint);
      g.cyl(0,1.73,0,.17,.08,.21,8,cream);g.cyl(0,1.90,0,.06,.17,.15,8,cream);
    }
    g.box(0,1.17,0,.47,.59,.36,cream);numeral(g,number);
  }
  const floats=markings.map((_,i)=>g=>floatModel(g,i));
  function reelFrame(g){
    g.box(.96,.75,.77,.46,.14,.76,ink);
    for(const z of [.52,1.01]){
      g.pole([.82,.80,z],[1.03,1.20,z],.045,brass,5);
      g.pole([1.18,.80,z],[1.03,1.20,z],.045,ink,5);
    }
    g.pole([1.03,1.20,.43],[1.03,1.20,1.07],.051,ink,6);
    g.pole([1.08,1.00,.77],[1.56,1.24,.77],.048,brass,5);
    g.pole([1.05,1.48,.77],[1.56,1.30,.77],.033,cord,5);
    g.box(1.56,1.26,.77,.10,.11,.13,ink);
  }
  // The wheel faces the open foredeck. Its ivory spoke and eccentric crank show motion from astern.
  function drum(g){
    const n=10;
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;
      const rim=(angle,r,z)=>[r*Math.cos(angle),r*Math.sin(angle),z];
      g.quad(rim(a,.234,-.175),rim(b,.234,-.175),rim(b,.234,.175),rim(a,.234,.175),i%3?cord:wood);
      for(const side of [-1,1]){
        const z=.193*side;
        g.quad(rim(a,.30,z),rim(b,.30,z),rim(b,.23,z),rim(a,.23,z),i===1?cream:brass);
        if(i%2===0)g.tri([0,0,z],rim(a,.24,z),rim(b,.24,z),i===0?cream:ink);
      }
    }
    g.box(.136,0,-.213,.30,.056,.055,cream);
    g.pole([.26,0,-.22],[.26,0,-.37],.046,wood,6);
  }
  // Eleven cached meshes allow the visible lead to descend below the water without scaling the brass weight.
  const lines=Array.from({length:11},(_,step)=>g=>{
    const z=.77,x=1.56,top=1.25,end=.85-step*.115;
    g.pole([x,top,z],[x,end,z],.025,cord,5);
    for(let y=end+.20;y<top-.06;y+=.36){
      g.box(x,y,z,.104,.088,.066,step%2?"#a54535":ink);
    }
    g.cyl(x,end-.09,z,.054,.098,.18,6,brass);g.cyl(x,end-.215,z,.098,.038,.084,6,ink);
  });
  function cardShelf(g,filed){
    g.box(0,.64,0,.105,1.28,.12,wood);
    g.box(0,1.37,0,1.04,.71,.08,filed?ink:wood);
    g.box(0,1.38,-.046,.945,.615,.015,cream);
    const line=(x,y,X,Y,w,color)=>strip(g,x,1.38+y,-.059,X,1.38+Y,w,color);
    line(-.37,.17,.37,.17,.031,ink);
    line(-.37,-.19,-.27,-.13,.04,wood);line(-.27,-.13,-.21,.065,.04,wood);
    line(-.34,-.20,-.24,-.21,.036,ink);line(-.24,-.21,-.24,-.13,.036,ink);
    const route=[[-.22,-.21],[-.09,-.12],[.045,-.045],[.29,.09]];
    for(let i=1;i<route.length;i++){
      const [x,y]=route[i-1],[X,Y]=route[i];
      line(x,y,X,Y,.016,ink);
      g.box(X,1.38+Y,-.063,.076,.076,.014,markings[i-1].paint);
    }
    g.box(0,1.64,-.072,.19,.056,.038,brass);
    if(filed)for(let i=0;i<3;i++)line(.17+i*.07,-.19,.19+i*.07,-.11,.020,ink);
  }
  const clipboard=g=>cardShelf(g,false),framed=g=>cardShelf(g,true);
  function anchor(v,p){
    const tilt=v.pitch||0,roll=v.lean||0;
    const st=Math.sin(tilt),ct=Math.cos(tilt),sr=Math.sin(roll),cr=Math.cos(roll);
    const height=ct*p.y-st*p.z;
    return {...BayDriving.world(v,cr*p.x-sr*height,st*p.y+ct*p.z),y:(v.y||0)+sr*p.x+cr*height};
  }
  function filed(model,list,see,point){
    if(!point||!see(point,46))return;
    model("soundings/filed",framed);
    list.push(["soundings/filed",point.x,point.y||0,point.z,point.yaw??Math.PI*.5]);
  }
  function payout(session){
    if(!session||session.count>=BayIslandSoundings.marks.length)return 0;
    return Math.max(0,Math.min(1,(session.hold||0)/BayIslandSoundings.holdTime));
  }
  function world(model,list,see,vessel,session){
    const marks=BayIslandSoundings.marks;
    for(let i=0;i<marks.length;i++){
      const mark=marks[i];
      if(!see(mark,118))continue;
      const id="soundings/float-"+i;
      model(id,floats[i]);list.push([id,mark.x,0,mark.z,.72]);
    }
    if(see(pierCard,43)){
      model("soundings/pier-card",clipboard);
      list.push(["soundings/pier-card",pierCard.x,pierCard.y,pierCard.z,pierCard.yaw]);
    }
    if(!vessel||!see(vessel,48))return;
    const {x,y,z,yaw,pitch,lean}=vessel;
    model("soundings/frame",reelFrame);
    list.push(["soundings/frame",x,y,z,yaw,pitch,lean]);
    const hold=payout(session),axis=anchor(vessel,axle);
    model("soundings/drum",drum);
    list.push(["soundings/drum",axis.x,axis.y,axis.z,yaw,pitch,(lean||0)-hold*8.63]);
    const step=Math.round(hold*10),id="soundings/lead-"+step;
    model(id,lines[step]);list.push([id,x,y,z,yaw,pitch,lean]);
  }
  function mapCard(c,px,py,s,visible,p,filed){
    if(!p||!visible(px(p.x),py(p.z),3*s))return;
    c.save();c.translate(px(p.x),py(p.z));c.rotate(p.yaw??Math.PI*.5);c.scale(s,s);
    c.fillStyle=filed?ink:wood;c.fillRect(-.53,-.23,1.06,.52);
    c.fillStyle=cream;c.fillRect(-.47,-.17,.94,.42);
    c.fillStyle=ink;c.fillRect(-.37,-.105,.72,.035);
    for(let i=0;i<3;i++){c.fillStyle=markings[i].paint;c.fillRect(-.26+i*.23,.09-i*.047,.095,.074);}
    c.restore();
  }
  function filedMap(c,px,py,s,visible,point){mapCard(c,px,py,s,visible,point,true);}
  function map(c,px,py,s,visible,vessel,session){
    for(let i=0;i<markings.length;i++){
      const mark=BayIslandSoundings.marks[i],x=px(mark.x),y=py(mark.z);
      if(!visible(x,y,2*s))continue;
      const a=markings[i],unit=Math.max(1,s*.76);
      c.save();c.translate(x,y);c.scale(unit,unit);
      c.fillStyle=ink;c.beginPath();c.ellipse(0,.15,.79,.57,0,0,2*Math.PI);c.fill();
      c.fillStyle=a.paint;c.beginPath();c.moveTo(-.7,.12);
      if(i===0){c.lineTo(0,-1.45);c.lineTo(.7,.12);}
      else if(i===1){c.lineTo(-.36,-.71);c.lineTo(-.61,-1.06);c.lineTo(-.34,-1.28);c.lineTo(0,-.94);c.lineTo(.34,-1.28);c.lineTo(.61,-1.06);c.lineTo(.36,-.71);c.lineTo(.7,.12);}
      else{c.lineTo(-.47,-1.08);c.lineTo(.47,-1.08);c.lineTo(.7,.12);}
      c.closePath();c.fill();
      if(i===2){c.fillStyle=cream;c.beginPath();c.arc(0,-1.21,.22,0,2*Math.PI);c.fill();}
      c.fillStyle=cream;c.fillRect(-.34,-.63,.68,.66);
      c.strokeStyle=ink;c.lineWidth=.087;c.lineCap="round";c.lineJoin="round";
      for(const path of strokes[a.number]){
        c.beginPath();for(let j=0;j<path.length;j++){const [u,v]=path[j];if(j)c.lineTo(u*1.22,-.30-v*1.22);else c.moveTo(u*1.22,-.30-v*1.22);}c.stroke();
      }
      c.restore();
    }
    mapCard(c,px,py,s,visible,pierCard,false);
    if(!vessel||!visible(px(vessel.x),py(vessel.z),4*s))return;
    const hold=payout(session);
    c.save();c.translate(px(vessel.x),py(vessel.z));c.rotate(vessel.yaw);c.scale(s,-s);
    c.fillStyle=ink;c.fillRect(.77,.42,.52,.69);
    c.fillStyle=brass;c.fillRect(.77,.51,.58,.49);
    c.fillStyle=cord;c.fillRect(.83,.57,.45,.36);
    for(let i=0;i<3;i++){c.fillStyle=i===1?wood:ink;c.fillRect(.866+((i/3+hold*2.37)%1)*.34,.57,.037,.36);}
    c.strokeStyle=cord;c.lineWidth=.056;c.beginPath();c.moveTo(1.25,.77);c.lineTo(1.56,.77);c.lineTo(1.56,.56-hold*.86);c.stroke();
    c.fillStyle=brass;c.fillRect(1.48,.44-hold*.86,.16,.17);c.restore();
  }
  // Pen lettering from the heading on Dalia's chart. Keeping the strokes in the SVG
  // also preserves her letterforms on a Chromebook with no downloaded fonts.
  const letters={
    S:"M6 .5 Q-1 -1 1 4 Q2 5 4.6 5.4 Q8 6.3 5.4 9.1 Q3 11 0 9",
    O:"M3.7 .4 Q.5 -.2 .4 5 Q0 10 3 10 Q6.3 10.2 6.5 5 Q6.9 .5 3.7 .4",
    U:"M.6 .2 L.3 6.7 Q.1 10.4 3.5 10 Q6.2 10 6.4 6.4 L6.7 .1",
    N:"M.1 10 L.8 .3 L6 9.8 L6.7 .2",D:"M.2 10 L.8 .4 Q7.6 -.9 6.7 5.6 Q6.2 10.2 .2 10",
    I:"M.4 .4 L5.8 .3 M3.3 .3 L2.8 9.8 M0 10 L5.5 9.8",
    G:"M6.5 1.5 Q1 -2.2 .5 4.8 Q-.6 11.6 6 9.2 L6.2 5.7 L3.8 5.7",
    B:"M.2 10 L.8 .3 Q8 -.5 5.3 3.7 Q4.7 5.1 1.1 5 M2.4 4.9 Q7.2 4.7 6.1 8 Q5.8 10 .2 10",
    K:"M.8 .2 L.2 10 M6.8 .1 L.6 5.8 M2.7 4 L6.2 10"
  };
  const titleLetters=[..."SOUNDING BOOK"].map((ch,i)=>ch===" "?"":'<path transform="translate('+i*8.65+' 0)" d="'+letters[ch]+'"/>').join("");
  const xml=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  function cardHTML(count=0){
    const marks=BayIslandSoundings.marks;
    const located=p=>[Math.round(26+(p.x-247.4)*.85),Math.round(160-(p.z+119)*.85)];
    const points=[located(BayAnnexLaunch.berth),...marks.map(located)];
    const symbols=marks.map((mark,i)=>{
      const [x,y]=points[i+1],{paint,number}=markings[i];
      const symbol=i===0?'<path d="M0 -5.4 L4.8 3.5 H-4.8Z"/>':
        i===1?'<path d="M0 -5 L5 0 0 5 -5 0Z"/>':'<circle r="4.3"/>';
      return '<g transform="translate('+x+' '+y+')" fill="'+paint+'" stroke="'+ink+'" stroke-width="1">'+symbol+
        '</g><text x="'+(x+7)+'" y="'+(y+4)+'" font-size="13" font-weight="bold">'+number+'</text>';
    }).join("");
    const rows=marks.map((mark,i)=>{
      const y=69+i*38,gear=markings[i],recorded=i<count;
      const reading=recorded?xml(Number(mark.depth).toFixed(1)+" m · "+mark.bottom):"_____ m";
      return '<g transform="translate(149 '+y+')"><path d="M0 -13V12" stroke="'+gear.paint+'" stroke-width="4"/>'+
        '<text x="9" y="0" font-family="Georgia, serif" font-size="16" font-weight="bold">'+xml(mark.name)+'</text>'+
        '<text x="10" y="16" font-size="13" fill="'+(recorded?"#234e57":"#596768")+'">'+reading+'</text></g>';
    }).join("");
    const desc=marks.map((m,i)=>markings[i].color+" "+markings[i].number+", "+m.name+(i<count?" "+m.depth+" metres, "+m.bottom:", unmeasured")).join(". ");
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 308 207" role="img" aria-label="'+xml("Dalia Cruz’s sounding book. "+desc)+
      '" style="display:block;width:100%;height:auto;max-width:29rem" fill="'+ink+'" font-family="monospace">'+
      '<path fill="#f1e4c3" stroke="#806e51" d="M1 1H306L307 202 300 206 1 204Z"/>'+
      '<g transform="translate(13 12) scale(1.56)" fill="none" stroke="'+ink+'" stroke-width="1.32" stroke-linejoin="round" stroke-linecap="round">'+titleLetters+'</g>'+
      '<text x="293" y="25" text-anchor="end" font-size="12">SHEET 06</text>'+
      '<path d="M12 35L295 34" fill="none" stroke="'+ink+'" stroke-width="1.8"/>'+
      '<text x="14" y="50" font-size="11" letter-spacing="1">MARLIN PIER</text><text x="148" y="50" font-size="11" letter-spacing=".7">LEAD / BOTTOM</text>'+
      '<path d="M12 55H135V174H12Z" fill="#d6e1ce" stroke="#91a18e"/>'+
      '<path d="M12 55H24Q31 80 23 96T22 130Q31 141 21 156L16 174H12" fill="#c7ad80" stroke="#8a8165"/>'+
      '<path d="M35 57Q43 85 34 99T34 134M54 56Q57 75 49 100M64 158Q85 145 91 122T115 91" fill="none" stroke="#aabca8" stroke-width="1.1"/>'+
      '<path d="M19 157H27V162H19" fill="'+wood+'"/><polyline points="'+points.map(p=>p.join(",")).join(" ")+'" fill="none" stroke="#56686a" stroke-width="1.4" stroke-dasharray="3 3"/>'+
      symbols+'<path d="M35 75V61L32 67M35 61L38 67" fill="none" stroke="'+ink+'" stroke-width="1.3"/><text x="42" y="69" font-size="11">N</text>'+
      '<path d="M70 165H113M70 161V167M113 161V167" stroke="'+ink+'" fill="none"/><text x="67" y="159" font-size="10">50 m</text>'+
      rows+'<path d="M12 180L296 179" stroke="#a89b7f"/><text x="13" y="197" font-family="Georgia, serif" font-size="14" font-style="italic">D. Cruz</text>'+
      '<text x="295" y="197" text-anchor="end" font-size="11">1 AMBER · 2 BLUE · 6 RED</text></svg>';
  }
  window.BaySoundingsArt={world,map,filed,filedMap,cardHTML,markings,pierCard,pierFiled,kitFiled};
})();
