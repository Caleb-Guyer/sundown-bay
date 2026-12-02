/* The mirror samples the same street geometry and vehicles as the forward view. */
(() => {
  "use strict";
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  class DriversView{
    constructor(){
      this.enabled=false;this.pan=0;this.tilt=-.105;this.mode="auto";
      this.mirrorImage=null;this.mirrorAt=-Infinity;this.mirrorCar=null;this.wingImages=[];this.glance=0;this.lens=0;this.turn=0;this.nextWing=-1;
    }
    center(){this.pan=0;this.tilt=-.105;this.glance=0;}
    glanceToward(side,dt){
      this.glance+=(side-this.glance)*-Math.expm1(-11*dt);
      if(Math.abs(this.glance-side)<.003)this.glance=side;
    }
    seatLook(v){
      const weight=Math.abs(this.glance),wing=BayDriversSeat.wing(v,this.glance);
      return {yaw:this.pan+(wing.pan-this.pan)*weight,pitch:this.tilt+(wing.tilt-this.tilt)*weight};
    }
    look(dx,dy,sense){
      this.pan=clamp(this.pan+clamp(dx,-240,240)*.0033*sense,-2.15,2.15);
      this.tilt=clamp(this.tilt-clamp(dy,-160,160)*.00265*sense,-.70,.62);
    }
    wipers(v,dt,water){
      const before=v.wiper||0,rate=this.mode==="on"?1.15:this.mode==="auto"&&water>.028?.54+water*.76:0;
      v.wiper=rate?before+dt*rate:Math.min(Math.ceil(before),before+dt*1.1);
    }
    changeWipers(){
      const modes=["auto","on","off"];this.mode=modes[(modes.indexOf(this.mode)+1)%modes.length];return this.mode;
    }
    wingEye(body,side,ground){
      const m=BayDriversSeat.wing(body,side),at=BayDoorGeometry.direction(body,m.x,m.y,m.z);
      const ray=BayDoorGeometry.direction(body,m.ray.x,m.ray.y,m.ray.z);
      return {x:body.x+at.x,y:ground+at.y,z:body.z+at.z,yaw:Math.atan2(ray.x,ray.z),pitch:Math.asin(clamp(ray.y,-1,1)),focal:1.72};
    }
    reflect(view,car,ground,t,dusk,hours,draw,body=car){
      if(this.mirrorCar!==car){
        this.mirrorImage=null;this.wingImages=[];this.mirrorAt=-Infinity;this.mirrorCar=car;this.turn=0;this.nextWing=-1;
      }
      const yaw=this.seatLook(car).yaw,side=yaw<0?-1:1,m=BayDriversSeat.wing(car,side);
      const door=Math.abs(yaw-m.pan)<.54&&(Math.abs(this.glance)>.15||Math.abs(yaw)>.48);
      if(!door&&Math.abs(yaw)>.99||t-this.mirrorAt<(view.scale<.8?.24:.14))return;
      let lens=door?side:0;
      // When two glasses are in view, use alternate capture slots for the other
      // lane. Drawing a cached glass costs no additional scene render.
      if(!door&&view.basis&&Math.abs(yaw)<.48&&this.turn++%2===1){
        for(const wing of [this.nextWing,-this.nextWing]){
          const pts=BayDriversSeat.wing(body,wing).glass.map(p=>BayDriversSeat.project(view,body,ground,p));
          if(pts.every(p=>p&&p.depth>.12)&&Math.min(...pts.map(p=>p.x))<innerWidth&&Math.max(...pts.map(p=>p.x))>0&&
            Math.min(...pts.map(p=>p.y))<innerHeight&&Math.max(...pts.map(p=>p.y))>0){lens=wing;this.nextWing=-wing;break;}
        }
      }
      this.lens=lens;
      this.mirrorAt=t;
      const wing=lens&&BayDriversSeat.wing(car,lens);
      const img=wing?(this.wingImages[lens<0?0:1]??=document.createElement("canvas")):(this.mirrorImage??=document.createElement("canvas"));
      const w=wing?160:192,h=wing?92:69;
      if(img.width!==w||img.height!==h){img.width=w;img.height=h;}
      const rear=wing?this.wingEye(body,lens,ground):BayDriving.world(car,0,-bayCarLayout(car.kind).halfLength+.02);
      if(!wing)Object.assign(rear,{y:ground+BayDriversSeat.eye(car).y,yaw:car.yaw+Math.PI,pitch:-.025-(body.pitch||0)*.34,focal:2.69});
      this.sampleRear(view,img,rear,dusk,hours,eye=>draw(eye,lens),true);
    }
    sampleRear(view,img,rear,dusk,hours,draw,flipped){
      const w=view.budgetStreet?img.width:Math.min(view.canvas.width,img.width),h=view.budgetStreet?img.height:Math.min(view.canvas.height,img.height);
      view.begin(rear,dusk,hours,null,null,{w,h},true);
      draw(rear);
      const g=img.getContext("2d");g.save();
      const sky=g.createLinearGradient(0,0,0,img.height*.7);
      if(hours.night>.7){sky.addColorStop(0,"#3c455b");sky.addColorStop(1,"#987f81");}
      else if(hours.rain>.4){sky.addColorStop(0,"#83969b");sky.addColorStop(1,"#c1c0af");}
      else{sky.addColorStop(0,"#9fabb4");sky.addColorStop(1,"#e8c3a5");}
      g.fillStyle=sky;g.fillRect(0,0,img.width,img.height);
      if(flipped){g.translate(img.width,0);g.scale(-1,1);}
      if(view.rasterActive){view.raster.present();g.drawImage(view.raster.canvas,0,0,img.width,img.height);}
      else g.drawImage(view.canvas,0,view.canvas.height-h,w,h,0,0,img.width,img.height);
      g.restore();
    }
    mirror(g,view,v,ground){
      for(const side of [0,-1,1])this.paintGlass(g,view,v,ground,side);
    }
    overhead(g,scene,map,car,body,ground,t){
      if(Math.abs(this.glance)<.55)return;
      const side=Math.sign(this.glance);
      if(!this.mapGlass){
        this.mapGlass=document.createElement("canvas");this.mapGlass.width=160;this.mapGlass.height=88;
        this.mapLane=document.createElement("canvas");this.mapLane.width=192;this.mapLane.height=128;
      }
      if(this.mapVehicle!==car||this.mapSide!==side||t-this.mapAt>=.24){
        this.mapVehicle=car;this.mapSide=side;this.mapAt=t;
        const eye=this.wingEye(body,side,ground),cs=Math.cos(map.rotation),sn=Math.sin(map.rotation);
        const dx=(eye.x-map.cx)*map.scale,dz=(map.cz-eye.z)*map.scale;
        const x0=map.w*.5+cs*dx+sn*dz,y0=map.h*.5-sn*dx+cs*dz;
        const angle=eye.yaw-map.rotation,fx=Math.sin(angle),fy=-Math.cos(angle);
        const lane=this.mapLane,l=lane.getContext("2d"),far=29,k=lane.height/(far*map.scale);
        // Rectify the displayed road about the actual lens, with its left/right reversal.
        l.setTransform(1,0,0,1,0,0);l.fillStyle="#677371";l.fillRect(0,0,lane.width,lane.height);
        l.setTransform(fy*k,-fx*k,-fx*k,-fy*k,lane.width*.5+(-fy*x0+fx*y0)*k,lane.height+(fx*x0+fy*y0)*k);
        l.drawImage(scene,0,0);
        const image=this.mapGlass,b=image.getContext("2d"),w=image.width,h=image.height,pp=lane.height/far;
        b.fillStyle="#b7c1b8";b.fillRect(0,0,w,h);
        const horizon=17,focal=91,height=Math.max(.55,eye.y-ground);
        const rowDistance=row=>Math.min(far-.1,height*focal/Math.max(1,row-horizon));
        for(let row=horizon+1;row<h;row+=3){
          const d=rowDistance(row),d2=rowDistance(row+3),sw=w*d*pp/focal;
          b.drawImage(lane,(lane.width-sw)*.5,lane.height-d*pp,sw,Math.max(1,(d-d2)*pp),0,row,w,3);
        }
      }
      const width=clamp(innerWidth*.20,132,218),height=width*this.mapGlass.height/this.mapGlass.width;
      const x=side<0?18:innerWidth-width-18,y=Math.max(86,innerHeight*.21);
      g.save();g.fillStyle="#2b3537";g.fillRect(x-3,y-3,width+6,height+6);g.drawImage(this.mapGlass,x,y,width,height);g.restore();
    }
    paintGlass(g,view,v,ground,side){
      const im=side?this.wingImages[side<0?0:1]:this.mirrorImage;
      if(!im)return;
      const face=side?BayDriversSeat.wing(v,side).glass:BayDriversSeat.mirror(v);
      const p=face.map(q=>BayDriversSeat.project(view,v,ground,q));
      if(p.some(q=>!q||q.depth<.12))return;
      const [a,b,c,d]=p;
      // Each half meets the slanted passenger glass at its actual projected corners.
      function triangle(o,x,y,second){
        const sign=second?-1:1;
        const xx=sign*(x.x-o.x)/im.width,xy=sign*(x.y-o.y)/im.width;
        const yx=sign*(y.x-o.x)/im.height,yy=sign*(y.y-o.y)/im.height;
        g.save();g.beginPath();g.moveTo(o.x,o.y);g.lineTo(x.x,x.y);g.lineTo(y.x,y.y);g.closePath();g.clip();
        g.transform(xx,xy,yx,yy,second?x.x+y.x-o.x:o.x,second?x.y+y.y-o.y:o.y);
        g.drawImage(im,0,0);g.restore();
      }
      triangle(a,b,d,false);triangle(c,d,b,true);
    }
  }
  window.BayDriversView=DriversView;
})();
