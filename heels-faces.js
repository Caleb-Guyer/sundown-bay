/* Stage heads use the same projected, depth-tested material as a printed photograph.
   Landmark positions below refer to the original 300-unit square casting crops. */
(() => {
  "use strict";
  const cast=[
    {cx:156,skin:"#ae795c",hair:"#302626",shine:"#483831",eye:128,nose:182,mouth:222,
      widths:[75,100,110,111,107,110,108,100,86,79,70,56,40,20,4]},
    {cx:153,skin:"#87583f",hair:"#292323",shine:"#40302c",eye:130,nose:181,mouth:222,
      widths:[80,98,105,109,104,108,104,99,87,82,73,58,42,23,4]},
    {cx:155,skin:"#c99579",hair:"#794b34",shine:"#965f40",eye:127,nose:180,mouth:217,
      widths:[91,105,112,114,105,109,106,99,86,79,69,56,40,21,4]}
  ];
  const heights=[1,14,40,73,100,126,150,177,197,217,237,253,266,276,283];
  const frontAngles=[-1.57,-1.19,-.91,-.66,-.44,-.26,-.13,0,.13,.26,.44,.66,.91,1.19,1.57];
  const backAngles=[Math.PI/2,1.96,2.36,2.75,Math.PI,3.53,3.93,4.32,Math.PI*1.5];
  const cached=cast.map(()=>[]);

  function texture(i,closed=false){
    const slot=closed?1:0,entry=cached[i];
    if(entry[slot])return entry[slot];
    const packed=BayRevueInk[i],width=128;
    if(!entry.palette)entry.palette=atob(packed[0]);
    const indices=atob(packed[closed?2:1]),palette=entry.palette;
    const pixels=closed?texture(i).pixels.slice():new Uint8Array(width*width*4);
    let at=closed?48*width*4:0;
    for(let j=0;j<indices.length;j++){
      const color=3*indices.charCodeAt(j);
      pixels[at++]=palette.charCodeAt(color);pixels[at++]=palette.charCodeAt(color+1);
      pixels[at++]=palette.charCodeAt(color+2);pixels[at++]=255;
    }
    return entry[slot]={width,height:width,pixels};
  }
  function bump(n,width){return Math.exp(-(n*n)/(2*width*width));}
  function section(s,y){
    if(y<1)return s.widths[0]*Math.sqrt(Math.max(0,1-((1-y)/22)**2));
    let j=1;while(j<heights.length-1&&heights[j]<y)j++;
    const k=(y-heights[j-1])/(heights[j]-heights[j-1]);
    return s.widths[j-1]+(s.widths[j]-s.widths[j-1])*k;
  }
  function surface(i,y,angle){
    const s=cast[i],width=section(s,y),off=width*Math.sin(angle),c=Math.cos(angle);
    const chin=Math.max(0,(y-205)/78),cy=(283-y)*.00103-.044;
    const centerZ=-.014+.065*chin;
    let z=centerZ+c*width*(c>0?.00091:.00102);
    if(c>0){
      const x=Math.abs(off),eye=s.eye,nose=s.nose;
      z+=c*(.026*bump(off,11)*bump(y-(eye+23),25)+(.037+i%2*.005)*bump(off,14)*bump(y-nose,9)
        +.014*bump(x-19,8)*bump(y-nose-2,6)-.015*bump(x-43,19)*bump(y-eye,12)
        +.009*bump(x-44,25)*bump(y-eye+17,8)+.012*bump(x-54,21)*bump(y-nose+15,18)
        +.014*bump(off,27)*bump(y-s.mouth,9)+.009*bump(off,30)*bump(y-253,15));
    }
    return {p:[-off*.00105,cy,z],u:(s.cx+off)/300,v:Math.max(1,y)/300};
  }
  function vertex(g,a){
    g.vertices.push(...a.p,a.u,a.v,0);
  }
  function face(g,i){
    const s=cast[i],ys=[...new Set([...heights,s.eye-12,s.eye+5,s.nose-12,s.nose+6,s.mouth-6,s.mouth+5])].sort((a,b)=>a-b);
    let prev=frontAngles.map(a=>surface(i,ys[0],a));
    for(const y of ys.slice(1)){
      const row=frontAngles.map(a=>surface(i,y,a));
      for(let j=1;j<row.length;j++){
        for(const v of [prev[j-1],row[j-1],prev[j],prev[j],row[j-1],row[j]])vertex(g,v);
      }
      prev=row;
    }
  }
  function oval(g,x,y,z,rx,ry,rz,color,sides=10,bands=4){
    let last;
    for(let row=0;row<=bands;row++){
      const lat=Math.PI*row/bands,r=Math.sin(lat),ring=[];
      for(let j=0;j<=sides;j++){
        const a=2*Math.PI*j/sides;
        ring.push([x+rx*Math.sin(a)*r,y+ry*Math.cos(lat),z+rz*Math.cos(a)*r]);
        if(last&&j){
          const light=.88+.09*Math.cos(a-.8)+.06*Math.cos(lat);
          if(row===1)g.face([last[j],ring[j-1],ring[j]],color,light);
          else if(row===bands)g.face([last[j-1],ring[j],last[j]],color,light);
          else g.quad(last[j-1],ring[j-1],ring[j],last[j],color,light);
        }
      }
      last=ring;
    }
  }
  function head(g,i){
    const s=cast[i],levels=[-21,-15,-7,1,24,68,105,142,174,198,223,243,264,276,283];
    // The rear scalp remains solid in profile. The untextured front is recessed
    // under the photo shell, so the eyelids and cheekbones share its depth.
    for(let k=1;k<levels.length;k++){
      const y=levels[k],top=levels[k-1],angles=y<=1?frontAngles: [-Math.PI/2,0,Math.PI/2];
      for(const arc of [angles,backAngles]){
        const rear=arc===backAngles;
        for(let j=1;j<arc.length;j++){
          const a=arc[j-1],b=arc[j],mid=(a+b)/2;
          const hairline=rear?151+52*Math.max(0,-Math.cos(mid)):15;
          const hair=y<=hairline,color=hair?(j%5===1?s.shine:s.hair):s.skin;
          const corners=[[top,a],[y,a],[y,b],[top,b]].map(([h,theta])=>{
            const p=surface(i,h,theta).p;
            if(!rear&&h>=1)p[2]-=.016*Math.max(0,Math.cos(theta))+.002;
            return p;
          });
          g.quad(...corners,color,.93+.08*Math.cos(mid+.65));
        }
      }
    }
    if(i===0)oval(g,0,.104,-.113,.062,.070,.05,s.hair);
    if(i===1){
      for(let j=0;j<8;j++){
        const a=1.43+j*.48;
        oval(g,.095*Math.sin(a),.219+.012*Math.sin(4*a),.096*Math.cos(a)-.007,.026,.035,.029,j%3?s.hair:s.shine,6,3);
      }
    }
    if(i===2){
      oval(g,.017,.196,-.111,.072,.062,.064,s.hair);
      oval(g,.019,.202,-.149,.044,.034,.024,s.shine);
    }
  }
  window.BayRevueFaces={face,head,texture};
})();
