/* Loose packing cases and sidewalk bins. Only struck pieces carry velocity. */
(() => {
  const sites=[[152.1,51,"bin"],[135.7,-112,"bin"],[80.4,-84,"bin"],[-135.9,-54,"case"],[-80.3,-108,"case"],[-101,-8.3,"case"],[135.7,114,"bin"],[8.3,56,"bin"]];
  // The projecting shop windows sit beside the doorways. The shell behind each stays open for visits.
  sites.push([154.6,29.15,"window"],[154.6,33.1,"window"],[80.2,14.1,"window"],
    [152.1,25.3,"board"],[80.2,8.2,"board"],[136,102,"board"],[-117.8,-8.4,"board"],
    [-127,-8.4,"case"],[-129,-8.1,"case"],[152.4,81,"bin"],[-80,-94,"case"]);
  class Stock{
    constructor(saved){this.items=sites.map(([x,z,kind])=>({x,z,kind,at:0,dx:0,dz:0}));this.restore(saved);}
    snapshot(){
      const rows=[];
      this.items.forEach((s,i)=>{if(s.at)rows.push([i,Math.min(550,Math.max(1,Math.round(s.at*10))),Math.round(Math.atan2(s.dx,s.dz)*100)]);});
      return rows;
    }
    restore(rows){
      if(!Array.isArray(rows)||rows.length>sites.length)return;
      for(const s of this.items)s.at=s.dx=s.dz=0;
      for(const row of rows){
        if(!Array.isArray(row)||row.length!==3||!row.every(Number.isInteger))continue;
        const [i,t,a]=row,s=this.items[i];if(!s||t<1||t>550||Math.abs(a)>315)continue;
        s.at=t/10;s.dx=Math.sin(a/100);s.dz=Math.cos(a/100);
      }
    }
    breakItem(s,dx,dz){
      if(s.at)return false;
      const d=Math.hypot(dx,dz)||1;
      s.at=.001;s.dx=dx/d;s.dz=dz/d;
      this.onBreak?.(this.items.indexOf(s),Math.round(Math.atan2(s.dx,s.dz)*100));return true;
    }
    strikeRay(from,end){
      const dx=end.x-from.x,dz=end.z-from.z,span=dx*dx+dz*dz;
      if(span<.01)return;
      for(const s of this.items){
        if(s.at)continue;
        const t=((s.x-from.x)*dx+(s.z-from.z)*dz)/span;
        if(t<0||t>1.005)continue;
        const x=from.x+t*dx,z=from.z+t*dz;
        const top=s.kind==="window"?2.3:s.kind==="board"?1.55:s.kind==="bin"?1.02:.60;
        const y=from.y+1.2+(end.y-from.y-1.2)*t-(s.ground||0);
        if(y>=0&&y<=top&&Math.abs(x-s.x)<.58&&Math.abs(z-s.z)<(s.kind==="window"?1.25:.55))this.breakItem(s,dx,dz);
      }
    }
    step(v,dt){
      for(const s of this.items){
        if(s.at){
          s.at+=dt;
          if(s.at>55&&(!v||Math.hypot(s.x-v.x,s.z-v.z)>16)){s.at=s.dx=s.dz=0;}
          continue;
        }
        if(!v||Math.abs(v.speed)<4||Math.abs(v.x-s.x)>4||Math.abs(v.z-s.z)>4||BayDriving.clearance(v,s)>.32)continue;
        this.breakItem(s,Math.sin(v.yaw)*Math.sign(v.speed),Math.cos(v.yaw)*Math.sign(v.speed));
      }
    }
    world(list,model,see,ground){
      for(const s of this.items){
        if(!see(s,62))continue;
        const y=s.ground??(s.ground=ground(s.x,s.z)),u=s.at?1-Math.exp(-s.at*3.8):0,h=Math.sin(u*Math.PI)*.75;
        if(s.kind==="window"||s.kind==="board"){
          const pane=s.kind==="window",id=pane?"curb/shop-window":"curb/shop-board";
          model(id,g=>{
            if(pane){
              g.box(0,1.34,0,.14,1.78,2.46,"#655a48");g.box(-.09,1.34,0,.06,1.57,2.24,"#84b3ad");
              g.box(-.13,1.34,0,.04,1.59,.07,"#dbcba6");g.box(-.14,.5,0,.27,.11,2.54,"#b5a17e");
            }else{
              for(const z of [-.35,.35])g.box(0,.52,z,.12,1.03,.1,"#aa7856");
              g.box(0,.83,0,.13,.87,.82,"#304b4e");for(const y of [.67,.87,1.05])g.box(-.08,y,0,.03,.035,.52,"#e7d39f");
            }
          });
          model("curb/window-chip",g=>g.box(0,.016,0,.21,.032,.13,"#94c3bb"));
          if(!s.at)list.push([id,s.x,y,s.z]);
          else if(pane){for(let i=0;i<7;i++)list.push(["curb/window-chip",s.x-.18-(i%3)*.23*u,y+.025+h*.3,s.z+(i-3)*.34,i*1.83]);}
          else list.push([id,s.x+s.dx*u,y+.15*u,s.z+s.dz*u,Math.atan2(s.dx,s.dz),1.52*u]);
        }else if(s.kind==="bin"){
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
        if(s.kind==="window"||s.kind==="board"){
          c.fillStyle=s.at?"#9fa99b":s.kind==="window"?"#85b2a8":"#765c48";
          c.fillRect(px(s.x+s.dx*u)-.24*scale,py(s.z+s.dz*u)-.65*scale,.48*scale,1.3*scale);
        }else if(s.kind==="bin"){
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
