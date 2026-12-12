/* North-up pause map. World coordinates stay in metres, input and labels in CSS pixels. */
(() => {
  "use strict";
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const colors={player:"#74e6db",friend:"#63c4ff",meetup:"#63c4ff",job:"#ffd87d",away:"#a2a9ac",story:"#fa93b3",place:"#cbd5db",home:"#b3d7ac",listing:"#d5c6b2",waypoint:BayStreetNames.waypointInk.line};
  const districts=[
    [-111,104,"OLD PALMS"],[-121,-97,"PORT SOL"],[-43,-164,"EL MERCADO"],
    [27,32,"NEON MILE"],[107,165,"BOARDWALK"],[169,57,"SOL BEACH"],
    [160,284,"PELICAN CUT"],[99,365,"OYSTER KEY"],[154,414,"LANTERN KEY"],[335,56,"BREAKWATER BAY"],[347,-49,"GULL KEY"],[94,-242,"CANAL MUNICIPAL"],
    [-47,698,"LANTERN RIDGE"],[151,617,"OLD QUARRY"],[437,86,"ALCATRAZ"],[5,1126,"SUNFISH POINT"]
  ];
  colors.raceOpen="#f5b968";colors.raceDone="#86d2ab";
  function streets(c,data){
    const path=(points)=>{c.beginPath();points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));};
    const stroke=(points,color,width)=>{path(points);c.strokeStyle=color;c.lineWidth=width;c.stroke();};
    const coast=[];
    for(let z=-850;z<=850;z+=5)coast.push([z>=180?BayCut.coast(z):213+1.65*Math.sin(z*.82/26)+.8*Math.cos(z*1.91/26),z]);
    path([[-2000,-850],...coast,[-2000,850]]);c.closePath();c.fillStyle="#242b2f";c.fill();
    stroke(coast,"#434e50",3.2);
    const edge=BayCityEdge,loop=edge.points.map(p=>[p.x,p.z]);
    stroke(edge.points.filter(p=>p.at>47&&p.at<edge.length-26).map(p=>[p.x+18*p.nx,p.z+18*p.nz]),"#141d23",9);
    for(const b of data.solids){
      if(b.streetProp||b.w<2.5||b.d<2.5)continue;
      c.fillStyle=b.w>10?"#505557":"#424a4d";
      c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
    }
    path([[61,317],[77,329],[87,307],[114,332],[137,341],[163,322],[180,346],[196,336],[201,348],[203,440],[169,454],[98,445],[62,411]]);
    c.closePath();c.fillStyle="#202f33";c.fill();
    for(const key of BayCut.keys){c.beginPath();c.ellipse(key.x,key.z,key.rx,key.rz,0,0,2*Math.PI);c.fillStyle="#48544e";c.fill();}
    BayNorthCounty.chart(c);
    const roads=[loop];
    for(let i=0;i<edge.south.length;i++){
      const s=edge.south[i],n=edge.north[i],w=edge.west[i];
      roads.push([[s.x,s.z],[n.x,n.z]],[[w.x,w.z],[144,w.z]]);
    }
    for(const r of BayCut.routes)roads.push(r.points.map(p=>[p.x,p.z]));
    c.lineJoin="round";c.lineCap="round";
    for(const r of roads)stroke(r,"#181e23",8);
    for(const r of roads)stroke(r,"#a6aaa9",4.8);
    stroke([[159.5,-180],[159.5,182]],"#7a7972",2);
    BayMarlinField.chart((x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x,z,w,d);});
    BayMarlinField.clubDockChart((x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x,z,w,d);});
    const rail=[];
    for(let x=BayPortSpur.west.x-9;x<=BayPortSpur.east.x+4;x+=2)rail.push([x,BayPortSpur.track(x)]);
    stroke(rail,"#151b21",2.8);c.setLineDash([1.8,2.8]);stroke(rail,"#798487",1.4);c.setLineDash([]);
    for(const yard of BayCanalTraffic.yards){
      const a=BayCityEdge.closest({x:yard.berth,z:yard.entry},true),b=BayCityEdge.closest({x:yard.berth,z:yard.exit},true);
      stroke([[a.x,a.z],[yard.berth,yard.entry+5],[yard.berth,yard.exit-5],[b.x,b.z]],"#777d7f",2.3);
    }
    const key=BayGullKey.sites[1];c.beginPath();c.ellipse(key.x,key.z,10.6,7.6,.14,0,Math.PI*2);c.fillStyle="#646c66";c.fill();
    for(const d of BayMarina.docks){
      stroke([[d.footX-(d.approach||0),d.z],[d.x,d.z]],"#a0a5a0",2.4);
      c.fillStyle="#85918f";c.fillRect(d.x-d.headW/2,d.z-d.headD/2,d.headW,d.headD);
    }
    const crossing=[];
    for(let i=0;i<=32;i++){const p=BayFirstCrossing.track(i/32);crossing.push([p.x,p.z]);}
    c.setLineDash([3,4]);stroke(crossing,"#567574",1.3);c.setLineDash([]);
  }
  function show(body,data,actions){
    function el(tag,cls,words){const n=document.createElement(tag);n.className=cls;if(words!=null)n.textContent=words;return n;}
    const wrap=el("div","pause-atlas"),canvas=el("canvas","pause-canvas");canvas.tabIndex=0;
    canvas.setAttribute("aria-label","City map. Pan with arrow keys, zoom with plus or minus, and mark the center with Enter.");
    const tools=el("div","atlas-tools");
    function control(parent,label,words,fn){
      const b=el("button","",words);b.type="button";b.title=label;b.setAttribute("aria-label",label);b.addEventListener("click",fn);parent.append(b);return b;
    }
    const position=data.position;
    let cx=45,cz=6,zoom=1,scale=1,w=1,h=1,queued=0,drag=null,disposed=false;
    if(data.flight||position.z>198||position.z< -185||position.x>265){cx=position.x;cz=position.z;}
    const locked=data.activity&&!data.flight;
    const legend=el("aside","atlas-legend");
    legend.setAttribute("aria-label","Map legend");
    const keys=[["player","Player"],["place","Place"],["waypoint",data.flight?"Flight plan":data.jobGPS?"Job GPS":"Waypoint"]];
    if(!data.activity)keys.splice(1,0,["story","Story"],["job","Job"]);
    if(data.marks.some(mark=>mark.type==="away")||data.pin?.kind==="handoff-away")keys.push(["away","Contact away"]);
    function legendKey(type,words){
      const l=el("span","atlas-key "+type);l.append(el("i",""),el("span","",words));legend.append(l);return l;
    }
    let runwaySelect;
    for(const [type,words] of keys){
      const row=legendKey(type,words);
      if(type==="waypoint"&&data.runwayPilot){
        runwaySelect=el("select","atlas-runways");runwaySelect.setAttribute("aria-label","Choose a runway approach");
        const title=el("option","","Runways");title.value="";title.disabled=true;runwaySelect.append(title);
        for(const end of BayMarlinField.runwayEnds){
          const option=el("option","","Runway "+end.id+" · from the "+(end.direction>0?"west":"east"));
          option.value=end.id;runwaySelect.append(option);
        }
        runwaySelect.addEventListener("change",()=>{
          const end=BayMarlinField.runwayEnds.find(pin=>pin.id===runwaySelect.value);
          if(end&&actions.mark(end)){data.pin=end;message();draw();}
        });
        row.replaceChildren(el("i",""),runwaySelect);
      }
    }
    const properties=data.marks.filter(m=>m.type==="listing"||m.type==="home");
    const countyPlaces=data.marks.filter(m=>["institution","clinic-stairs","drift-yard","lookout","ridge-stop","visitor-pier","packing-house","motor-paddock","sunfish"].includes(m.pin.kind));
    if(countyPlaces.length&&!data.activity){
      const row=legendKey("place","County places"),select=el("select","atlas-county");
      select.setAttribute("aria-label","Route to a county destination");
      const title=el("option","","County places");title.value="";select.append(title);
      for(const {pin} of countyPlaces){const o=el("option","",pin.name);o.value=pin.id;select.append(o);}
      select.addEventListener("change",()=>{
        const pin=countyPlaces.find(m=>m.pin.id===select.value)?.pin;
        if(!pin||!actions.mark(pin))return;
        data.pin=pin;cx=pin.x;cz=pin.z;message();draw();
      });
      select.addEventListener("blur",()=>{select.value="";});row.replaceChildren(el("i",""),select);
    }
    // Leona and the Pelican Flats entrance can share a doorstep. Give each map target its own hit area.
    const sharedDoors=new Set(properties.filter(({pin})=>data.marks.some(m=>m.type==="story"&&m.pin.x===pin.x&&m.pin.z===pin.z)).map(m=>m.pin.id));
    const doorOffset=pin=>pin.kind==="house"&&sharedDoors.has(pin.id)?-15:0;
    if(properties.length){
      const row=legendKey("home","Properties");
      if(!data.activity){
        const select=el("select","atlas-properties");select.setAttribute("aria-label","Route to a property");
        const heading=el("option","","Properties");heading.value="";select.append(heading);
        for(const {pin} of properties){const option=el("option","",pin.name);option.value=pin.id;select.append(option);}
        select.addEventListener("change",()=>{
          const pin=properties.find(m=>m.pin.id===select.value)?.pin;
          if(!pin||!actions.mark(pin))return;
          data.pin=pin;cx=pin.x;cz=pin.z;message();draw();
        });
        select.addEventListener("blur",()=>{select.value="";});
        row.replaceChildren(el("i",""),select);
      }
    }
    const north=el("span","atlas-north","▲ N");
    const info=el("div","atlas-location"),area=el("strong","",data.area),status=el("span","");status.setAttribute("role","status");
    info.append(area,status);
    const clearText=data.flight?"Return to stand":"Clear waypoint";
    const buttons=el("div","atlas-actions");
    const clear=control(buttons,clearText,clearText,()=>{if(actions.mark(null)){data.pin=actions.defaultPin||null;message();draw();}});
    const friends=actions.friends;
    let shared,share,follow,meetupKey,askDriver,acceptStop,dismissStop;
    if(friends){
      meetupKey=legendKey("meetup","Meetup");
      shared=el("span","atlas-meetup");info.append(shared);
      share=control(buttons,"Share meetup","Share meetup",()=>{if(data.pin)friends.share(data.pin);});
      follow=control(buttons,"Route to meetup","Route to meetup",()=>{
        const pin=friends.route();if(pin){data.pin=pin;message();draw();}
      });
      askDriver=control(buttons,"Suggest stop to driver","Suggest stop to driver",()=>{
        if(friends.suggest(data.pin))message("Sent to your driver · "+data.pin.name);
      });
      acceptStop=control(buttons,"Take passenger’s route","",()=>{
        const stop=friends.suggestion();if(!stop)return;
        const place=data.marks.find(({pin})=>pin.x===stop.x&&pin.z===stop.z&&pin.name===stop.name);
        const pin=place?.pin||{x:stop.x,z:stop.z,name:stop.name};
        if(actions.mark(pin)){data.pin=pin;friends.dismiss();message();draw();}
      });
      dismissStop=control(buttons,"Dismiss passenger’s stop","Dismiss stop",()=>{friends.dismiss();message();});
    }
    info.append(buttons);
    const foot=el("div","atlas-foot"),scaleBar=el("span","atlas-scale"),hint=el("span","atlas-hint","Drag to pan   ·   Click to mark");
    foot.append(scaleBar,hint);
    let routeTo,route=[];
    let carGPS=friends?.cabin?.(),stopRequest=friends?.suggestion?.();
    function message(words){
      if(runwaySelect)runwaySelect.value=data.pin?.kind==="runway-end"?data.pin.id:"";
      status.textContent=words||(carGPS?"Driver’s GPS · "+carGPS.pin.name:locked?data.activity.target:data.pin?(data.flight?"Flight plan · ":"Waypoint · ")+data.pin.name:"Your location");
      clear.hidden=!data.pin||!!locked||data.pin.kind==="air-stand";
      const clearLabel=carGPS&&data.pin?"Clear my pin · "+data.pin.name:clearText;
      clear.textContent=clear.title=clearLabel;clear.setAttribute("aria-label",clearLabel);
      if(friends){
        const pin=friends.pin(),connected=friends.connected();
        const selected=pin&&data.pin&&pin.x===data.pin.x&&pin.z===data.pin.z;
        meetupKey.hidden=!connected||!pin;
        shared.hidden=!pin;
        shared.textContent=pin?"Meetup · "+pin.name:"";
        share.hidden=!connected||!data.pin||!!data.activity||!!selected;
        const label=pin?"Replace meetup":"Share meetup";share.textContent=share.title=label;share.setAttribute("aria-label",label);
        follow.hidden=!pin||!!data.activity||data.pin?.kind==="friend-meetup";
        askDriver.hidden=!friends.riding?.()||!data.pin||!!data.activity;
        stopRequest=friends.suggestion?.();dismissStop.hidden=!stopRequest;
        acceptStop.hidden=!stopRequest;acceptStop.disabled=!!data.activity;
        if(stopRequest)acceptStop.textContent=(data.activity?"After this job · ":"Drive to ")+stopRequest.name;
      }
      hint.textContent=locked?"Drag to pan":data.runwayPilot?"Click a destination or runway end":data.flight?"Click a flight destination":"Drag to pan   ·   Click to mark";
    }
    function changeZoom(factor,x=w/2,y=h/2){
      const old=zoom;zoom=clamp(zoom*factor,.32,4.6);
      cx+=(x-w/2)/scale*(1-old/zoom);cz-=(y-h/2)/scale*(1-old/zoom);draw();
    }
    control(tools,"Zoom in","+",()=>changeZoom(1.32));control(tools,"Zoom out","−",()=>changeZoom(1/1.32));
    control(tools,"Center on player","◎",()=>{cx=position.x;cz=position.z;zoom=1.45;draw();});
    const cursor=el("span","atlas-reticle"),hover=el("span","atlas-hover");cursor.setAttribute("aria-hidden","true");
    hover.hidden=true;wrap.append(canvas,cursor,hover,north,legend,tools,info,foot);body.append(wrap);message();
    const ctx=canvas.getContext?.("2d");
    if(!ctx)return null;
    function render(){
      if(disposed)return;
      w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return;
      const ratio=Math.min(window.devicePixelRatio||1,1.5,1800/w,1200/h);
      const bw=Math.round(w*ratio),bh=Math.round(h*ratio);
      if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;}
      ctx.setTransform(bw/w,0,0,bh/h,0,0);
      ctx.fillStyle="#121b21";ctx.fillRect(0,0,w,h);
      scale=Math.min(w/555,h/425)*zoom;
      cx=clamp(cx,-410,540);cz=clamp(cz,-320,1320);
      const X=x=>w/2+(x-cx)*scale,Y=z=>h/2-(z-cz)*scale;
      ctx.save();ctx.translate(X(0),Y(0));ctx.scale(scale,-scale);streets(ctx,data);ctx.restore();
      ctx.strokeStyle="#879ba712";ctx.lineWidth=1;ctx.beginPath();
      const step=72*scale;
      for(let x=(X(0)%step+step)%step;x<w;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,h);}
      for(let y=(Y(0)%step+step)%step;y<h;y+=step){ctx.moveTo(0,y);ctx.lineTo(w,y);}
      ctx.stroke();ctx.textAlign="center";ctx.textBaseline="middle";
      if(scale>=1.1)BayStreetNames.atlas(ctx,X,Y,scale);
      ctx.font="bold "+clamp(w/95,10,14)+"px Arial, sans-serif";
      for(const [x,z,name] of districts){
        if(zoom<.72&&["SOL BEACH","BOARDWALK","GULL KEY"].includes(name))continue;
        const ax=X(x),ay=Y(z);ctx.strokeStyle="#172026";ctx.lineWidth=3;ctx.strokeText(name,ax,ay);ctx.fillStyle="#b5bebc";ctx.fillText(name,ax,ay);
      }
      function icon(p,type){
        const x=X(p.x)+doorOffset(p),y=Y(p.z);ctx.save();ctx.translate(x,y);ctx.fillStyle=colors[type];ctx.strokeStyle="#0c1015";ctx.lineWidth=2;ctx.beginPath();
        if(type==="player"){ctx.rotate(position.yaw||0);ctx.moveTo(0,-10);ctx.lineTo(8,8);ctx.lineTo(0,4);ctx.lineTo(-8,8);}
        else if(type==="waypoint"||type==="story"){const r=type==="waypoint"?10:7;ctx.moveTo(0,-r);ctx.lineTo(r,0);ctx.lineTo(0,r);ctx.lineTo(-r,0);}
        else if(type==="raceOpen"||type==="raceDone"){ctx.moveTo(-5,7);ctx.lineTo(-5,-8);ctx.lineTo(8,-6);ctx.lineTo(4,0);ctx.lineTo(-3,-1);ctx.lineTo(-3,7);}
        else if(type==="place"&&p.kind==="bus-stop"){ctx.roundRect(-5.5,-6,11,12,2);}
        else if(type==="place"&&p.kind==="runway-end"){ctx.roundRect(-9,-6,18,12,2);}
        else if(type==="job"||type==="away"){ctx.roundRect(-7,-6,14,12,2);}
        else if(type==="home"||type==="listing"){
          ctx.moveTo(0,-9);ctx.lineTo(9,-1);ctx.lineTo(6,-1);ctx.lineTo(6,6);
          ctx.lineTo(1.5,6);ctx.lineTo(1.5,1);ctx.lineTo(-1.5,1);ctx.lineTo(-1.5,6);ctx.lineTo(-6,6);ctx.lineTo(-6,-1);ctx.lineTo(-9,-1);
        }
        else if(type==="meetup"){
          ctx.arc(0,0,12,0,Math.PI*2);ctx.strokeStyle="#152432";ctx.lineWidth=5;ctx.stroke();
          ctx.strokeStyle=colors.meetup;ctx.lineWidth=2.5;ctx.stroke();ctx.restore();return;
        }
        else ctx.arc(0,0,4,0,Math.PI*2);
        ctx.closePath();ctx.fill();ctx.stroke();
        if(type==="place"&&p.kind==="bus-stop"){
          ctx.font="bold 10px Arial, sans-serif";ctx.fillStyle="#192629";ctx.fillText("6",0,.5);
        }
        if(type==="place"&&p.kind==="runway-end"){
          ctx.font="bold 10px Arial, sans-serif";ctx.fillStyle="#192629";ctx.fillText(p.id,0,.5);
        }
        if(type==="job"||type==="away"){ctx.fillStyle="#392f20";ctx.fillRect(-4,-1,8,1.5);}
        if(type==="waypoint"){
          ctx.fillStyle="#241b2f";
          if(p.kind==="runway-end"){ctx.font="bold 9px Arial, sans-serif";ctx.fillText(p.id,0,.5);}
          else ctx.fillRect(-2,-2,4,4);
        }
        ctx.restore();
      }
      if(routeTo!==data.pin){
        routeTo=data.pin;route=routeTo?actions.route(routeTo):[];
      }
      const line=carGPS?carGPS.guide.points:route;
      if(line.length){
        ctx.beginPath();line.forEach((p,i)=>i?ctx.lineTo(X(p.x),Y(p.z)):ctx.moveTo(X(p.x),Y(p.z)));
        ctx.lineJoin="round";ctx.strokeStyle=BayStreetNames.waypointInk.edge;ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle=colors.waypoint;ctx.lineWidth=3;ctx.stroke();
      }
      for(const mark of data.marks)if(mark.pin!==data.pin)icon(mark.pin,mark.type);
      if(carGPS)icon(carGPS.pin,"waypoint");
      else if(data.pin)icon(data.pin,data.pin.away||data.pin.kind==="handoff-away"?"away":"waypoint");
      const meetup=friends?.pin();if(meetup)icon(meetup,"meetup");
      icon(position,"player");
      const metres=scale>2?25:scale<.7?100:50;
      scaleBar.style.width=Math.round(metres*scale)+"px";scaleBar.textContent=metres+" m";
    }
    function draw(){if(!queued&&!disposed)queued=requestAnimationFrame(()=>{queued=0;render();});}
    function syncCamera(){
      if(queued||w!==canvas.clientWidth||h!==canvas.clientHeight){
        if(queued)cancelAnimationFrame(queued);queued=0;render();
      }
    }
    function closestPin(wx,wz){
      let nearest=null,radius=12/scale;
      for(const {pin} of data.marks){const d=Math.hypot(wx-pin.x-doorOffset(pin)/scale,wz-pin.z);if(d<=radius){nearest=pin;radius=d;}}
      const meetup=friends?.pin();
      if(meetup&&Math.hypot(wx-meetup.x,wz-meetup.z)<=radius)nearest=meetup;
      return nearest;
    }
    function mark(x,y){
      if(locked)return;
      const wx=cx+(x-w/2)/scale,wz=cz-(y-h/2)/scale;
      const pin=closestPin(wx,wz)||actions.resolve(wx,wz);
      if(!pin){message("Choose a point inside the playable city or bay.");return;}
      const selected=actions.mark(pin);
      if(selected){data.pin=typeof selected==="object"?selected:pin;message();draw();}
    }
    canvas.addEventListener("pointerdown",e=>{
      if(e.button!==0||drag)return;e.preventDefault();syncCamera();hover.hidden=true;canvas.focus({preventScroll:true});
      const listeners=new AbortController();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx,cz,moved:false,listeners};
      const options={capture:true,signal:listeners.signal};
      window.addEventListener("pointermove",moveDrag,options);
      window.addEventListener("pointerup",endDrag,options);
      window.addEventListener("pointercancel",cancelPointer,options);
      window.addEventListener("blur",cancelDrag,{signal:listeners.signal});
    });
    function cancelDrag(){drag?.listeners.abort();drag=null;}
    function cancelPointer(e){if(e.pointerId===drag?.id)cancelDrag();}
    function panTo(e){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<4)return;
      drag.moved=true;cx=drag.cx-dx/scale;cz=drag.cz+dy/scale;draw();
    }
    function moveDrag(e){
      if(e.pointerId!==drag?.id)return;
      if(!(e.buttons&1)){cancelDrag();return;}
      panTo(e);
    }
    function endDrag(e){
      if(e.pointerId!==drag?.id)return;
      panTo(e);syncCamera();
      if(!drag.moved){const r=canvas.getBoundingClientRect();mark(e.clientX-r.left,e.clientY-r.top);}
      cancelDrag();
    }
    canvas.addEventListener("pointermove",e=>{
      if(drag)return;
      const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
      const pin=closestPin(cx+(x-w/2)/scale,cz-(y-h/2)/scale);
      hover.hidden=!pin;if(pin){hover.textContent=pin.name;hover.style.left=clamp(x+12,4,w-hover.offsetWidth-4)+"px";hover.style.top=Math.max(4,y-29)+"px";}
    });
    canvas.addEventListener("pointerleave",()=>{hover.hidden=true;});
    canvas.addEventListener("wheel",e=>{e.preventDefault();const r=canvas.getBoundingClientRect();changeZoom(e.deltaY<0?1.17:1/1.17,e.clientX-r.left,e.clientY-r.top);},{passive:false});
    canvas.addEventListener("keydown",e=>{
      syncCamera();const delta=46/scale;
      switch(e.key){
        case "ArrowLeft":cx-=delta;break;case "ArrowRight":cx+=delta;break;
        case "ArrowUp":cz+=delta;break;case "ArrowDown":cz-=delta;break;
        case "+":case "=":changeZoom(1.32);break;case "-":changeZoom(1/1.32);break;
        case "Enter":mark(w/2,h/2);break;default:return;
      }e.preventDefault();e.stopPropagation();draw();
    });
    const observer=new ResizeObserver(draw);observer.observe(canvas);render();
    const unlisten=friends?.listen((movementOnly=false)=>{
      const nextGPS=friends.cabin?.(),gpsChanged=nextGPS!==carGPS||stopRequest!==friends.suggestion?.();carGPS=nextGPS;
      const live=friends.position?.(),index=data.marks.findIndex(mark=>mark.type==="friend");
      const previous=data.marks[index]?.pin;
      if(live&&(!previous||previous.ward!==live.ward||previous.memberId!==live.memberId||Math.hypot(previous.x-live.x,previous.z-live.z)>3)){
        if(previous)data.marks[index].pin=live;else data.marks.push({type:"friend",pin:live});
      }else if(!live&&previous)data.marks.splice(index,1);
      else if(movementOnly&&!gpsChanged&&!(data.pin?.kind==="friend"&&data.pin!==friends.waypoint()))return;
      if(data.pin?.kind==="friend-meetup"||data.pin?.kind==="friend")data.pin=friends.waypoint();
      message();draw();
    });
    return ()=>{disposed=true;cancelDrag();observer.disconnect();unlisten?.();if(queued)cancelAnimationFrame(queued);};
  }
  window.BayPauseMap={show};
})();
