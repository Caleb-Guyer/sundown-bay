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
    {id:"canal-haul",name:"Canal Road freight",detail:"Sol Freight needs two crates moved to Bay Ice.",pay:BayCanalTraffic.job.pay},
    {id:"collection",name:"Last Collection",detail:"Romy is waiting by the Marlin laundry door."},
    {id:"race",name:"Coastline Circuit",detail:"Find Luz at the club timing stand."},
    {id:"dash",name:"Low Tide Dash",detail:"The footrace starts on the boardwalk."},
    {id:"one-good-take",name:"One Good Take",detail:"Romy needs a second driver at the meet."},
    {id:"ferry",name:"Last Ferry Out",detail:"Pick up Inez at the Marlin Motel."}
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
  // The printed sheet is north-up. Its two lettered callouts correspond to the notes beside it.
  function drawSheet(canvas,data){
    const c=canvas.getContext?.("2d");if(!c)return;
    const ink="#1a343d",paper="#f5d781",sea="#547b89",red="#942e28";
    const X=x=>x+248,Y=z=>222-z;
    const line=(points,color,width)=>{
      c.beginPath();c.moveTo(...points[0]);for(const point of points.slice(1))c.lineTo(...point);
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    };
    const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();};
    const label=(words,x,y,align="left")=>{
      c.font="bold 16px 'Courier New',monospace";c.textAlign=align;c.lineWidth=4;c.strokeStyle=paper;
      c.strokeText(words,x,y);c.fillStyle=ink;c.fillText(words,x,y);
    };
    c.save();c.scale(canvas.width/600,canvas.height/444);
    c.fillStyle=paper;c.fillRect(0,0,600,444);
    // A deliberately simplified shoreline. The piers, roads, lots and ferry use their world coordinates.
    const coast=[[459,0],[463,45],[459,111],[462,176],[458,230],[462,305],[458,359],[461,444]];
    c.beginPath();c.moveTo(...coast[0]);for(const pt of coast.slice(1))c.lineTo(...pt);
    c.lineTo(600,444);c.lineTo(600,0);c.closePath();c.fillStyle=sea;c.fill();
    c.save();c.clip();
    for(let y=-600;y<1030;y+=9)line([[455,y],[605,y-85]],"#74939a",1.3);
    c.restore();line(coast,ink,2.7);
    c.fillStyle="#c1ab73";
    for(const s of data.solids){
      if(s.streetProp||s.w<4||s.d<4)continue;
      c.fillRect(X(s.x-s.w/2),Y(s.z+s.d/2),s.w,s.d);
    }
    const edge=BayCityEdge;
    function road(points){line(points,ink,6.5);line(points,paper,3.4);}
    for(let i=0;i<edge.south.length;i++){
      const south=edge.south[i],north=edge.north[i],west=edge.west[i];
      road([[X(south.x),Y(south.z)],[X(north.x),Y(north.z)]]);
      road([[X(west.x),Y(west.z)],[X(144),Y(west.z)]]);
    }
    road(edge.points.map(p=>[X(p.x),Y(p.z)]));
    const docks=BayMarina.docks.slice(0,2);
    for(const d of docks){
      const x=X(d.x),y=Y(d.z);
      line([[X(d.footX),y],[x,y]],ink,6);
      c.fillStyle=ink;c.fillRect(x-3,y-9,6,18);
    }
    const crossing=[];
    for(let i=0;i<=24;i++){const p=BayFirstCrossing.track(i/24);crossing.push([X(p.x),Y(p.z)]);}
    c.setLineDash([5,5]);line(crossing,paper,3);c.setLineDash([]);
    label("NORTH FLOAT",X(211),Y(docks[1].z)-10,"right");
    label("MARLIN PIER",X(211),Y(docks[0].z)+22,"right");
    label("PORT SOL",X(-174),Y(-51));label("OLD PALMS",X(-167),Y(102));
    label("N",22,27,"center");
    line([[22,36],[22,55]],ink,2);line([[17,45],[22,35],[27,45]],ink,2);
    const jobMark=(p,letter)=>{
      const x=X(p.x),y=Y(p.z),dx=x>520?-17:17,dy=y<32?20:-20;
      line([[x,y],[x+dx,y+dy]],red,2.5);dot(x,y,3.3,red);dot(x+dx,y+dy,14,paper);
      c.strokeStyle=red;c.lineWidth=2.5;c.beginPath();c.ellipse(x+dx,y+dy,14,13,-.16,0,2*Math.PI);c.stroke();
      c.font="bold 20px 'Courier New',monospace";c.textAlign="center";c.fillStyle=red;c.fillText(letter,x+dx,y+dy+6);
    };
    data.leads.forEach((lead,i)=>jobMark(lead.pin,String.fromCharCode(65+i)));
    if(onSheet(data.position)){
      const x=X(data.position.x),y=Y(data.position.z);
      dot(x,y,8,paper);dot(x,y,5.6,red);
    }
    c.restore();
  }
  function onSheet(p){return p.x>=-248&&p.x<=352&&p.z>=-222&&p.z<=222;}
  function paint(body,data,actions){
    const page=el("div","journal-page"),s=data.story;
    const spread=el("div","journal-fold"),cover=button(null,"journal-cover",actions.map);
    cover.setAttribute("aria-label","Open the city map");
    const mast=el("span","journal-mast");
    const city=el("strong","journal-city");city.append(el("span","","Sundown"),el("span","","Bay"));
    mast.append(city,el("span","journal-map-title","Ferry & street map"));
    const chart=el("canvas","journal-chart");chart.width=840;chart.height=622;chart.setAttribute("aria-hidden","true");drawSheet(chart,data);
    const key=el("span","journal-map-key",(onSheet(data.position)?"You are here":"Off map")+" · "+data.area);
    cover.append(mast,chart,key,el("span","journal-map-open","Open map →"));
    const notes=el("div","journal-notes"),chapter=el("section","journal-chapter");
    const top=el("div","journal-chapter-line"),punch=el("span","journal-punch");punch.setAttribute("aria-hidden","true");
    for(let i=0;i<chapters.length;i++)punch.append(el("i",i<s.done?"used":""));
    top.append(el("span","journal-label","Public Record"),punch);
    chapter.append(top,el("h3","",s.title),el("p","",s.note));
    if(data.storyAction)chapter.append(button(data.storyAction,"journal-primary",actions.story));
    chapter.append(el("small","journal-count",s.done+" of "+chapters.length+" chapters complete"));
    notes.append(chapter);
    if(data.activity){
      const current=el("section","journal-current");
      current.append(el("span","journal-label","On the job"),el("h3","",data.activity.name),el("p","",data.activity.target),
        button("Back to the job →","journal-resume",actions.resume));notes.append(current);
    }else if(data.leads.length){
      const section=el("section","journal-leads"),heading=el("h4","","Work nearby");
      heading.append(el("small","","Select to mark"));section.append(heading);
      const cards=el("div","journal-cards");
      data.leads.forEach((row,i)=>{
        const card=button(null,"journal-card",()=>actions.pin(row.pin)),letter=el("span","journal-letter",String.fromCharCode(65+i));
        letter.setAttribute("aria-hidden","true");
        const details=el("span","journal-card-copy");details.append(el("strong","",row.name),el("span","",row.detail));
        const distance=el("span","journal-distance",(row.pay?"$"+row.pay+" · ":"")+row.metres+" m");
        card.setAttribute("aria-label","Mark "+row.name+" on the map, "+row.metres+" metres away"+(row.pay?", $"+row.pay:"")+". "+row.detail);
        card.title="Mark "+row.name+" on the map";card.append(letter,details,distance);cards.append(card);
      });
      section.append(cards);notes.append(section);
    }
    spread.append(cover,notes);page.append(spread);
    const nav=el("nav","journal-nav");nav.setAttribute("aria-label","Journal navigation");
    const directory=button(data.activity?"Job details":"All jobs","",actions.directory);directory.setAttribute("data-journal","directory");
    nav.append(directory,button("Controls & settings","",actions.settings),el("time","",data.time));page.append(nav);body.append(page);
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
