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
    const beat=t*Math.PI*.92+i*2.2;
    return {x:poles[i]+Math.sin(beat)*.43,z:3+Math.cos(beat)*.43,
      y:1.43+.51*Math.sin(beat*.5+i),yaw:beat+Math.PI/2,pitch:.30*Math.sin(beat*2)};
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
      for(let i=-8;i<=8;i++)g.box(i*.55,2.26,5.03,.29,3.9,.18,i%2?"#813c52":"#a95567");
      for(const x of poles){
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
      // A two-tone toe cap, rubber welt, raised tongue, heel collar and three laces.
      g.box(0,.08,.05,.42,.13,.89,"#ead7b3");g.box(0,.18,.26,.40,.14,.43,ink);
      g.box(0,.29,-.08,.37,.32,.43,ink);g.box(0,.37,-.29,.39,.38,.2,ink);
      g.box(0,.57,-.29,.28,.018,.13,"#463947");g.box(0,.23,.44,.34,.09,.13,"#f4dfb9");
      for(let j=0;j<3;j++)g.box(0,.465-j*.033,-.17+j*.1,.29,.032,.042,"#f8dfb0");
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
      c.save();c.translate(p.x,p.z);c.rotate(-p.yaw);c.fillStyle=uppers[i];c.fillRect(-.22,-.4,.44,.89);c.fillStyle="#fff1cc";c.fillRect(-.19,.28,.38,.15);c.restore();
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
