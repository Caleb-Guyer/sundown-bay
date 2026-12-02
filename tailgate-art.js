/* Paz's portable SPL bench, on the warehouse apron across Tideway from Portside Tire. */
(() => {
  "use strict";
  const pad = {x:-114, z:13, yaw:Math.PI, name:"Saturday Soundcheck · tailgate marks"};
  const desk = {x:-114, z:18.25, name:"Paz’s sound desk"};
  const floor = .097;
  const colors = {
    teal:"#34665f", cream:"#f2dbab", orange:"#cb7146", ink:"#334441", olive:"#677467",
    hardware:"#95a394", pale:"#c3c7ae", wood:"#b38c67", rubber:"#424b47", tape:"#dfb666"
  };
  function member(id,name,x,z,yaw,style,look) {
    return {id,name,x,y:.077,z,yaw,style,role:"local",colors:look,streetPost:{x,z,yaw}};
  }
  const host = member("soundcheck-paz","Paz Moreno",-115.28,19.12,2.57,2,["#ac7758","#cc9555","#496264"]);
  const audience = [
    member("soundcheck-val","Val Ríos",-117.38,16.74,2.19,1,["#815541","#5e9994","#67697b"]),
    member("soundcheck-teo","Teo Cruz",-110.77,16.88,-2.26,4,["#be8b6d","#b77971","#415361"])
  ];
  const people = [host,...audience];
  const blocks = [{x:desk.x,z:desk.z,w:3.2,d:.82,bottom:0,top:1.99,streetProp:true}];
  const meter = {x:-.65,y:1.02,z:-.302}, cards = {x:.70,y:.96,z:-.323};
  const digitPitch = .183;
  const angle = level => 1.08 - 2.16 * Math.max(0,Math.min(1,Number(level)||0));
  const score = best => Math.max(0,Math.min(100,Math.round(Number(best)||0)));

  // Brush lettering is shared by the two views; slight irregularities distinguish the reused board.
  const glyphs = {
    S:"40 10 01 02 32 43 34 04", O:"10 30 41 43 34 14 03 01 10", U:"00 03 14 34 43 40",
    N:"04 00 44 40", D:"04 00 20 41 43 24 04", C:"40 10 01 03 14 44",
    H:"00 04|40 44|02 42", E:"40 00 04 44|02 32", K:"00 04|40 02 44",
    B:"04 00 30 41 32 02|32 43 34 04", T:"00 40|20 24"
  };
  function brushStrokes(word,x,y,height) {
    const pitch=height*.79, left=x-(word.length-1)*pitch*.5-height*.28;
    const paths=[];
    for(let i=0;i<word.length;i++) {
      const glyph=glyphs[word[i]];
      if(!glyph)continue;
      const baseline=y+([.02,-.01,0][i%3])*height;
      for(const part of glyph.split("|")) {
        const points=part.split(" ").map(s=>{
          const v=1-Number(s[1])/4;
          return [left+i*pitch+height*(Number(s[0])*.145+v*.035),baseline+v*height];
        });
        paths.push(points);
      }
    }
    return paths;
  }
  const title=brushStrokes("SOUND CHECK",0,1.459,.331);
  const bestLabel=brushStrokes("BEST",cards.x,1.237,.086);
  const mapTitle=brushStrokes("SOUND CHECK",0,-.11,.30).map(path=>path.map(([x,y])=>[x,-.347-y]));
  function line(g,point,points,width,color) {
    for(let i=1;i<points.length;i++) {
      const [x,y]=points[i-1], [X,Y]=points[i];
      const len=Math.hypot(X-x,Y-y), dx=(X-x)*width/(2*len), dy=(Y-y)*width/(2*len);
      g.quad(point(x-dy,y+dx),point(X-dy,Y+dx),point(X+dy,Y-dx),point(x+dy,y-dx),color);
    }
  }
  const face = z => (x,y) => [x,y,z];
  const chalk = [
    [[-1.25,-1.42],[-1.27,.23],[-1.25,1.81],[-.53,1.84]],
    [[1.26,-1.48],[1.23,.34],[1.24,1.87],[.48,1.88]]
  ];
  function bench(g) {
    const c=colors;
    g.box(0,.81,0,3.2,.075,.78,c.wood);
    for(const x of [-1.33,1.33]) {
      g.pole([x,.035,-.31],[x,.77,.30],.031,c.hardware,5);
      g.pole([x,.035,.31],[x,.77,-.30],.031,c.hardware,5);
      g.box(x,.41,0,.083,.053,.063,c.ink);
      g.box(x,1.29,.30,.06,1.17,.055,c.hardware);
    }
    g.pole([-1.31,.22,.18],[1.31,.22,.18],.021,c.olive,4);
    g.box(0,1.60,.285,3.12,.57,.059,c.teal);
    g.box(.03,1.375,.252,2.84,.023,.012,c.orange);
    for(const path of title)line(g,face(.249),path,.0364,c.cream);
    for(const x of [-1.34,1.34])g.box(x,1.798,.251,.045,.045,.012,c.pale);
    // A salvaged analog meter in a rubber case. Its needle pivots independently.
    g.box(meter.x,1.09,-.108,.84,.48,.362,c.ink);
    g.box(meter.x,1.10,-.288,.71,.39,.017,c.cream);
    const dial=face(-.298);
    for(let i=0;i<=8;i++) {
      const a=angle(i/8), sx=-Math.sin(a), sy=Math.cos(a);
      const inner=i%2?.231:.208;
      line(g,dial,[[meter.x+sx*inner,meter.y+sy*inner],[meter.x+sx*.266,meter.y+sy*.266]],
        i%2?.012:.019,i>=7?c.orange:c.ink);
    }
    g.box(meter.x,meter.y,-.308,.046,.031,.013,c.ink);
    // Three ring-bound card leaves hold the best score. The tape on the left spells out its meaning.
    g.box(cards.x,1.11,-.158,.82,.53,.299,c.teal);
    for(const i of [-1,0,1]){
      const x=cards.x+i*digitPitch;
      g.box(x,1.059,-.313,.173,.263,.012,c.cream);
      g.box(x,1.183,-.323,.017,.045,.013,c.hardware);
    }
    g.box(cards.x,1.282,-.312,.53,.118,.018,c.tape);
    for(const path of bestLabel)line(g,face(-.323),path,.0095,c.ink);
    // A wired microphone sits in a little clamp at the driver's end of the table.
    g.pole([-1.33,.855,-.16],[-1.33,1.09,-.35],.018,c.hardware,5);
    g.pole([-1.33,1.08,-.34],[-1.33,1.14,-.48],.038,c.rubber,7);
    g.pole([-1.33,1.13,-.47],[-1.33,1.157,-.53],.054,c.pale,7);
    g.pole([-1.33,.85,-.11],[-1.12,.86,.15],.013,c.rubber,4);
    g.pole([-1.12,.86,.15],[-.87,.86,.10],.013,c.rubber,4);
  }
  const strokes=[
    [[-.041,.166],[.041,.166]],[[.050,.159],[.050,.093]],[[.050,.073],[.050,.011]],
    [[.041,.004],[-.041,.004]],[[-.050,.011],[-.050,.073]],[[-.050,.093],[-.050,.159]],
    [[-.041,.084],[.041,.084]]
  ];
  const segments=["012345","12","01643","01623","5612","05623","056432","012","0123456","012356"];
  function install(model) {
    model("tailgate-bench",bench);
    model("tailgate-marks",g=>{
      const flat=(x,z)=>[x,.011,z];
      for(const path of chalk)line(g,flat,path,.089,colors.cream);
      for(const x of [-1.24,1.25])line(g,flat,[[x-.13,1.40],[x+.13,1.39]],.064,colors.orange);
    });
    model("tailgate-needle",g=>g.tri([-.017,0,0],[.017,0,0],[0,.214,0],colors.orange));
    segments.forEach((digits,n)=>model("tailgate-card-"+n,g=>{
      for(const ch of digits)line(g,face(0),strokes[Number(ch)],.021,colors.ink);
    }));
  }
  function world(list,see,level=0,best=0) {
    if(!see(desk,76))return;
    list.push(["tailgate-bench",desk.x,floor,desk.z,0],["tailgate-marks",pad.x,floor,pad.z,0]);
    if(!see(desk,31))return;
    list.push(["tailgate-needle",desk.x+meter.x,floor+meter.y,desk.z+meter.z,0,0,angle(level)]);
    const n=score(best);
    const digits= n>=100?[1,0,0]:n>=10?[Math.floor(n/10),n%10]:[n];
    for(let i=0;i<digits.length;i++) {
      list.push(["tailgate-card-"+digits[i],desk.x+cards.x+digitPitch*(i+2-digits.length),floor+cards.y,desk.z+cards.z,0]);
    }
  }
  function map(c,px,py,s,visible,level=0,best=0) {
    if(!visible(px(desk.x),py(desk.z),8*s))return;
    c.save(); c.translate(px(desk.x),py(desk.z)); c.scale(s,s);
    function paint(points,width,color) {
      c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.moveTo(...points[0]);
      for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
      c.stroke();
    }
    function rect(x,z,w,h,color) { c.fillStyle=color; c.fillRect(x,z,w,h); }
    for(const path of chalk)paint(path.map(([x,z])=>[x,desk.z-pad.z-z]),.10,colors.cream);
    for(const x of [-1.24,1.25])paint([[x-.13,desk.z-pad.z-1.4],[x+.13,desk.z-pad.z-1.39]],.07,colors.orange);
    rect(-1.57,-.34,3.26,.82,"rgba(51,57,49,.28)");rect(-1.6,-.39,3.2,.78,colors.wood);
    // The atlas draws scenery in oblique plan. Tip the board and gauge towards the street.
    rect(-1.56,-.69,3.12,.50,colors.teal);
    for(const path of mapTitle)paint(path,.033,colors.cream);
    rect(-1.43,-.249,2.86,.017,colors.orange);
    rect(-1.08,-.11,.86,.45,colors.ink); rect(-1.01,-.06,.72,.35,colors.cream);
    const a=angle(level);
    for(let i=0;i<=4;i++) {
      const t=angle(i/4);
      paint([[meter.x-.23*Math.sin(t),.23-.23*Math.cos(t)],[meter.x-.27*Math.sin(t),.23-.27*Math.cos(t)]],.017,i===4?colors.orange:colors.ink);
    }
    paint([[meter.x,.23],[meter.x-.22*Math.sin(a),.23-.22*Math.cos(a)]],.023,colors.orange);
    rect(cards.x-.41,-.11,.82,.45,colors.teal);
    for(const i of [-1,0,1])rect(cards.x+i*digitPitch-.085,-.005,.170,.269,colors.cream);
    const n=String(score(best));
    for(let i=0;i<n.length;i++)for(const segment of segments[Number(n[i])])
      paint(strokes[Number(segment)].map(([x,y])=>[cards.x+(i+2-n.length)*digitPitch+x,.227-y]),.021,colors.ink);
    paint([[-1.33,-.13],[-1.33,.46]],.043,colors.ink);
    paint([[-1.33,.37],[-1.33,.50]],.095,colors.pale);
    c.restore();
  }
  window.BayTailgateArt={pad,desk,host,audience,people,blocks,install,world,map};
})();
