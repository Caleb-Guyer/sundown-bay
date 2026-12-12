/* Perspective Street renderer for devices that miss their frame budget.
   Keep the original triangle paint, camera, moving meshes and per-pixel depth. */
(() => {
  "use strict";
  const near=.13, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const rgba=(r,g,b)=>(255<<24)|(clamp(b,0,255)<<16)|(clamp(g,0,255)<<8)|clamp(r,0,255);
  const point=()=>new Float64Array(5);
  const tiers=[0,.025,.13,.56,2.4,8];
  // Upload one small opaque picture. The compositor can scale the texture
  // directly, without repainting the whole CSS-sized canvas behind the HUD.
  class FramePresenter{
    constructor(gl){
      this.gl=gl;
      const make=(kind,source)=>{
        const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);return shader;
      };
      const vertex=make(gl.VERTEX_SHADER,"attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0.,1.);}");
      const fragment=make(gl.FRAGMENT_SHADER,"precision mediump float;varying vec2 uv;uniform sampler2D frame;void main(){gl_FragColor=texture2D(frame,uv);}");
      const program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);
      gl.bindAttribLocation(program,0,"p");gl.linkProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("Street presentation shader could not link");
      gl.useProgram(program);gl.uniform1i(gl.getUniformLocation(program,"frame"),0);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
      for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    }
    present(image){
      const gl=this.gl,w=image.width,h=image.height;
      if(w!==this.width||h!==this.height){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        this.width=w;this.height=h;gl.viewport(0,0,w,h);
      }
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,image.data);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
  }
  // Static city triangles are consecutive triples. Keep a single starting
  // offset per triangle in each cell, in original encounter and paint order.
  function tileGroups(data){
    const rows=new Map(),groups=[];
    let row,cell,previousX,previousZ;
    const {min,max,floor,hypot}=Math;
    for(let a=0;a+17<data.length;a+=18){
      const x0=min(data[a],data[a+6],data[a+12]),x1=max(data[a],data[a+6],data[a+12]);
      const z0=min(data[a+2],data[a+8],data[a+14]),z1=max(data[a+2],data[a+8],data[a+14]);
      const wide=x1-x0>48||z1-z0>48,tx=wide?Infinity:floor((x0+x1)/48),tz=wide?Infinity:floor((z0+z1)/48);
      if(tz!==previousZ||tx!==previousX){
        if(tz!==previousZ){row=rows.get(tz);if(!row){row=new Map();rows.set(tz,row);}}
        previousZ=tz;previousX=tx;cell=row.get(tx);
        if(!cell){
          cell={x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity,z0:Infinity,z1:-Infinity,starts:[]};
          row.set(tx,cell);groups.push(cell);
        }
      }
      cell.x0=min(cell.x0,x0);cell.x1=max(cell.x1,x1);
      cell.y0=min(cell.y0,data[a+1],data[a+7],data[a+13]);cell.y1=max(cell.y1,data[a+1],data[a+7],data[a+13]);
      cell.z0=min(cell.z0,z0);cell.z1=max(cell.z1,z1);
      cell.starts.push(a);
    }
    return groups.map(g=>{
      const hw=(g.x1-g.x0)*.5,hh=(g.y1-g.y0)*.5,hd=(g.z1-g.z0)*.5,offsets=Uint32Array.from(g.starts);
      return {x:g.x0+hw,y:g.y0+hh,z:g.z0+hd,hw:hw+.002,hh:hh+.002,hd:hd+.002,r:hypot(hw,hh,hd)+.004,offsets,data,lods:[]};
    });
  }
  function groupsFor(data,indices,tiled,changing){
    if(tiled&&!indices)return tileGroups(data);
    const cells=new Map(),count=indices?.length??data.length/6;
    const ranks=!tiled&&!changing?new Uint8Array(Math.floor(count/3)):null,counts=ranks?new Uint32Array(tiers.length):null;
    const {min,max,floor,hypot,abs}=Math;
    let previousX,previousZ,cell;
    for(let i=0;i+2<count;i+=3){
      const a=6*(indices?indices[i]:i),b=6*(indices?indices[i+1]:i+1),c=6*(indices?indices[i+2]:i+2);
      const ax=data[a],ay=data[a+1],az=data[a+2],ux=data[b]-ax,uy=data[b+1]-ay,uz=data[b+2]-az;
      const vx=data[c]-ax,vy=data[c+1]-ay,vz=data[c+2]-az;
      const minX=ax+min(0,ux,vx),maxX=ax+max(0,ux,vx),minZ=az+min(0,uz,vz),maxZ=az+max(0,uz,vz);
      const wide=tiled&&(maxX-minX>48||maxZ-minZ>48);
      const tx=wide?Infinity:tiled?floor((minX+maxX)/48):0,tz=wide?Infinity:tiled?floor((minZ+maxZ)/48):0;
      if(tx!==previousX||tz!==previousZ){
        previousX=tx;previousZ=tz;
        const key=tx+","+tz;
        cell=cells.get(key);
        if(!cell){
          cell={x0:Infinity,y0:Infinity,z0:Infinity,x1:-Infinity,y1:-Infinity,z1:-Infinity,
            lods:tiled?tiers.map(()=>[]):[]};
          cells.set(key,cell);
        }
      }
      cell.x0=min(cell.x0,minX);cell.x1=max(cell.x1,maxX);
      cell.z0=min(cell.z0,minZ);cell.z1=max(cell.z1,maxZ);
      cell.y0=min(cell.y0,ay,ay+uy,ay+vy);cell.y1=max(cell.y1,ay,ay+uy,ay+vy);
      if(changing)continue;
      const area=hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);
      // Long thin edges include road markings, railings and lamp posts.
      const importance=max(area,max(maxX-minX,maxZ-minZ,abs(uy),abs(vy))**2*.012);
      if(ranks){
        let rank=tiers.length-1;while(rank>0&&importance<tiers[rank])rank--;
        ranks[i/3]=rank;counts[rank]++;continue;
      }
      for(let level=0;level<tiers.length&&importance>=tiers[level];level++)cell.lods[level].push(a,b,c);
    }
    if(counts)for(let i=counts.length-2;i>=0;i--)counts[i]+=counts[i+1];
    const result=[];
    for(const c of cells.values()){
      const hw=(c.x1-c.x0)*.5,hh=(c.y1-c.y0)*.5,hd=(c.z1-c.z0)*.5;
      result.push({x:c.x0+hw,y:c.y0+hh,z:c.z0+hd,hw:hw+.002,hh:hh+.002,hd:hd+.002,
        r:hypot(hw,hh,hd)+.004,lods:c.lods.map(v=>Uint32Array.from(v)),data:tiled?null:data,ranks,counts,order:indices});
    }
    return result;
  }
  let consecutive=new Uint32Array(0);
  function meshIndices(group,level){
    if(group.lods[level])return group.lods[level];
    const data=group.data,count=data.length/6;
    if(level===0&&group.offsets)return group.lods[0]=group.offsets;
    if(level===0&&group.order)return group.lods[0]=Uint32Array.from(group.order,i=>i*6);
    if(level===0&&!group.offsets&&!group.order){
      if(consecutive.length<count){
        const old=consecutive;consecutive=new Uint32Array(Math.max(count,old.length*2));
        consecutive.set(old);for(let i=old.length;i<consecutive.length;i++)consecutive[i]=i*6;
      }
      return group.lods[0]=consecutive.subarray(0,count);
    }
    if(group.ranks){
      // Rank the first pose once. Later animation changes positions while its
      // original corner order and distance thresholds remain fixed.
      const list=new Uint32Array(group.counts[level]*3),order=group.order;
      for(let i=0,j=0;i<group.ranks.length;i++)if(group.ranks[i]>=level){
        const k=i*3;
        list[j++]=(order?order[k]:k)*6;list[j++]=(order?order[k+1]:k+1)*6;list[j++]=(order?order[k+2]:k+2)*6;
      }
      return group.lods[level]=list;
    }
    const out=[],threshold=tiers[level],areaSquared=threshold*threshold;
    // A city tile retains only its authored triangle offsets until it enters
    // the camera at a given detail level. All three corners are consecutive.
    const offsets=group.offsets,triangles=offsets?offsets.length:Math.floor(count/3);
    for(let i=0;i<triangles;i++){
      const a=offsets?offsets[i]:i*18,b=a+6,c=a+12;
      const ux=data[b]-data[a],uy=data[b+1]-data[a+1],uz=data[b+2]-data[a+2];
      const vx=data[c]-data[a],vy=data[c+1]-data[a+1],vz=data[c+2]-data[a+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      if(nx*nx+ny*ny+nz*nz<areaSquared){
        const span=Math.max(Math.abs(ux),Math.abs(vx),Math.abs(ux-vx),Math.abs(uz),Math.abs(vz),Math.abs(uz-vz),Math.abs(uy),Math.abs(vy));
        if(span*span*.012<threshold)continue;
      }
      if(offsets)out.push(a);else out.push(a,b,c);
    }
    return group.lods[level]=Uint32Array.from(out);
  }
  function sampledPrint(source,revision){
    const bytes=source.pixels.byteOffset%4?source.pixels.slice():source.pixels;
    let w=source.width,h=source.height;
    let colors=new Uint32Array(bytes.buffer,bytes.byteOffset,w*h);
    const levels=[{w,h,colors}];
    // A portrait seen from the back of the room may span just six pixels.
    // Filter its source once so eyes and lips stay stable as the dancer turns.
    while(w>1&&h>1&&!(w%2)&&!(h%2)){
      const nw=w/2,nh=h/2,next=new Uint32Array(nw*nh);
      for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){
        const i=2*(y*w+x),a=colors[i],b=colors[i+1],c=colors[i+w],d=colors[i+w+1];
        const rb=(((a&0xff00ff)+(b&0xff00ff)+(c&0xff00ff)+(d&0xff00ff))>>>2)&0xff00ff;
        const green=(((a&0xff00)+(b&0xff00)+(c&0xff00)+(d&0xff00))>>>2)&0xff00;
        next[y*nw+x]=0xff000000|rb|green;
      }
      w=nw;h=nh;colors=next;levels.push({w,h,colors});
    }
    return {...levels[0],levels,revision};
  }
  class StreetRaster{
    constructor(canvas,softwareDisplay=false){
      this.canvas=canvas;
      this.displaySurface=softwareDisplay&&canvas.id==="streetRaster"?canvas:null;
      const contextOptions={alpha:false,willReadFrequently:true};
      // Keep the visible 2D frame in the page compositor with its HUD.
      // A low-latency front buffer can disappear under a transformed game frame.
      const replaceSurface=()=>{
        const next=canvas.cloneNode(false);canvas.replaceWith(next);
        if(this.displaySurface)this.displaySurface=next;
        this.canvas=canvas=next;this.presenter=null;this.ctx=next.getContext("2d",contextOptions);
        this.width=this.height=0;
      };
      if(this.displaySurface&&typeof canvas.transferControlToOffscreen==="function"){
        let output;
        try{
          output=canvas.transferControlToOffscreen();
          this.ctx=output.getContext("2d",{...contextOptions,desynchronized:true});
        }catch{/* An embedded browser can expose transfer but refuse the context. */}
        if(this.ctx){
          this.canvas=output;
          output.addEventListener("contextlost",replaceSurface,{once:true});
        }else if(output)replaceSurface();
      }
      if(this.displaySurface&&!this.ctx)this.ctx=canvas.getContext("2d",contextOptions);
      if(!this.ctx&&canvas.id==="streetRaster"){
        const gl=canvas.getContext("webgl",{alpha:false,antialias:false,depth:false,stencil:false,desynchronized:true,powerPreference:"low-power"});
        if(gl){
          try{this.presenter=new FramePresenter(gl);canvas.addEventListener("webglcontextlost",replaceSurface,{once:true});}
          catch{replaceSurface();}
        }
      }
      if(!this.presenter&&!this.ctx)this.ctx=canvas.getContext("2d",contextOptions);
      this.geometry=new WeakMap();this.p=[point(),point(),point()];this.clip=[point(),point(),point(),point()];
      this.matrix=new Float64Array(12);this.prints=new WeakMap();
    }
    begin(view,camera,dusk,weather,inset=null){
      this.view=view;const basis=view.basis,aspect=innerWidth/innerHeight;
      // When the compositor is struggling the fitted picture can be much
      // smaller than the viewport. Size the backing store for the picture.
      // Keep the near field, mirrors and all projected UI at their usual LOD.
      const compact=view.softwareDisplay&&!inset&&view.frameFit<=.70&&innerWidth>=1000&&innerHeight>=500;
      const width=inset?.w||Math.min(368,Math.max(248,Math.round(innerWidth*(view.scale||.65)*(view.widthScale??1)*.42*(compact?.84:1)))),height=inset?.h||Math.max(2,Math.round(width/aspect));
      this.detailScale=compact?1.52:view.softwareDisplay?1.22:1;
      // Keep the display canvas at the opaque pixel buffer's native size.
      // Its transform covers the original viewport without stretching the HUD.
      if(!inset&&this.displaySurface&&(this.width!==width||this.height!==height||this.displayWidth!==innerWidth||this.displayHeight!==innerHeight)){
        const style=this.displaySurface.style;
        style.width=width+"px";style.height=height+"px";
        style.transformOrigin="0 0";style.willChange="transform";
        style.transform="scale("+innerWidth/width+","+innerHeight/height+")";
        this.displayWidth=innerWidth;this.displayHeight=innerHeight;
      }
      if(this.width!==width||this.height!==height){
        const canvas=this.canvas;
        if(canvas.width!==width)canvas.width=width;
        if(canvas.height!==height)canvas.height=height;
        this.width=width;this.height=height;canvas.bayFrameAspect=width/height;
        this.image=this.presenter?new ImageData(width,height):this.ctx.createImageData(width,height);this.pixels=new Uint32Array(this.image.data.buffer);
        this.depth=new Float32Array(width*height);
      }
      this.focal=basis.f*height*.5;this.depth.fill(0);
      this.night=Math.max(dusk||0,weather?.night||0);this.wet=weather?.rain||0;
      const night=this.night,rain=this.wet,horizon=height/2+Math.tan(camera.pitch)*this.focal;
      const skyLight=1-.70*night,storm=1-.35*rain;
      let palette=null;
      if(Number.isFinite(weather?.minute)&&window.BaySky){
        const minute=((Math.floor(weather.minute)%1440)+1440)%1440,ambient=weather.night||0;
        const forced=clamp((night-ambient)/Math.max(.001,1-ambient),0,1);
        const key=minute+":"+Math.round(rain*32)+":"+Math.round(forced*32);
        if(key!==this.skyKey){
          const bands=BaySky.ramp(minute,night,forced,rain);this.skyKey=key;this.skyInk??=new Uint32Array(256);
          for(let i=0,j=1;i<256;i++){
            const f=i/255;while(j<bands.length-1&&bands[j][0]<f)j++;
            const [lo,a]=bands[j-1],[hi,b]=bands[j],u=(f-lo)/(hi-lo);
            this.skyInk[i]=rgba(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u);
          }
        }
        palette=this.skyInk;
      }
      for(let row=0;row<height;row++){
        const f=clamp(1-(horizon-row)/(height*.86),0,1);
        const col=palette?palette[clamp(Math.round(255*((row-horizon)/height+1.08)/1.20),0,255)]:
          rgba((71+175*f)*skyLight*storm,(115+80*f)*skyLight*storm,(156+15*f)*(1-.55*night)*storm);
        this.pixels.fill(col,row*width,(row+1)*width);
      }
      if(weather?.sun&&weather.sun.y>-.06&&rain<.8){
        const s=weather.sun,p=view.project(camera.x+s.x*700,camera.y+s.y*700,camera.z+s.z*700);
        if(p){const x=p.x*width/innerWidth,y=p.y*height/innerHeight,r=height*.025;
          for(let j=Math.max(0,Math.ceil(y-r));j<=Math.min(height-1,Math.floor(y+r));j++){
            const dx=Math.sqrt(Math.max(0,r*r-(j-y)**2));
            this.pixels.fill(rgba(255,226,169),j*width+clamp(Math.ceil(x-dx),0,width),j*width+clamp(Math.ceil(x+dx),0,width));
          }
        }
      }
    }
    transform(x,y,z,yaw,tilt,roll){
      const {sn,cs,sp,cp,camera}=this.view.basis,m=this.matrix;
      const ca=Math.cos(yaw),sa=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt),cr=Math.cos(roll),sr=Math.sin(roll);
      const axis=(i,u,h,n)=>{
        const forward=u*sn+n*cs;m[i]=u*cs-n*sn;m[4+i]=h*cp-forward*sp;m[8+i]=forward*cp+h*sp;
      };
      axis(0,cr*ca,sr,-cr*sa);
      axis(1,-sr*ct*ca+st*sa,cr*ct,sr*ct*sa+st*ca);
      axis(2,sr*st*ca+ct*sa,-cr*st,-sr*st*sa+ct*ca);
      axis(3,x-camera.x,y-camera.y,z-camera.z);
    }
    vertex(data,i,p){
      const m=this.matrix,x=data[i],y=data[i+1],z=data[i+2];
      p[0]=m[0]*x+m[1]*y+m[2]*z+m[3];p[1]=m[4]*x+m[5]*y+m[6]*z+m[7];p[2]=m[8]*x+m[9]*y+m[10]*z+m[11];
    }
    draw(name,x=0,y=0,z=0,yaw=0,tilt=0,roll=0,glow=0,vehicle=null,door=0,vapor=0){
      const view=this.view,model=view.models.get(name)||view.loadModel?.(name);
      if(!model?.count||!view.inFrame(model.bounds,x,y,z,yaw,tilt,roll,model.dynamic?2:0))return;
      let data=view.cpu.get(name);
      if(vehicle?.damage){const damaged=BayBodyworkArt.buffer(view,name,vehicle,door);if(damaged?.data)data=damaged.data;}
      let groups=this.geometry.get(data);
      const changing=model.dynamic&&!model.actor&&!model.packedPose;
      if(!groups){
        const bounds=model.bounds,order=view.poseIndices?.get(name),tiled=!model.dynamic&&bounds?.r>15;
        // Hulls, street furniture and people are already bounded when registered.
        // Prepare only the detail actually requested at this viewing distance.
        if(bounds&&!model.dynamic&&!tiled&&!vehicle?.damage&&!order){
          // meshBounds pads its radius by .035 m; raster groups use .004 m.
          groups=[{...bounds,r:bounds.r-.031,data,lods:[]}];
        }else groups=groupsFor(data,order,tiled,changing);
        this.geometry.set(data,groups);
      }
      const m=this.matrix;this.transform(x,y,z,yaw,tilt,roll);
      const beam=name==="air-beam",responseLamp=name==="rescue-four-flash1"||name==="rescue-four-flash-1";
      const basis=view.basis,dark=this.night,gain=1-.49*dark+.28*glow,wet=this.wet;
      const red=255*gain*(1-.1*wet),green=253*gain,blue=250*(gain+.085*dark);
      const [a,b,c]=this.p;
      for(const group of groups){
        const {x:u,y:h,z:n}=group,r=group.r+(model.dynamic?2:0),d=m[8]*u+m[9]*h+m[10]*n+m[11];
        if(!changing&&(d+r<near||d-r>600||Math.abs(m[0]*u+m[1]*h+m[2]*n+m[3])>d*basis.horizontal+r*basis.xMargin||
          Math.abs(m[4]*u+m[5]*h+m[6]*n+m[7])>d*basis.vertical+r*basis.yMargin))continue;
        if(groups.length>1&&!view.inFrame(group,x,y,z,yaw,tilt,roll))continue;
        const gap=d-r,detailRange=gap<14&&view.softwareDisplay?gap*1.22:gap*this.detailScale;
        // Each ambulance lens is smaller than the trim cutoff but still flashes across the street.
        const lod=changing||detailRange<7||this.texture?.levels||responseLamp&&gap<40||model.keepSilhouette&&gap<75?0:detailRange<17?1:detailRange<32?2:detailRange<65?3:detailRange<120?4:5;
        const indices=group.lods[lod]||meshIndices(group,lod),fog=clamp((gap-58)/400,0,.55),light=1-fog;
        const packed=!!group.offsets,stride=packed?1:3;
        // Adjacent faces often share their paint. Distance and lamps are constant within this group.
        let lastRed=NaN,lastGreen,lastBlue,ink=0;
        for(let j=0;j<indices.length;j+=stride){
          const ia=indices[j],ib=packed?ia+6:indices[j+1],ic=packed?ia+12:indices[j+2];
          const opacity=beam?(data[ia+3]+data[ib+3]+data[ic+3])/3:vapor;
          if(beam&&opacity<.002)continue;
          this.vertex(data,ia,a);this.vertex(data,ib,b);this.vertex(data,ic,c);
          if(a[2]<=near&&b[2]<=near&&c[2]<=near)continue;
          if(this.texture){a[3]=data[ia+3];a[4]=data[ia+4];b[3]=data[ib+3];b[4]=data[ib+4];c[3]=data[ic+3];c[4]=data[ic+4];}
          else if(beam){a[3]=256*data[ia+3];b[3]=256*data[ib+3];c[3]=256*data[ic+3];}
          if(!beam&&!this.texture){
            const r=data[ia+3],g=data[ia+4],b=data[ia+5];
            if(r!==lastRed||g!==lastGreen||b!==lastBlue){
              const material=Math.floor((r+.25)*.5),lamp=material>=4&&material<=6?dark*.50:0;
              ink=rgba((r-2*material)*(red+lamp*255)*light+fog*135,g*(green+lamp*220)*light+fog*146,
                b*(blue+lamp*165)*light+fog*150);
              lastRed=r;lastGreen=g;lastBlue=b;
            }
          }
          if(a[2]>near&&b[2]>near&&c[2]>near)this.triangle(a,b,c,ink,beam?-opacity:opacity);
          else this.clipped(ink,beam?-opacity:opacity);
        }
      }
    }
    clipped(color,blend){
      let num=0,prev=this.p[2];
      for(const p of this.p){
        if((prev[2]>near)!==(p[2]>near)){
          const t=(near-prev[2])/(p[2]-prev[2]),q=this.clip[num++];
          q[0]=prev[0]+t*(p[0]-prev[0]);q[1]=prev[1]+t*(p[1]-prev[1]);q[2]=near;
          if(this.texture||blend<0)q[3]=prev[3]+t*(p[3]-prev[3]);
          if(this.texture)q[4]=prev[4]+t*(p[4]-prev[4]);
        }
        if(p[2]>near)this.clip[num++].set(p);
        prev=p;
      }
      for(let i=2;i<num;i++)this.triangle(this.clip[0],this.clip[i-1],this.clip[i],color,blend);
    }
    triangle(a,b,c,color,blend){
      const w=this.width,h=this.height,f=this.focal;
      let za=1/a[2],zb=1/b[2],zc=1/c[2];
      let ax=w*.5+a[0]*f*za,bx=w*.5+b[0]*f*zb,cx=w*.5+c[0]*f*zc;
      let ay=h*.5-a[1]*f*za,by=h*.5-b[1]*f*zb,cy=h*.5-c[1]*f*zc;
      // Spans include the left sample and exclude the right. Distant trim often
      // sits entirely between pixel centers and needs no slopes or depth test.
      const firstColumn=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5));
      const start=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),end=Math.min(h,Math.ceil(Math.max(ay,by,cy)-.5));
      if(start>=end||firstColumn>=w||firstColumn+.5>=Math.max(ax,bx,cx))return;
      let t;
      if(ay>by){t=ay;ay=by;by=t;t=ax;ax=bx;bx=t;t=za;za=zb;zb=t;t=a;a=b;b=t;}
      if(by>cy){t=by;by=cy;cy=t;t=bx;bx=cx;cx=t;t=zb;zb=zc;zc=t;t=b;b=c;c=t;}
      if(ay>by){t=ay;ay=by;by=t;t=ax;ax=bx;bx=t;t=za;za=zb;zb=t;t=a;a=b;b=t;}
      const dy=cy-ay,area=(bx-ax)*dy-(cx-ax)*(by-ay);
      if(Math.abs(area)<.14||dy<.001)return;
      const dzdx=((zb-za)*dy-(zc-za)*(by-ay))/area,dzdy=((bx-ax)*(zc-za)-(cx-ax)*(zb-za))/area;
      const long=(cx-ax)/dy,upper=by>ay?(bx-ax)/(by-ay):0,lower=cy>by?(cx-bx)/(cy-by):0;
      const depth=this.depth,pixels=this.pixels;
      let texture=this.texture,ua,va,ux,uy,vx,vy;
      const beam=blend<0;
      if(texture||beam){
        ua=a[3]*za;
        const ub=b[3]*zb-ua,uc=c[3]*zc-ua;
        ux=(ub*dy-uc*(by-ay))/area;uy=((bx-ax)*uc-(cx-ax)*ub)/area;
      }
      if(texture){
        va=a[4]*za;
        const vb=b[4]*zb-va,vc=c[4]*zc-va;
        vx=(vb*dy-vc*(by-ay))/area;vy=((bx-ax)*vc-(cx-ax)*vb)/area;
        if(texture.levels){
          const span=Math.max(Math.abs(ux-a[3]*dzdx)*texture.w,Math.abs(uy-a[3]*dzdy)*texture.w,
            Math.abs(vx-a[4]*dzdx)*texture.h,Math.abs(vy-a[4]*dzdy)*texture.h)/za;
          const level=clamp(Math.floor(Math.log2(Math.max(1,span))+.35),0,texture.levels.length-1);
          texture=texture.levels[level];
        }
      }
      for(let row=start;row<end;row++){
        const sy=row+.5,l=ax+(sy-ay)*long,r=sy<by?ax+(sy-ay)*upper:bx+(sy-by)*lower;
        const left=Math.max(0,Math.ceil(Math.min(l,r)-.5)),right=Math.min(w,Math.ceil(Math.max(l,r)-.5));
        if(right<=left)continue;
        let z=za+(sy-ay)*dzdy+(left+.5-ax)*dzdx;
        if(texture){
          if(texture.testDepth){
            if(texture.visible)return;
            for(let i=row*w+left,stop=row*w+right;i<stop;i++,z+=dzdx){
              if(z>=depth[i]){texture.visible=true;return;}
            }
            continue;
          }
          let u=ua+(sy-ay)*uy+(left+.5-ax)*ux,v=va+(sy-ay)*vy+(left+.5-ax)*vx;
          let colors=texture.colors;
          for(let i=row*w+left,stop=row*w+right;i<stop;i++,z+=dzdx,u+=ux,v+=vx){
            if(z<depth[i])continue;
            if(!colors)colors=this.readPrint(texture);
            const tu=clamp(Math.floor(u*texture.w/z),0,texture.w-1),tv=clamp(Math.floor(v*texture.h/z),0,texture.h-1);
            pixels[i]=colors[tv*texture.w+tu]|0xff000000;depth[i]=z;
          }
          continue;
        }
        if(beam){
          let u=ua+(sy-ay)*uy+(left+.5-ax)*ux;
          for(let i=row*w+left,stop=row*w+right;i<stop;i++,z+=dzdx,u+=ux){
            if(z<depth[i])continue;
            // Red and blue occupy separate 16-bit lanes through the blend.
            const alpha=(u/z+.5)|0,keep=256-alpha,old=pixels[i];
            const rb=(((old&0xff00ff)*keep+0xbc00ff*alpha)>>>8)&0xff00ff;
            const g=((((old>>>8)&255)*keep+240*alpha)&0xff00);
            pixels[i]=0xff000000|rb|g;
          }
        }else if(blend){
          for(let i=row*w+left,stop=row*w+right;i<stop;i++,z+=dzdx){
            if(z>=depth[i])pixels[i]=((pixels[i]>>>1)&0x7f7f7f)+((color>>>1)&0x7f7f7f)|0xff000000;
          }
        }else{
          for(let i=row*w+left,stop=row*w+right;i<stop;i++,z+=dzdx){
            if(z>=depth[i]){depth[i]=z;pixels[i]=color;}
          }
        }
      }
    }
    printVisible(name,x,y,z,yaw){
      // Use the same clipped triangles and pixel centers as the actual print.
      // The cinema needs the answer before it paints the next film frame.
      const previous=this.texture,probe=this.screenProbe??={testDepth:true,visible:false};
      probe.visible=false;this.texture=probe;
      try{this.draw(name,x,y,z,yaw);return probe.visible;}finally{this.texture=previous;}
    }
    print(name,canvas,revision,x,y,z,yaw,tilt,roll=0){
      const model=this.view.models.get(name)||this.view.loadModel?.(name);
      if(!model||!this.view.inFrame(model.bounds,x,y,z,yaw,tilt,roll))return;
      let slot=this.prints.get(canvas);
      if(!slot||slot.revision!==revision){
        const w=Math.min(192,canvas.width),h=Math.max(1,Math.round(canvas.height*w/canvas.width));if(!w)return;
        slot=canvas.pixels?sampledPrint(canvas,revision):{w,h,revision,canvas,colors:null};this.prints.set(canvas,slot);
      }
      this.texture=slot;
      try{this.draw(name,x,y,z,yaw,tilt,roll);}finally{this.texture=null;}
    }
    readPrint(slot){
      // A moving screen can be in the camera frustum but completely behind a
      // solid wall. Read its artwork only when a pixel wins the depth test.
      const {w,h,canvas}=slot,backing=this.printCanvas??=document.createElement("canvas");
      backing.width=w;backing.height=h;
      const ctx=backing.getContext("2d",{willReadFrequently:true});ctx.drawImage(canvas,0,0,w,h);
      return slot.colors=new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer);
    }
    present(){
      if(this.presenter)this.presenter.present(this.image);
      else this.ctx.putImageData(this.image,0,0);
    }
  }
  window.BayStreetRaster=StreetRaster;
})();
