/* The journal is printed once when the player pauses. */
(() => {
  "use strict";
  const chapters=["Six Sharp","Last Exposure","The Six O’Clock Boat","First Crossing","Room Tone","The Public Slip"];
  function story(book){
    const charter=BayLandingOrder.charter(book);
    const done=charter?6:book.airings||book.hearing?5:book.trips||book.cut?4:book.stage==="filed"||book.pass?3:
      book.stage==="return"||book.route?2:book.intro||book.morning||book.stage!=="arrival"?1:0;
    const notes=[
      "Work the departure gate with Dalia at Marlin Pier.",
      "Mara Vega has one exposure left. Meet her outside the Marlin Motel.",
      "Meet Mara at the Lot 14 gate. The ferry timetable has another entry on the back.",
      book.pass?"Use your passenger ticket and ride Luz to the other landing.":"Find Dalia at Lot 14 for a ticket on the first public crossing.",
      book.cut?"Tune to 88.3 Sol FM to hear the field recording you cut.":"Meet Mara at the Sol FM van and cut the sound of the crossing.",
      book.hearing?"Hear the witnesses aboard Luz and file the landing order.":"Meet Dalia at Lot 14. The port clerk wants to hear from the people who ride Luz.",
      charter?BayLandingOrder.terms[charter].term:""
    ];
    return {done,title:chapters[Math.min(done,5)],note:notes[done]};
  }
  const leads=[
    {id:"canal-haul",name:"Canal Road freight",type:"Freight",detail:"Two crates to Bay Ice",art:"truck",pay:BayCanalTraffic.job.pay},
    {id:"collection",name:"Last Collection",type:"Story job",detail:"Meet Romy at the laundry",art:"payroll"},
    {id:"race",name:"Coastline Circuit",type:"Street race",detail:"Meet Luz at the timing stand",art:"race"},
    {id:"dash",name:"Low Tide Dash",type:"Time trial",detail:"Run the lifeguards’ course",art:"beach"},
    {id:"one-good-take",name:"One Good Take",type:"Stunt shoot",detail:"Find Romy at the car meet",art:"film"},
    {id:"ferry",name:"Last Ferry Out",type:"Waterfront",detail:"Meet Inez at the Marlin",art:"ferry"}
  ];
  function recommend(p,pins,pickup,paidCollection){
    const nearby=[];
    for(const lead of leads){
      const pin=pins.find(site=>site.id===lead.id);
      if(!pin||lead.id==="collection"&&paidCollection)continue;
      const metres=Math.round(Math.hypot(p.x-pin.x,p.z-pin.z));
      nearby.push({...lead,pin,metres,rank:metres-(pickup&&lead.id==="canal-haul"?300:0)});
    }
    nearby.sort((a,b)=>a.rank-b.rank);
    const first=nearby[0];
    if(!first)return [];
    // Put two different outings on the page when contacts share a curb.
    const second=nearby.find(row=>row!==first&&Math.hypot(first.pin.x-row.pin.x,first.pin.z-row.pin.z)>22)||nearby[1];
    return second?[first,second]:[first];
  }
  function el(tag,cls,words){
    const node=document.createElement(tag);node.className=cls;if(words!=null)node.textContent=words;return node;
  }
  function button(label,cls,fn){
    const node=el("button",cls,label);node.type="button";node.addEventListener("click",fn);return node;
  }
  function art(kind){
    const canvas=el("canvas","journal-stamp");canvas.width=144;canvas.height=106;canvas.setAttribute("aria-hidden","true");
    const g=canvas.getContext?.("2d");if(!g)return canvas;
    const ink="#233f42",paper="#fff0ca",sun="#f8bb6b",blue="#82b8b1";
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    const poly=(c,...pts)=>{g.fillStyle=c;g.beginPath();g.moveTo(...pts[0]);for(const p of pts.slice(1))g.lineTo(...p);g.closePath();g.fill();};
    const disk=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
    const line=(x,y,u,v,w,c)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();};
    rect(0,0,144,106,kind==="beach"||kind==="race"?sun:kind==="film"||kind==="payroll"?"#d89778":blue);
    if(kind==="truck"){
      rect(0,83,144,23,"#5a8b82");rect(98,1,7,77,ink);rect(48,15,65,5,ink);line(100,3,50,16,2,ink);
      line(62,17,62,41,2,ink);rect(49,40,26,15,"#ad733e");rect(54,40,3,15,paper);rect(69,40,3,15,paper);
      poly(ink,[19,64],[29,63],[36,49],[57,49],[59,63],[96,63],[96,77],[18,77]);
      poly(blue,[32,62],[38,52],[51,52],[51,62]);rect(60,60,36,4,ink);for(const x of [34,82]){disk(x,77,8,ink);disk(x,77,3,blue);}
    }else if(kind==="film"){
      g.translate(72,56);g.rotate(-.13);rect(-45,-11,89,42,ink);g.rotate(-.26);rect(-40,-26,89,12,ink);
      for(let x=-35;x<40;x+=22)poly(paper,[x,-25],[x+10,-25],[x+2,-15],[x-8,-15]);
      g.rotate(.26);line(-29,6,28,6,2,paper);line(-29,15,6,15,2,paper);
    }else if(kind==="payroll"){
      g.translate(70,55);g.rotate(-.14);rect(-44,-29,85,55,ink);rect(-42,-27,81,51,paper);
      line(-41,-25,0,3,2,"#9e7960");line(0,3,37,-25,2,"#9e7960");rect(-41,13,24,3,"#9e7960");
      g.rotate(.21);rect(13,1,35,21,"#ac533d");line(18,7,43,7,2,paper);line(18,13,35,13,2,paper);
    }else if(kind==="race"){
      line(42,91,57,13,5,ink);g.translate(55,18);g.rotate(.18);
      for(let j=0;j<4;j++)for(let i=0;i<6;i++)poly((i+j)%2?ink:paper,[i*10,j*8+Math.sin(i)*3],[(i+1)*10,j*8+Math.sin(i+1)*3],[(i+1)*10,(j+1)*8+Math.sin(i+1)*3],[i*10,(j+1)*8+Math.sin(i)*3]);
    }else if(kind==="beach"){
      disk(100,33,18,paper);rect(0,74,144,32,blue);
      for(const x of [50,81])line(x,60,x-6,90,4,ink);
      rect(41,38,53,26,ink);rect(47,43,18,10,blue);rect(70,43,16,10,blue);
      poly(ink,[31,40],[43,30],[92,30],[103,40]);line(84,63,99,88,3,ink);
      for(let i=0;i<3;i++)line(82+i*3,68+i*5,90+i*3,68+i*5,2,ink);
    }else{
      disk(111,30,15,paper);rect(0,73,144,33,"#487c79");poly(ink,[17,59],[129,59],[111,74],[37,74]);
      rect(38,42,76,16,paper);rect(44,37,53,5,"#ad6149");for(let x=43;x<105;x+=12)rect(x,46,8,6,ink);
      line(93,38,93,24,2,ink);line(16,83,58,83,2,blue);line(69,89,122,89,2,blue);
    }
    return canvas;
  }
  function paint(body,data,actions){
    const page=el("div","journal-page"),s=data.story;
    const head=el("div","journal-meta");head.append(el("span","","Sundown Bay"),el("span","",data.area+"  /  "+data.time));page.append(head);
    const feature=el("section","journal-feature"),copy=el("div","journal-copy");
    copy.append(el("span","journal-label","Public Record  /  Story"),el("h3","",s.title),el("p","",s.note));
    const steps=el("div","journal-steps");steps.setAttribute("aria-hidden","true");
    for(let i=0;i<chapters.length;i++)steps.append(el("i",i<s.done?"filed":i===s.done?"current":""));
    copy.append(steps,el("small","journal-count",s.done+" of "+chapters.length+" chapters complete"));
    if(data.storyAction)copy.append(button(data.storyAction,"journal-primary",actions.story));
    const frame=el("figure","journal-photo"),photo=el("canvas","");photo.width=480;photo.height=270;photo.setAttribute("aria-hidden","true");
    const ctx=photo.getContext?.("2d");if(ctx)BayExposureArt.drawPhoto(ctx,480,270);
    frame.append(photo,el("figcaption","","Lot 14, Port Sol"),el("span","journal-credit","M. Vega"));
    feature.append(copy,frame);page.append(feature);
    if(data.activity){
      const current=el("section","journal-current");
      const text=el("div","");text.append(el("span","journal-label","In progress"),el("h3","",data.activity.name),el("p","",data.activity.target));
      current.append(text,button("Resume","journal-resume",actions.resume));page.append(current);
    }else if(data.leads.length){
      const section=el("section","journal-leads");section.append(el("h3","","Recommended jobs"));
      const cards=el("div","journal-cards");
      for(const row of data.leads){
        const card=button(null,"journal-card",()=>actions.pin(row.pin)),details=el("span","journal-card-copy");
        details.append(el("small","journal-label",row.type+(row.pay?"  /  $"+row.pay:"")),el("strong","",row.name),el("span","",row.detail),el("em","","Mark on map  ·  "+row.metres+" m"));
        card.append(art(row.art),details);cards.append(card);
      }
      section.append(cards);page.append(section);
    }
    const nav=el("nav","journal-nav");nav.setAttribute("aria-label","Journal navigation");
    const directory=button(data.activity?"Jobs & activity details":"Job directory","",actions.directory);directory.setAttribute("data-journal","directory");
    nav.append(directory,button("City map","",actions.map),button("Controls & settings","",actions.settings));page.append(nav);body.append(page);
  }
  function directory(body){
    const rows=Array.from(body.children).filter(x=>x.tagName==="BUTTON");
    if(rows.length<8)return;
    const bar=el("div","directory-search"),input=el("input",""),count=el("output","");
    input.type="search";input.placeholder="Search jobs, places and records";input.setAttribute("aria-label",input.placeholder);count.setAttribute("aria-live","polite");
    const entries=rows.map(row=>({row,words:row.textContent.toLocaleLowerCase()}));
    function filter(){const terms=input.value.trim().toLocaleLowerCase().split(/\s+/);let matches=0;
      for(const item of entries){item.row.hidden=!terms.every(term=>item.words.includes(term));if(!item.row.hidden)matches++;}
      count.textContent=matches?matches+" of "+rows.length:"No matches";
    }
    bar.append(input,count);body.prepend(bar);input.addEventListener("input",filter);input.value="";filter();
  }
  window.BayCityJournal={story,recommend,paint,directory};
})();
