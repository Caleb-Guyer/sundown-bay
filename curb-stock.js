/* Loose packing cases and sidewalk bins. Only struck pieces carry velocity. */
(() => {
  const sites=[[152.1,51,"bin"],[135.7,-112,"bin"],[80.4,-84,"bin"],[-135.9,-54,"case"],[-80.3,-108,"case"],[-101,-8.3,"case"],[135.7,114,"bin"],[8.3,56,"bin"]];
  class Stock{
    constructor(){this.items=sites.map(([x,z,kind])=>({x,z,kind,at:0,dx:0,dz:0}));}
    step(v,dt){
      for(const s of this.items){
        if(s.at){
          s.at+=dt;
          if(s.at>55&&(!v||Math.hypot(s.x-v.x,s.z-v.z)>16)){s.at=s.dx=s.dz=0;}
          continue;
        }
        if(!v||Math.abs(v.speed)<4||Math.abs(v.x-s.x)>4||Math.abs(v.z-s.z)>4||BayDriving.clearance(v,s)>.32)continue;
        s.at=.001;s.dx=Math.sin(v.yaw)*Math.sign(v.speed);s.dz=Math.cos(v.yaw)*Math.sign(v.speed);
      }
    }
    world(list,model,see,ground){
      for(const s of this.items){
        if(!see(s,62))continue;
        const y=s.ground??(s.ground=ground(s.x,s.z)),u=s.at?1-Math.exp(-s.at*3.8):0,h=Math.sin(u*Math.PI)*.75;
        if(s.kind==="bin"){
          model("curb/bin",g=>{g.cyl(0,.46,0,.29,.34,.81,9,"#567e72");g.cyl(0,.85,0,.35,.32,.07,9,"#719184");});
          model("curb/lid",g=>g.cyl(0,.035,0,.35,.32,.065,9,"#84988a"));
          list.push(["curb/bin",s.x+s.dx*u,y+u*.36,s.z+s.dz*u,Math.atan2(s.dx,s.dz),u*1.62],
            ["curb/lid",s.x+s.dx*u*2.5,y+.91*(1-u)+h,s.z+s.dz*u*2.5,u*4,u*3]);
        }else{
          model("curb/slat",g=>g.box(0,.03,0,.76,.06,.17,"#bc916a"));
          model("curb/packing",g=>{g.box(0,.25,0,.75,.50,.56,"#a97e53");for(const x of [-.28,.28])g.box(x,.25,0,.075,.54,.60,"#ceab7e");});
          if(!s.at)list.push(["curb/packing",s.x,y,s.z,.13]);
          else for(let i=0;i<5;i++){const d=.55+i*.29;list.push(["curb/slat",s.x+(s.dx*d+Math.cos(i*4)*.65)*u,y+.04+h/(i+1),s.z+(s.dz*d+Math.sin(i*4)*.65)*u,i*1.35+u,0]);}
        }
      }
    }
    map(c,px,py,scale,visible){
      for(const s of this.items){
        if(!visible(px(s.x),py(s.z),4*scale))continue;
        const u=s.at?1-Math.exp(-s.at*3.8):0;
        if(s.kind==="bin"){
          const x=px(s.x+s.dx*u),y=py(s.z+s.dz*u);
          c.fillStyle="#567e72";c.beginPath();c.arc(x,y,.34*scale,0,Math.PI*2);c.fill();
          c.fillStyle="#84988a";c.beginPath();c.arc(px(s.x+s.dx*u*2.5),py(s.z+s.dz*u*2.5),.31*scale,0,Math.PI*2);c.fill();
        }else if(!s.at){
          c.fillStyle="#a97e53";c.fillRect(px(s.x-.375),py(s.z+.28),.75*scale,.56*scale);
          for(const side of [-.28,.28]){c.fillStyle="#ceab7e";c.fillRect(px(s.x+side-.04),py(s.z+.30),.08*scale,.60*scale);}
        }else{
          c.fillStyle="#bc916a";
          for(let i=0;i<5;i++){
            const d=.55+i*.29,x=s.x+(s.dx*d+Math.cos(i*4)*.65)*u,z=s.z+(s.dz*d+Math.sin(i*4)*.65)*u;
            c.save();c.translate(px(x),py(z));c.rotate(i*1.35+u);c.fillRect(-.38*scale,-.085*scale,.76*scale,.17*scale);c.restore();
          }
        }
      }
    }
  }
  window.BayCurbStock=Stock;
})();
