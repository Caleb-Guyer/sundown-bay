/* Survey stations along Lantern Ridge. Road signs, ground, chart and vehicle tyres use the same heights. */
(() => {
  "use strict";
  const rows=[
    [414,146,162,0],[442,131,174,0],[480,45,210,4],[526,-65,248,13],
    [580,-185,261,26],[652,-238,286,42],[720,-282,291,61],
    [801,-300,267,73],[888,-253,219,49],[958,-131,155,22],[990,-42,76,4]
  ];
  const roads=[
    ["ridge","Lantern Ridge Road",5.4,[[154,414],[154,440],[139,477],[103,514],[67,550],[21,576],[-36,600],[-76,629],[-117,662],[-161,687],[-193,699],[-203,718],[-184,733],[-138,747],[-90,767],[-53,792],[-29,829],[8,852],[52,872]]],
    ["quarry","Quarry Switchbacks",4.6,[[67,550],[105,568],[149,593],[170,614],[157,632],[119,638],[100,654],[114,670],[159,682],[180,703],[163,723],[112,739],[78,761],[62,792],[45,818],[8,852]]],
    ["mesa","County Line Highway",5.6,[[-117,662],[-142,627],[-127,598],[-91,570],[-45,548],[1,536],[39,532],[67,550]]],
    ["summit","Fire Lookout Road",4.2,[[52,872],[88,890],[97,919],[79,937],[48,945],[13,935],[-4,915],[7,893],[52,872]]]
  ];
  const prison={id:"county-prison",kind:"institution",x:-177,z:736,name:"Palm County Prison · visitor gate",place:"county"};
  const lookout={id:"ridge-lookout",kind:"lookout",x:52,z:947,name:"Lantern Ridge · fire lookout"};
  const quarry={id:"quarry-sheds",kind:"drift-yard",x:149,z:638,name:"Old Quarry · drift paddock"};
  const jail={id:"city-jail",kind:"institution",x:-78,z:-52,name:"County Jail · booking desk",place:"booking"};
  const island={id:"alcatraz",kind:"institution",x:418,z:59,name:"Alcatraz · visitors’ landing",place:"island"};
  const islandBody={x:437,z:70,rx:25,rz:16};
  const roadPins=[prison,lookout,quarry],places=[...roadPins,jail,island];
  function section(z){
    if(z<414||z>990)return null;
    let i=1;while(i<rows.length-1&&z>rows[i][0])i++;
    const a=rows[i-1],b=rows[i],t=(z-a[0])/(b[0]-a[0]);
    return {left:a[1]+(b[1]-a[1])*t,right:a[2]+(b[2]-a[2])*t,rise:a[3]+(b[3]-a[3])*t};
  }
  function land(x,z,r=0){
    const s=section(z);return !!s&&x>=s.left+r&&x<=s.right-r&&z<=990-r;
  }
  function height(x,z){
    const s=section(z);if(!s)return .24;
    const u=Math.min(1,Math.max(0,(x-s.left)/(s.right-s.left)));
    const ridge=Math.min(1,u*5,(1-u)*5);
    return .24+s.rise*ridge*(.78+.22*Math.cos((x+55)*.012));
  }
  function islandLand(x,z,r=0){
    return (x>=402+r&&x<=428-r&&Math.abs(z-56)<3.6-r)||
      ((x-islandBody.x)/(islandBody.rx-r))**2+((z-islandBody.z)/(islandBody.rz-r))**2<=1;
  }
  function islandFloor(x,z){
    if(x<422&&Math.abs(z-56)<3.7)return .62;
    const p=((x-437)/25)**2+((z-70)/16)**2;
    return .62+3.9*Math.max(0,1-p);
  }
  const bands=["#98966e","#92976d","#849168","#89946a","#909368","#96946e"];
  function face(g,x,z){return [x,height(x,z),z];}
  function terrain(g,z0,z1){
    for(let z=z0;z<z1;z+=8){
      const nz=Math.min(z1,z+8),a=section(z),b=section(nz);
      for(let u=0;u<12;u++){
        const ax=a.left+(a.right-a.left)*u/12,bx=b.left+(b.right-b.left)*u/12;
        const ex=a.left+(a.right-a.left)*(u+1)/12,fx=b.left+(b.right-b.left)*(u+1)/12;
        g.quad(face(g,ax,z),face(g,bx,nz),face(g,fx,nz),face(g,ex,z),bands[(u+Math.floor(z/40))%bands.length]);
      }
    }
  }
  function roadModel(g,route,first,last){
    const points=route.points,rails=route.id==="quarry"||route.id==="summit",w=route.halfWidth;
    function normal(i){
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],n=Math.hypot(b.x-a.x,b.z-a.z);
      return [(b.z-a.z)/n,(a.x-b.x)/n];
    }
    for(let i=first;i<last;i++){
      const a=points[i],b=points[i+1],n=normal(i),m=normal(i+1);
      const steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/6);
      function at(t,d,y){const x=a.x+(b.x-a.x)*t+(n[0]+(m[0]-n[0])*t)*d,z=a.z+(b.z-a.z)*t+(n[1]+(m[1]-n[1])*t)*d;return [x,height(x,z)+y,z];}
      for(let j=0;j<steps;j++){
        const t=j/steps,s=(j+1)/steps;
        g.quad(at(t,-w-.7,.22),at(s,-w-.7,.22),at(s,w+.7,.22),at(t,w+.7,.22),"#b3a58b");
        g.quad(at(t,-w,.26),at(s,-w,.26),at(s,w,.26),at(t,w,.26),"#5c6261");
        if(!(j%2))g.quad(at(t,-.10,.28),at(s,-.10,.28),at(s,.10,.28),at(t,.10,.28),"#d6c385");
        if(rails&&j%3===0){
          const p=at(t,w+.44,.67);g.box(p[0],p[1],p[2],.22,.95,.22,"#e0d7b9");
        }
      }
    }
  }
  function watchtower(g,x,y,z){
    for(const dx of [-1.45,1.45])for(const dz of [-1.3,1.3])g.box(x+dx,y+4,z+dz,.26,8,.26,"#73644f");
    g.box(x,y+7.5,z,3.8,.34,3.5,"#d3b78e");g.box(x,y+8.45,z,3.14,1.55,2.95,"#93a8a2");g.box(x,y+9.4,z,3.97,.36,3.7,"#987561");
  }
  const walls=[{x:-183,z:756,w:22,d:10},{x:-198,z:742,w:5,d:24},{x:-167,z:755,w:5,d:15}];
  function buildings(g){
    for(const b of walls){const y=height(b.x,b.z);g.box(b.x,y+2.2,b.z,b.w,4.4,b.d,"#b6a38a");g.box(b.x,y+4.52,b.z,b.w+.4,.28,b.d+.4,"#817f73");}
    for(const x of [-193,-165])watchtower(g,x,height(x,745),745);
    const x=52,z=952;watchtower(g,x,height(x,z),z);
    for(const x of [150,161]){const z=646,y=height(x,z);g.box(x,y+1.62,z,8,3.24,5,"#bd8d65");g.box(x,y+3.38,z,9,.29,6,"#778882");}
  }
  const islandWalls=[{x:439,z:70,w:12,d:5},{x:448,z:73,w:3,d:8}];
  function islandModel(g){
    for(let i=0;i<28;i++){
      const angle=i*Math.PI/14,next=(i+1)*Math.PI/14;
      const p=s=>[437+25*Math.cos(s),.62,70+16*Math.sin(s)],q=s=>[437+16*Math.cos(s),3.05,70+10.24*Math.sin(s)];
      g.quad(p(angle),q(angle),q(next),p(next),"#acaa88");g.tri(q(angle),[437,4.52,70],q(next),"#8a926b");
    }
    g.box(415,.48,56,26,.28,7.2,"#a58a6e");for(let i=403;i<=426;i+=5)g.box(i,.16,54,.28,1.05,.28,"#715f4a");
    for(const b of islandWalls){const y=islandFloor(b.x,b.z);g.box(b.x,y+2.55,b.z,b.w,5.1,b.d,"#cec4a3");g.box(b.x,y+5.28,b.z,b.w+.4,.4,b.d+.4,"#936a59");}
    watchtower(g,449,islandFloor(449,66),66);
  }
  function world(list,model,see){
    if(see(island,145)){model("ridge/annex",islandModel);list.push(["ridge/annex",0,0,0]);}
    if(!see({x:0,z:710},490))return;
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i],lo=a[0],hi=b[0],mid={x:(a[1]+a[2]+b[1]+b[2])/4,z:(lo+hi)/2};
      if(!see(mid,Math.max(85,(b[2]-b[1])/2+45)))continue;
      const k="ridge/land-"+i;model(k,g=>terrain(g,lo,hi));list.push([k,0,0,0]);
    }
    for(const r of BayCut.routes)if(r.northern)for(let i=0;i<r.points.length-1;i+=3){
      const last=Math.min(i+3,r.points.length-1),mid=r.points[(i+last)>>1];if(!see(mid,175))continue;
      const k="ridge/road-"+r.id+"-"+i;model(k,g=>roadModel(g,r,i,last));list.push([k,0,0,0]);
    }
    if(see(prison,165)||see(lookout,120)||see(quarry,120)){model("ridge/landmarks",buildings);list.push(["ridge/landmarks",0,0,0]);}
  }
  function chart(c){
    c.beginPath();rows.forEach(([z,l],i)=>i?c.lineTo(l,z):c.moveTo(l,z));for(let i=rows.length-1;i>=0;i--)c.lineTo(rows[i][2],rows[i][0]);
    c.closePath();c.fillStyle="#6c795c";c.fill();
    c.beginPath();c.ellipse(437,70,25,16,0,0,Math.PI*2);c.fillStyle="#80856b";c.fill();c.fillStyle="#a39077";c.fillRect(402,52.4,26,7.2);
    for(const b of walls.concat(islandWalls)){c.fillStyle="#ab9e87";c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);}
  }
  window.BayNorthCounty={roads,places,prison,island,jail,lookout,quarry,section,land,height,islandLand,islandFloor,world,chart,
    blocks:walls.concat(islandWalls).map(b=>({...b,top:(b.z>414?height(b.x,b.z):islandFloor(b.x,b.z))+5,streetProp:true}))};
})();
