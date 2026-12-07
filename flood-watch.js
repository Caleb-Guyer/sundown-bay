/* County's flood coach. The two luggage tags belong to people who made it to the yard. */
(() => {
  "use strict";
  const coach={x:49,z:.35,y:0,yaw:-Math.PI/2,door:1};
  const riders=[
    {id:"tin",name:"Luz María",x:43.2,z:9.4,yaw:1.9,skin:"#ad7958",shirt:"#b56555",pants:"#444c62",label:"Give Luz María her lunch tin"},
    {id:"roll",name:"Otis Dale",x:52.6,z:11.3,yaw:-2.3,skin:"#805b4d",shirt:"#668e88",pants:"#596158",label:"Give Otis Dale his blanket roll"}
  ];
  const bags=[
    {id:"tin",x:36.7,z:12.3,label:"Take the blue lunch tin"},
    {id:"roll",x:38.8,z:15.3,label:"Take the striped blanket roll"}
  ];
  const signs={
    clinic:{id:"clinic",x:35.6,z:5.3,label:"Hang PALM CLINIC in the coach window"},
    marlin:{id:"marlin",x:54.7,z:5.7,label:"Hang MARLIN MOTEL in the coach window"}
  };
  const curbs={
    clinic:{x:-93.8,z:63.1,yaw:-Math.PI/2,name:"Palm Clinic · Night desk"},
    marlin:{x:134.5,z:-24.7,yaw:Math.PI/2,name:"Marlin Motel · Dry cots"}
  };
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const tag=i=>1<<i;
  const has=(r,i)=>!!(r.boarded&tag(i));
  const nearest=(r,points)=>points.reduce((a,b)=>gap(r,b)<gap(r,a)?b:a);
  function actors(r){
    if(!r.floodActors){
      r.floodActors=[
        {id:"ada",name:"Ada Soler",x:16.1,z:14.5,yaw:-1.8,skin:"#ac7556",shirt:"#bb8954",pants:"#4c5b64"},
        ...riders.map((a,i)=>({...a,aboard:has(r,i)}))
      ];
      for(const p of r.floodActors)Object.assign(p,{y:0,role:"local",streetPost:true});
    }
    return r.floodActors;
  }
  function goal(r){
    if(r.step===3){
      return r.carry?riders.find(a=>a.id===r.carry):nearest(r,bags.filter((_,i)=>!has(r,i)));
    }
    if(r.step===4)return nearest(r,Object.values(signs));
    return null;
  }
  function prompt(r){
    if(r.step===3)return r.carry?"Claim "+(r.carry==="tin"?"01 · Luz María / blue tin":"02 · Otis Dale / blanket roll"):
      (Number(has(r,0))+Number(has(r,1)))+" of 2 aboard · Collect a bag from the bench";
    return r.step===4?"Choose the first stop · Palm Clinic or Marlin Motel":"";
  }
  // Stored before any boarding motion. A restored passenger is already seated.
  function use(r){
    if(r.step===3){
      if(!r.carry){
        const b=goal(r);
        if(gap(r,b)>=2)return;
        r.carry=b.id;
        return {line:["Ada Soler",b.id==="tin"?"Blue tin, claim one. Luz María's over by the coach.":"Canvas roll, claim two. Otis sewed that yellow stripe himself."]};
      }
      const people=actors(r),p=nearest(r,people.slice(1).filter(a=>!has(r,riders.findIndex(v=>v.id===a.id))));
      if(gap(r,p)>=2||p.down)return;
      if(p.id!==r.carry)return {line:[p.name,p.id==="tin"?"That's Otis's. Look for the green shirt.":"No, that's Luz's dinner tin. She's right by the front step."]};
      const i=riders.findIndex(v=>v.id===p.id);
      r.boarded|=tag(i);r.carry="";p.boardTime=0;
      if(r.boarded===3)r.step=4;
      return {line:r.step===4?["Ada Soler","All aboard. Luz needs the clinic phone. Otis promised his mother a bed at the Marlin. Hang the card for our first stop."]:
        [p.name,i===0?"My sister wrote her number inside the lid. I thought I'd lost it.":"Mum put the good side on the inside. Kept it dry, too."]};
    }
    if(r.step===4){
      const s=goal(r);if(gap(r,s)>=2)return;
      return {stop:s.id,line:["Ada Soler",s.id==="clinic"?"Palm Clinic first. I'll find a dry chair for Otis's mum.":"Marlin first. I'll ask Bea for a line out as soon as Luz gets in."]};
    }
  }
  function tick(r,dt){
    for(const p of actors(r)){
      if(p.boardTime==null||p.aboard||p.down)continue;
      const from=riders.find(a=>a.id===p.id);
      p.boardTime+=dt;
      const t=Math.min(1,p.boardTime/2.65),approach=Math.min(1,t/.79),climb=Math.max(0,(t-.79)/.21);
      p.x=from.x+(45.7-from.x)*approach;p.z=from.z+(2.04-from.z)*approach-.85*climb;
      p.y=.48*climb;p.yaw=Math.atan2(45.7-from.x,2.04-from.z);p.pose=1+Math.floor(p.boardTime*6)%4;
      if(t===1)p.aboard=true;
    }
  }
  const outsideActors=Object.fromEntries(Object.entries(curbs).map(([id,c])=>[id,riders.map((a,i)=>({
    ...a,id:"flood-"+a.id,role:"local",colors:[a.skin,a.shirt,a.pants],streetPost:true,x:c.x+(id==="clinic"?-1:1)*1.65,z:c.z+(.84-i*1.68),yaw:c.yaw+
      Math.PI+(i?-.35:.35),y:0
  }))]));
  function meeting(book){return outsideActors[book.floodStop];}
  function curbStory(book,p){
    if(book.floodStop==="clinic")return p.id==="flood-tin"?
      [p.name,"My sister answered on the first ring. Look. She wrote the wrong last digit, and I still got her."]:
      [p.name,"They put Mum by the radiator. I'll take her to the Marlin once the water goes down."];
    return p.id==="flood-tin"?[p.name,"Bea put us through on the office telephone. Long-distance from the Marlin, on the house."]:
      [p.name,"Room eight. Two dry beds. Mum told me to bring you the blanket, but I think you can guess where it ended up."];
  }
  function installBag(model,id){
    const key="flood-watch/"+id;
    model(key,g=>{
      if(id==="tin"){
        g.box(0,.18,0,.44,.32,.26,"#477f96");g.box(0,.344,0,.46,.041,.278,"#9cb9b2");
        for(const x of [-.095,.095])g.box(x,.40,0,.025,.105,.035,"#bdbb9c");
        g.box(0,.456,0,.21,.023,.035,"#654f44");g.box(.07,.22,-.14,.09,.072,.014,"#cbb689");
      }else{
        g.box(0,.16,0,.58,.29,.36,"#bd864d");
        for(const x of [-.19,.13])g.box(x,.163,0,.063,.30,.371,"#e4c986");
        g.box(-.29,.16,0,.018,.16,.23,"#b69b70");g.box(-.307,.16,.022,.013,.067,.099,"#755b48");
      }
    });return key;
  }
  function roomDraw(view,model,r,t,drawFallen){
    model("flood-watch/lower-yard",g=>{
      for(const x of [14.65,16.25])for(const z of [13.5,14.07])g.box(x,.22,z,.09,.44,.09,"#64685b");
      for(const z of [13.52,13.76,14.00])g.box(15.45,.49,z,2.08,.11,.20,"#ae7950");
      g.box(15.45,.95,13.43,2.08,.37,.08,"#976544");
      // A raised concrete curb holds back the shallow sheet coming under the gate.
      g.box(23.15,.034,24.5,.92,.045,3.56,"#688882");g.box(23.68,.09,24.5,.15,.15,3.76,"#a59c80");
      for(let i=0;i<5;i++)g.box(22.86+(i%2)*.31,.06,23.12+i*.55,.34,.017,.07,"#96aaa0");
      g.box(25.85,.94,24.83,.10,1.88,.10,"#627369");g.box(25.63,1.87,24.83,.56,.07,.12,"#7b8673");
      g.cyl(25.42,1.62,24.83,.16,.24,.31,12,"#426e87");g.box(25.42,1.37,24.83,.039,.27,.045,"#c5b586");
      for(const z of [13.0,15.9])for(const x of [35.2,40.1])g.box(x,1.38,z,.09,2.76,.09,"#687968");
      g.box(37.65,2.8,14.45,5.15,.15,3.26,"#537e7b");
      for(let i=0;i<7;i++)g.box(35.40+i*.74,2.77,12.81,.33,.23,.08,"#d6bb83");
    });view.draw("flood-watch/lower-yard");
    if(gap(r,coach)<42){
      if(r.coachView!==view){BayCityBusArt.install(model);r.coachView=view;}
      const list=[];BayCityBusArt.world(list,coach,t,{near:gap(r,coach)<28});
      for(const part of list)view.draw(...part);
      model("flood-watch/tickets",g=>{
        for(const b of bags){
          g.box(b.x,.32,b.z,.91,.14,.66,"#766858");
          for(const x of [-.36,.36])g.box(b.x+x,.15,b.z,.06,.30,.54,"#5b6662");
        }
        for(const s of Object.values(signs)){
          const tint=s.id==="clinic"?"#578c83":"#a86b58";
          g.box(s.x,.46,s.z,.066,.88,.08,"#756b59");g.box(s.x,.97,s.z,1.14,.45,.08,tint);
          const x=s.x,z=s.z+.049;
          if(s.id==="clinic"){g.box(x,1,z,.31,.077,.026,"#f1d9a2");g.box(x,1,z,.079,.30,.025,"#f1d9a2");}
          else{g.box(x,.96,z,.63,.11,.018,"#f1d9a2");g.box(x-.24,1.04,z,.13,.10,.018,"#f1d9a2");}
        }
      });view.draw("flood-watch/tickets");
      for(const [i,b] of bags.entries()){
        const p=actors(r)[i+1],key=installBag(model,b.id);
        if(r.carry===b.id){
          view.draw(key,r.x+.34*Math.cos(r.yaw)+.48*Math.sin(r.yaw),.88,r.z-.34*Math.sin(r.yaw)+.48*Math.cos(r.yaw),r.yaw);
        }else if(!has(r,i))view.draw(key,b.x,.40,b.z);
        else if(!p.aboard)view.draw(key,p.x+.23,p.y+.69,p.z,p.yaw);
      }
    }
    for(const p of actors(r)){
      if(p.aboard||gap(p,r)>33)continue;
      if(p.down&&drawFallen){drawFallen(p);continue;}
      const pose=p.down?0:p.pose||0,key="flood-watch/person/"+p.id+"/"+pose;
      model(key,g=>buildBayPerson(g,p.skin,p.shirt,p.pants,0,p.role,pose));view.draw(key,p.x,p.y+(p.down?.18:0),p.z,p.yaw,p.down?1.49:0);
    }
  }
  function roomMap(c,r){
    c.save();c.translate(.5,.5);c.scale(.2,.2);
    c.fillStyle="#699087";c.fillRect(22.67,22.7,1.04,3.56);
    c.fillStyle="#466b83";c.fillRect(25.10,24.60,.6,.45);
    c.fillStyle="#876446";c.fillRect(14.4,13.42,2.1,.78);
    c.fillStyle="#798775";c.fillRect(35.10,12.7,5.1,.18);
    c.fillStyle="#ead6a6";c.fillRect(coach.x-4.15,coach.z-1.19,8.3,2.38);
    c.fillStyle="#457c76";c.fillRect(coach.x-3.7,coach.z-.95,.5,1.9);c.fillRect(coach.x-2.2,coach.z+.97,5.9,.22);
    for(const [i,b] of bags.entries())if(!has(r,i)&&r.carry!==b.id){
      c.fillStyle=i?"#f0c389":"#386d87";c.fillRect(b.x-.48,b.z-.31,.96,.62);
    }
    for(const s of Object.values(signs)){c.fillStyle=s.id==="clinic"?"#337c74":"#a95842";c.fillRect(s.x-.7,s.z-.28,1.4,.55);}
    c.restore();
  }
  function outside(list,model,see,book,ground){
    const group=meeting(book);if(!group||!see(curbs[book.floodStop],49))return;
    for(const [i,p] of group.entries()){
      if(!p.down){
        const key="flood-watch/person/"+riders[i].id+"/0";model(key,g=>buildBayPerson(g,p.skin,p.shirt,p.pants,0,p.role,0));
        list.push([key,p.x,ground(p.x,p.z),p.z,p.yaw]);
      }
      list.push([installBag(model,riders[i].id),p.x+.30,ground(p.x,p.z),p.z+.32,p.yaw]);
    }
  }
  window.BayFloodWatch={coach,riders,bags,signs,curbs,actors,goal,prompt,use,tick,meeting,curbStory,roomDraw,roomMap,outside};
})();
