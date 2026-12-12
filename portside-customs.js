/* Portside's parts counter. A receipt belongs to the chassis, not its paint or owner. */
(() => {
  "use strict";
  const parts=[
    ["wing","Spoiler","Ducktail",55,"GT wing",110],
    ["kit","Body kit","Street",95,"Track",140],
    ["rims","Rims","Gold five",65,"Ice disc",75],
    ["ride","Springs","Low",85,"Rally",85],
    ["tint","Rear tint","Lagoon",35,"Smoke",45],
    ["livery","Livery","Le Mans",75,"Sunset",90]
  ];
  const kinds=new Set(["coupe","hatch","cab","cayo","marea","solena","estate","stepside"]);
  const accepts=v=>!!v?.garageKey&&kinds.has(v.kind)&&!v.countyArmor&&!v.wrecked;
  // Six base-three digits fit alongside the existing wheel condition in one room field.
  function pack(c){
    if(!c)return 0;
    let n=0;
    for(let i=parts.length-1;i>=0;i--)n=n*3+(c[parts[i][0]]||0);
    return n;
  }
  function unpack(n){
    if(!Number.isInteger(n)||n<=0||n>=729)return null;
    const c={};
    for(const [key] of parts){c[key]=n%3;n=Math.floor(n/3);}
    return c;
  }
  function preset(v,i=0){
    const [wing,kit,rims,ride,tint,livery]=[[2,2,1,1,2,1],[1,1,2,1,1,2],[2,1,1,2,2,2]][Math.abs(i|0)%3];
    v.customs={wing,kit,rims,ride,tint,livery};return v;
  }
  function read(raw){
    const book=Object.create(null);
    if(raw&&typeof raw==="object"&&!Array.isArray(raw))for(const [key,r] of Object.entries(raw)){
      if(!r||!Number.isInteger(r.fitted)||r.fitted<0||r.fitted>=729||!Number.isInteger(r.owned)||r.owned<0||r.owned>=4096)continue;
      book[key]={fitted:r.fitted,owned:r.owned};
    }
    return book;
  }
  const slot=(i,k)=>k?1<<(i*2+k-1):0;
  function quote(receipt,c,installed){
    let total=0,owned=receipt?.owned||0;
    for(let i=0;i<parts.length;i++){
      const p=parts[i],k=c[p[0]]||0,mask=slot(i,k);
      if(installed)owned|=slot(i,installed[p[0]]);
      if(mask&&!(owned&mask)){total+=p[1+k*2];owned|=mask;}
    }
    return {total,owned,fitted:pack(c)};
  }
  function ticket(body,v,save,name,cash,preview,order){
    const node=(parent,tag,cl,text="")=>{
      const el=document.createElement(tag);el.className=cl;el.textContent=text;parent.append(el);return el;
    };
    const sheet=node(body,"section","trim-sheet"),proof=node(sheet,"div","paint-proof");
    const details=node(proof,"div","paint-details");
    node(details,"strong","paint-model",name);
    const wallet=node(details,"span","paint-caption"),sample=node(proof,"canvas","trim-sample");
    sample.width=480;sample.height=216;sample.setAttribute("aria-hidden","true");
    const draft={...v.customs},options=[];
    for(const [i,p] of parts.entries()){
      const row=node(sheet,"div","trim-line");
      node(row,"strong","",p[1]);
      for(let k=0;k<3;k++){
        const name=k?p[2*k]:"Stock",b=node(row,"button","",name);
        b.type="button";
        const cost=node(b,"small","");
        options.push({i,p,k,b,cost,name});
        b.addEventListener("click",()=>{draft[p[0]]=k;refresh();});
      }
    }
    const buy=node(sheet,"button","paint-buy"),msg=node(sheet,"p","trim-info");
    msg.setAttribute("role","status");buy.type="button";
    function refresh(receipt){
      const bill=save.customs[v.garageKey],{total,fitted}=quote(bill,draft,v.customs),changed=pack(v.customs)!==fitted;
      for(const {i,p,k,b,cost,name} of options){
        const status=(v.customs?.[p[0]]||0)===k?"Fitted":!k?"Free":bill?.owned&slot(i,k)?"Owned":cash(p[2*k+1]);
        b.setAttribute("aria-pressed",String((draft[p[0]]||0)===k));
        b.setAttribute("aria-label",p[1]+", "+name+", "+status);cost.textContent=status;
      }
      const look={...v,customs:unpack(fitted)};
      preview(look);drawBayPaintSample(sample,v.kind,v.color,look.customs);
      wallet.textContent="Wallet  "+cash(save.wallet);
      buy.disabled=!changed||total>save.wallet;
      buy.textContent=!changed?"On the car":total>save.wallet?"Short by "+cash(total):total?"Fit parts  ·  "+cash(total):"Refit for free";
      msg.textContent=receipt||(draft.ride===1?"5 cm lower, firmer in corners.":draft.ride===2?"8 cm higher, softer over bumps.":"Preview any combination. Refit owned parts free.");
    }
    buy.addEventListener("click",()=>{
      const result=order(draft);if(result!==false)refresh(result?"Fitted  ·  −"+cash(result):"Refitted at no charge.");
    });
    refresh();
  }
  const lift=v=>v.customs?.ride===1?-.05:v.customs?.ride===2?.08:0;
  const ink="#1e2c35",metal="#91a2a9",edge="#d9e5df",gold="#edb858";
  const tint=["","#29818a","#172431"];
  const stripes=[null,[[-.255,-.038,"#fff2ce"],[.038,.255,"#fff2ce"]],
    [[-.43,-.25,"#c33848"],[-.25,-.105,"#ff8c44"],[-.105,-.024,"#ffda7a"]]];
  const mix=(a,b,f)=>a+(b-a)*f;
  function deck(s,z){
    let a=s.sections[0];
    for(let i=1;i<s.sections.length;i++){
      const b=s.sections[i];if(b[0]>=z)return mix(a[2],b[2],(z-a[0])/(b[0]-a[0]));a=b;
    }
    return a[2];
  }
  const makers={
    wing(g,s,k){
      const z=s.sections[0][0]+.144,y=deck(s,z),w=s.track*.95;
      if(k===1){
        g.box(0,y+.028,z,1.79*w,.104,.158,ink);
        g.box(0,y+.084,z-.063,1.81*w,.033,.06,edge);return;
      }
      const h=y+.346;
      for(const sign of [-1,1]){
        g.box(sign*w*.67,y+.12,z,.051,.389,.113,ink);
        g.box(sign*w,h,z-.032,.042,.149,.324,ink);
        g.box(sign*w,h+.07,z-.032,.048,.018,.312,gold);
      }
      g.box(0,h,z-.031,w*2,.059,.258,ink);
      g.box(0,h+.02,z-.156,w*2,.041,.027,metal);
    },
    kit(g,s,k){
      const a=s.axles[0]+s.wheel+.055,b=s.axles[1]-s.wheel-.055;
      const color=k===1?metal:gold;
      for(const sign of [-1,1]){
        const [z,w]=sign===1?s.sections.at(-1):s.sections[0];
        g.box(0,.238,z,2*w+.067,.087,.243,ink);
        g.box(0,.233,z+sign*.123,2*w+.07,.026,.018,color);
        g.box(sign*(s.track-.066),.281,(a+b)*.5,.159,.19,b-a,ink);
        g.box(sign*(s.track+.014),.216,(a+b)*.5,.021,.041,b-a,color);
        if(k===2){
          g.box(sign*s.sections.at(-1)[1],.289,s.sections.at(-1)[0]-.067,.048,.205,.37,ink);
          for(const x of [.24,.49])g.box(sign*x,.205,s.sections[0][0]-.07,.046,.164,.179,ink);
        }
      }
    },
    tint(g,s,k){
      const [rear,rr,rf,front,base,cap,w,t]=s.glass;
      const at=(u,f)=>[u*mix(w,t,f),mix(base,cap,f),mix(rear,rr,f)-.023];
      g.quad(at(-.91,.11),at(.91,.11),at(.91,.89),at(-.91,.89),tint[k]);
      g.quad(at(-.91,.76),at(.91,.76),at(.91,.82),at(-.91,.82),k===1?"#63b6bc":"#304455");
      // Only fixed quarter glass. Leave the rolling windows open and the occupants visible.
      if(!s.rearDoor&&s.divider>.22)for(const sign of [-1,1]){
        const p=(u,f)=>[sign*(mix(w,t,f)+.019),mix(base,cap,f),mix(mix(rear,front,u),mix(rr,rf,u),f)];
        g.quad(p(.06,.114),p(s.divider-.027,.114),p(s.divider-.027,.89),p(.06,.89),tint[k]);
      }
    },
    livery(g,s,k){
      const [,rr,rf,front,,roof]=s.glass;
      const band=(a,b,y,h)=>{
        for(const [l,r,c] of stripes[k])g.quad([l,y,a],[r,y,a],[r,h,b],[l,h,b],c);
      };
      band(rr+.045,rf-.045,roof+.018,roof+.018);
      let last=front+.024;
      for(const [z] of s.sections)if(z>last){
        band(last,z,deck(s,last)+.017,deck(s,z)+.017);last=z;
      }
    }
  };
  function rim(g,s,k,side){
    const r=s.wheel*.69,n=k===1?10:12;
    const at=(i,t,x)=>[side*x,r*t*Math.cos(Math.PI*2*i/n),r*t*Math.sin(Math.PI*2*i/n)];
    for(let i=0;i<n;i++){
      g.quad(at(i,1,.091),at(i+1,1,.091),at(i+1,.87,.11),at(i,.87,.11),edge);
      const face=k===1?(i%2?ink:gold):(i%2?metal:edge);
      g.tri(at(0,0,.116),at(i,.87,.11),at(i+1,.87,.11),face);
    }
    g.box(.118*side,0,0,.016,.078,.078,k===1?metal:ink);
  }
  // Reuse per-part meshes across all paints and combinations. Wheel discs follow steer, roll and travel.
  function world(list,model,v,ground,opened=0){
    const c=v.customs,s=bayCarLayout(v.kind);
    for(const part of ["wing","kit","tint","livery"]){
      const level=c[part];if(!level)continue;
      const name="trim/"+v.kind+"/"+part+level;
      model(name,g=>makers[part](g,s,level));
      if(part==="wing"&&opened){
        // The spoiler is attached to the lid. Rotate about the same hinge as the luggage art.
        const hinge=BayLuggageBootArt.hinge(v.kind),pitch=(v.pitch||0)+BayLuggageBootArt.angle(opened);
        const base=BayDoorGeometry.direction(v,0,hinge.y,hinge.z);
        const moved=BayDoorGeometry.direction({pitch,yaw:v.yaw,lean:v.lean},0,hinge.y,hinge.z);
        list.push([name,v.x+base.x-moved.x,ground+base.y-moved.y,v.z+base.z-moved.z,v.yaw,pitch,v.lean]);
      }else list.push([name,v.x,ground,v.z,v.yaw,v.pitch,v.lean]);
    }
  }
  function hub(list,model,v,side){
    const k=v.customs.rims,name="trim/"+v.kind+"/rim"+k+"/"+side;
    model(name,g=>rim(g,bayCarLayout(v.kind),k,side));
    const a=list[list.length-1];list.push([name,a[1],a[2],a[3],a[4],a[5],a[6]]);
  }
  function map(c,v,x,y,scale){
    const s=bayCarLayout(v.kind),p=v.customs,[a,b,d,e]=s.glass;
    c.save();c.translate(x,y);c.rotate(v.yaw||0);c.scale(scale,scale);
    if(p.tint){c.fillStyle=tint[p.tint];c.fillRect(-s.track*.68,-b,1.36*s.track,Math.max(.12,b-a));}
    if(p.kit){
      c.fillStyle=p.kit===1?metal:gold;
      for(const i of [-1,1])c.fillRect(i*(s.track-.035)-.049,-.72,.098,1.44);
      c.fillRect(-.75,-s.sections.at(-1)[0]-.056,1.5,.092);
    }
    if(p.rims)for(const i of [-1,1])for(const axle of s.axles){
      c.fillStyle=p.rims===1?gold:edge;c.fillRect(i*s.track-.075,-axle-.19,.15,.38);
    }
    if(p.livery)for(const [l,r,color] of stripes[p.livery]){
      c.fillStyle=color;c.fillRect(l,-d,r-l,d-b);
      c.fillRect(l,-s.sections.at(-1)[0]+.075,r-l,s.sections.at(-1)[0]-e-.075);
    }
    if(p.wing){
      const z=-s.sections[0][0]-.17,w=s.track*(p.wing===1?.78:1);
      c.fillStyle=ink;c.fillRect(-w,z-.10,2*w,p.wing===1?.14:.25);
      c.fillStyle=p.wing===1?metal:gold;
      for(const i of [-1,1])c.fillRect(i*w-.047,z-.14,.094,.32);
    }
    c.restore();
  }
  window.BayCustoms={accepts,read,pack,unpack,quote,preset,lift,ticket,world,hub,map};
})();
