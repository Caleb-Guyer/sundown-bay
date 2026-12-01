(() => {
  "use strict";
  const door={x:-78,z:-52,yaw:Math.PI/2,name:"County booking desk",kind:"station"};
  function clear(x,z,r){return Math.abs(x)<2.7-r&&z> -3.1+r&&z<1.8-r;}
  function draw(view,model){
    model("county/cell",g=>{
      g.box(0,-.12,0,6,.24,7,"#807d73");g.box(0,3.17,0,6,.24,7,"#8b9388");
      for(const x of [-2.95,2.95])g.box(x,1.48,0,.16,3.1,7,"#98a99f");
      g.box(0,1.48,-3.27,6,3.1,.15,"#9da99f");g.box(0,1.45,3.39,6,3.1,.14,"#b5b4a0");
      for(let x=-2.75;x<3;x+=.36)g.box(x,1.5,1.98,.055,3,.06,"#435550");
      for(const y of [.12,1.3,2.82])g.box(0,y,1.98,5.8,.065,.09,"#51635b");
      g.box(-1.9,.43,-.63,.68,.14,2.75,"#776256");g.box(1.65,1.0,2.65,1.85,.17,.68,"#a38569");
      g.box(.65,1.23,1.94,.21,.25,.10,"#c09f6e");g.box(0,3.01,0,1.48,.09,.34,"#eeeacc");
    });
    view.draw("county/cell");
  }
  function map(c,r){
    const w=c.canvas.width,h=c.canvas.height,s=Math.min(w/8,h/8);
    c.fillStyle="#46534e";c.fillRect(0,0,w,h);c.save();c.translate(w/2,h/2);c.scale(s,-s);
    c.fillStyle="#a7ad9f";c.fillRect(-2.85,-3.16,5.7,5.15);c.fillStyle="#425550";c.fillRect(-2.85,1.87,5.7,.13);
    c.fillStyle="#e8c89d";c.beginPath();c.arc(r.x,r.z,.19,0,Math.PI*2);c.fill();c.restore();
  }
  window.BayLockup={door,clear,draw,map};
})();
