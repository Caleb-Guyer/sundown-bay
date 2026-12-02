/* The last rent card and the little portable set outside Pelican Flats, apartment 1B. */
(() => {
  "use strict";
  const targets=Object.freeze({card:.26,level:0,radio:-.4});
  const filed=[
    [0,"The landlord asked why my signature runs uphill."],
    [3.15,"I signed it on my dad’s knee. He kept getting up to check the score."]
  ];
  const onAir=[
    [0,"This is Inés, downstairs in 1B. When Leona runs her tap, my pipes knock twice."],
    [6.23,"That’s how I know my sister’s home. They wrote “vacant” on both our doors."],
    [10.53,"Hear that?"],[11.38,"[Two knocks in the pipe.]"],[12.12,"She’s washing the supper dishes."]
  ];
  const clamp=n=>Math.max(-1,Math.min(1,Number.isFinite(n)?n:0));
  const read=value=>value==="file"||value==="broadcast"?value:"";
  function begin(civic){
    const choice=read(civic?.choice);if(!choice||civic.chapter!=="closed")return null;
    return {choice,phase:choice==="file"?"place":"tune",position:choice==="file"?-.67:.66,
      tilt:.53,pinned:false,fastened:false,tuned:false,stable:0,time:0,done:false,retry:0};
  }
  function ready(s){
    if(s.phase==="place")return Math.abs(s.position-targets.card)<=.065;
    if(s.phase==="level")return Math.abs(s.tilt-targets.level)<=.07;
    return s.phase==="tune"&&s.stable>=.32;
  }
  function step(s,seconds,controls={}){
    if(!s||s.done||!Number.isFinite(seconds)||seconds<=0)return;
    const dt=Math.min(.12,seconds),turn=clamp(controls.turn),lift=clamp(controls.lift);
    s.retry=Math.max(0,s.retry-dt);
    if(s.phase==="place")s.position=clamp(s.position+turn*dt*.77);
    else if(s.phase==="level")s.tilt=clamp(s.tilt+lift*dt*.74);
    else if(s.phase==="tune"){
      s.position=clamp(s.position+turn*dt*.51);
      s.stable=Math.abs(s.position-targets.radio)<=.042&&Math.abs(turn)<.10?Math.min(1,s.stable+dt):0;
    }else if(s.phase==="listen"){
      s.time+=dt;
      if(s.time>=(s.choice==="file"?8.4:14)){s.done=true;s.phase="done";}
    }
  }
  function use(s){
    if(!s||s.phase==="listen")return false;
    if(s.done)return true;
    if(!ready(s)){s.retry=1.7;return false;}
    if(s.phase==="place"){s.position=targets.card;s.pinned=true;s.phase="level";return true;}
    if(s.phase==="level"){s.tilt=0;s.fastened=true;}
    else{s.position=targets.radio;s.tuned=true;}
    s.phase="listen";s.time=0;return true;
  }
  const frequency=position=>(88.7+position).toFixed(1);
  function prompt(s){
    const card=s.choice==="file",title=card?"The ninth rent card":"The call from 1B";
    const speaker=card||!s.tuned?"Inés Bell":"Inés Bell · Sol FM, 88.3";
    let hint,line;
    if(s.phase==="place"){
      hint=ready(s)?"F · Set the left tack":"A / D · Slide "+(s.position<targets.card?"right":"left")+" to the pencil mark";
      line=s.retry>0?"The little cross. See it just above my thumb?":"Left corner goes on the pencil mark. I’ll hold the board.";
    }else if(s.phase==="level"){
      hint=ready(s)?"F · Fasten the right corner":(s.tilt>0?"S · Lower":"W · Raise")+" the right corner to the pencil line";
      line=s.retry>0?"Give it another little turn. Match the top to that line.":"Good. My dad drew that line with a carpenter’s level.";
    }else if(s.phase==="tune"){
      const near=Math.abs(s.position-targets.radio)<=.042;
      hint=ready(s)?"F · Listen to the caller":near?"Let go of the dial to hold 88.3":frequency(s.position)+" FM · A / D tune "+(s.position<targets.radio?"up":"down")+" to 88.3";
      line=s.retry>0?"Between the little black marks. Easy does it.":"Eighty-eight point three. My sister hasn’t heard this bit.";
    }else{
      const script=card?filed:onAir;
      line=script[0][1];for(const [at,words] of script){if(s.time<at)break;line=words;}
      hint=s.done?"F · Step away":card?"Both corners fastened":"On air · apartment 1B";
    }
    return {title,hint,speaker,line};
  }
  let player=null,playing=null;
  function audio(s,enabled){
    if(!s||!enabled||s.choice!=="broadcast"||s.phase!=="listen"){
      if(player){player.pause();player=null;playing=null;}return;
    }
    if(playing===s||typeof window.Audio!=="function")return;
    const a=new window.Audio("pelican-1b.wav");player=a;playing=s;a.volume=.70;
    const start=()=>{
      if(player!==a||s.phase!=="listen")return;
      try{a.currentTime=s.time;a.play()?.catch(()=>{});}catch{}
    };
    if(a.readyState>=2)start();else a.addEventListener("loadeddata",start,{once:true});
  }
  const cache=new WeakMap(),W=600,H=240;
  function line(g,x,z,xx,zz,color,width=1){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,z);g.lineTo(xx,zz);g.stroke();
  }
  function rect(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h);}
  function circle(g,x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
  function text(g,words,x,y,size,color,face="Georgia"){
    g.fillStyle=color;g.font=size+"px "+face;g.fillText(words,x,y);
  }
  function screw(g,x,y){
    circle(g,x+1,y+1,4,"#605a45");circle(g,x,y,3.5,"#aca58e");line(g,x-2,y+1,x+2,y-1,"#5f5c51",1);
  }
  function drawCard(g,s){
    rect(g,0,0,W,H,"#706657");
    for(let y=0;y<H;y+=19){line(g,0,y,W,y+2,"#746a59",1);line(g,5,y+6,119,y+5,"#665e50",.7);}
    rect(g,34,12,532,216,"#4f453a");rect(g,40,18,519,202,"#b69b70");
    rect(g,45,23,509,192,"#c8b48e");
    for(const x of [52,547])for(const y of [29,209])screw(g,x,y);
    const tx=167+targets.card*59,y=51;
    line(g,tx-17,y,461,y-1,"#7d7562",1.3);
    line(g,tx,y-11,tx,y+10,"#625b4d",1.5);line(g,tx-7,y,tx+7,y,"#625b4d",1.5);
    g.save();g.translate(167+s.position*59,y);g.rotate(-s.tilt*.175);
    rect(g,-9,-5,285,149,"#9d8968");rect(g,-11,-8,285,148,"#f0e3bc");
    rect(g,-11,-8,285,7,"#d9bc90");rect(g,-2,1,2,132,"#c88b7c");
    for(let y=50;y<=128;y+=19)line(g,-7,y,267,y,"#a2b4aa",.8);
    text(g,"PELICAN FLATS",11,22,18,"#3d4640");
    text(g,"RENT RECEIPT",11,39,10,"#555c51","monospace");
    text(g,"NO. 009",195,19,12,"#9d5844","monospace");
    text(g,"1B",216,39,16,"#4f5a50","Georgia");
    text(g,"Received from",12,66,11,"#686751");text(g,"Inés Bell",98,67,14,"#344f5c","Georgia");
    text(g,"Tenant signature",12,106,10,"#686751");
    g.strokeStyle="#375164";g.lineWidth=1.75;g.beginPath();g.moveTo(103,107);
    g.bezierCurveTo(101,119,121,76,118,96);g.bezierCurveTo(111,119,123,96,127,102);
    g.bezierCurveTo(131,111,136,98,142,99);g.bezierCurveTo(154,101,163,82,160,90);
    g.bezierCurveTo(153,113,159,92,171,93);g.bezierCurveTo(176,99,157,103,173,102);
    g.bezierCurveTo(182,97,187,89,183,97);g.lineTo(198,96);g.stroke();
    g.strokeStyle="#d6bd93";g.lineWidth=2.5;g.beginPath();g.arc(239,110,23,-1.7,2.15);g.stroke();
    circle(g,0,0,2.3,"#786e55");circle(g,260,0,2.3,"#786e55");
    if(s.pinned)screw(g,0,0);if(s.fastened)screw(g,260,0);g.restore();
  }
  function drawRadio(g,s){
    rect(g,0,0,W,H,"#70685b");rect(g,0,183,W,57,"#88765e");
    line(g,0,201,W,198,"#6d604f",2);line(g,10,221,302,216,"#786851",1);
    rect(g,74,184,36,14,"#35352e");rect(g,474,184,36,14,"#35352e");
    rect(g,228,17,147,6,"#afa793");rect(g,228,23,7,17,"#827e70");rect(g,368,23,7,17,"#827e70");
    rect(g,54,37,488,151,"#4e4034");rect(g,58,38,479,141,"#9f7650");rect(g,63,43,469,131,"#644c3b");
    rect(g,73,52,296,81,"#b19a73");rect(g,77,56,288,73,"#e4cf9f");
    const left=91,width=259;
    for(let i=0;i<=20;i++){
      const x=left+width*i/20,big=i%5===0;
      line(g,x,75,x,big?98:89,"#4c4a3c",big?1.7:1);
      if(big)text(g,(87.7+i/10).toFixed(1),x-10,113,11,"#4c4a38","monospace");
    }
    const fx=left+(s.position+1)*width/2;
    line(g,fx,59,fx,121,"#ae493b",2.8);circle(g,fx,120,2.9,"#ae493b");
    text(g,"FM",323,70,9,"#746e54","monospace");
    rect(g,385,53,131,103,"#4b4236");
    for(let y=57;y<155;y+=5)line(g,388,y,513,y,"#a38e68",1.5);
    for(let x=392;x<516;x+=8)line(g,x,56,x,153,"#746447",1.6);
    rect(g,176,144,111,19,"#cebf92");text(g,"SOL   88.3",187,158,13,"#51564d","monospace");
    const ax=108,ay=154,angle=s.position*2.4-Math.PI/2;
    circle(g,ax,ay,17,"#3a322a");circle(g,ax,ay,14,"#ab9672");circle(g,ax,ay,11,"#6f6553");
    line(g,ax+5*Math.cos(angle),ay+5*Math.sin(angle),ax+12*Math.cos(angle),ay+12*Math.sin(angle),"#e6d7ad",2.2);
    circle(g,341,152,6,"#413e31");circle(g,341,152,3.1,s.tuned?"#dbab64":s.stable>0?"#a89059":"#6e644c");
  }
  function draw(canvas,s){
    if(!canvas||!s)return;
    const scale=Math.min(2,Math.max(1,window.devicePixelRatio||1)),width=Math.round(W*scale),height=Math.round(H*scale);
    const key=[s.choice,Math.round(s.position*500),Math.round(s.tilt*400),s.pinned,s.fastened,s.tuned,s.stable>0,width].join("/");
    if(cache.get(canvas)===key&&canvas.width===width&&canvas.height===height)return;
    const g=canvas.getContext("2d");if(!g)return;
    if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
    g.setTransform(scale,0,0,scale,0,0);g.save();if(s.choice==="file")drawCard(g,s);else drawRadio(g,s);g.restore();
    cache.set(canvas,key);
  }
  window.BayPorchVisit=Object.freeze({targets,read,begin,step,use,ready,prompt,audio,draw});
})();
