/* Pause navigation, campaign progress and nearby job recommendations. */
(() => {
  "use strict";
  const chapters=["Six Sharp","Last Exposure","The Six O’Clock Boat","First Crossing","Room Tone","The Public Slip"];
  function story(book){
    const charter=BayLandingOrder.charter(book);
    const done=charter?6:book.airings||book.hearing?5:book.trips||book.cut?4:book.stage==="filed"||book.pass?3:
      book.stage==="return"||book.route?2:book.intro||book.stage!=="arrival"?1:0;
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
    {id:"soundcheck",name:"Saturday Soundcheck",detail:"Back a Stepside with twin tens onto Paz’s chalk across from Portside Tire."},
    {id:"key-run",name:"Last Light Run",detail:"Vic is taking a race reel across the keys. He needs a getaway driver.",pay:280},
    {id:"canal-haul",name:"Canal Road freight",detail:"Sol Freight needs two crates moved to Bay Ice.",pay:BayCanalTraffic.job.pay},
    {id:"collection",name:"Last Collection",detail:"Romy is waiting by the Marlin laundry door."},
    {id:"race",name:"Coastline Circuit",detail:"Find Luz at the club timing stand."},
    {id:"dash",name:"Low Tide Dash",detail:"The footrace starts on the boardwalk."},
    {id:"one-good-take",name:"One Good Take",detail:"Romy needs a second driver at the meet."},
    {id:"ferry",name:"Last Ferry Out",detail:"Pick up Inez at the Marlin Motel."}
  ];
  function recommend(p,pins,pickup,paidCollection,notice,caseInProgress){
    const nearby=[];
    for(const lead of leads){
      const pin=pins.find(site=>site.id===lead.id);
      if(!pin||lead.id==="collection"&&paidCollection)continue;
      const metres=Math.round(Math.hypot(p.x-pin.x,p.z-pin.z));
      nearby.push({...lead,pin,metres,rank:metres-(pickup&&lead.id==="canal-haul"?300:0)});
    }
    if(notice){
      const metres=Math.round(Math.hypot(p.x-notice.x,p.z-notice.z));
      nearby.push({name:"Sixty-Day Notice",detail:notice.objective,pin:notice,metres,rank:caseInProgress?-Infinity:metres});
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
  function paint(body,data,actions,initial="map"){
    const shell=el("div","pause-shell"),bar=el("div","pause-bar"),tabs=el("div","pause-tabs"),view=el("section","pause-view");
    tabs.setAttribute("role","tablist");tabs.setAttribute("aria-label","Pause menu");
    view.id="pause-view";view.setAttribute("role","tabpanel");
    const commands=el("div","pause-commands"),stats=el("div","pause-stats"),balance=el("strong","",data.balance);
    stats.setAttribute("aria-label","Wallet");stats.append(balance);
    const resume=button("Resume game","resume-game",actions.resume);
    resume.setAttribute("aria-keyshortcuts","Escape");resume.append(el("kbd","","Esc"));
    commands.append(stats,resume);bar.append(tabs);shell.append(commands,bar,view);body.append(shell);
    let releaseMap=null;
    const ids=["pause","map","jobs","story","motors","multiplayer","achievements","settings"],buttons=[];
    function select(id,focus=false){
      actions.selected?.(id);
      releaseMap?.();releaseMap=null;
      shell.setAttribute("data-tab",id);view.setAttribute("aria-labelledby","pause-tab-"+id);
      buttons.forEach((b,i)=>{const selected=ids[i]===id;b.setAttribute("aria-selected",String(selected));b.tabIndex=selected?0:-1;});
      view.replaceChildren();view.scrollTop=0;
      if(id==="map"){
        releaseMap=BayPauseMap.show(view,data,actions);
      }
      if(id==="jobs"){view.append(heading("","Jobs"));jobsPage(view);}
      if(id==="pause")actions.pause(view);
      if(id==="multiplayer"){
        view.append(heading("","Multiplayer"));const lobby=el("div","lobby-tab");view.append(lobby);actions.multiplayer(lobby);
      }
      if(id==="story")storyPage();
      if(id==="motors")actions.motors(view);
      if(id==="achievements")awardsPage();
      if(id==="settings")settingsPage();
      if(focus)buttons[ids.indexOf(id)].focus({preventScroll:true});
    }
    for(const [i,id] of ids.entries()){
      const b=button(id==="map"?"Map":id==="motors"?"Motor club":id[0].toUpperCase()+id.slice(1),"pause-tab",()=>select(id,true));
      b.id="pause-tab-"+id;b.setAttribute("role","tab");b.setAttribute("aria-controls",view.id);
      if(id==="map"||id==="jobs"){
        b.setAttribute("aria-label",b.textContent);b.setAttribute("aria-keyshortcuts",id==="map"?"M":"J");
      }
      b.addEventListener("keydown",e=>{
        let to=i;
        if(e.key==="ArrowRight")to=(i+1)%ids.length;else if(e.key==="ArrowLeft")to=(i+ids.length-1)%ids.length;
        else if(e.key==="Home")to=0;else if(e.key==="End")to=ids.length-1;else return;
        e.preventDefault();e.stopPropagation();select(ids[to],true);
      });
      buttons.push(b);tabs.append(b);
    }
    function heading(kicker,title){
      const h=el("header","pause-section-head");if(kicker)h.append(el("small","",kicker));h.append(el("h3","",title));return h;
    }
    function storyPage(){
      const s=data.story,article=el("article","pause-story"),hero=el("div","pause-story-hero"),copy=el("div","pause-story-copy");
      copy.append(heading("Public Record",s.title),el("p","",s.note));
      if(data.storyAction)copy.append(button(data.storyAction,"pause-action",actions.story));
      const photo=el("canvas","story-still");photo.width=576;photo.height=324;photo.setAttribute("role","img");photo.setAttribute("aria-label","Mara’s photograph of Lot 14 in Port Sol");
      const g=photo.getContext?.("2d");if(g)BayExposureArt.drawPhoto(g,photo.width,photo.height);
      hero.append(copy,photo);article.append(hero);
      const list=el("ol","pause-chapters");list.setAttribute("aria-label","Campaign progress");
      for(const [i,name] of chapters.entries()){
        const state=i<s.done?"Complete":i===s.done?"Current":"Upcoming",row=el("li","chapter-"+state.toLowerCase());
        row.append(el("span","chapter-number",String(i+1).padStart(2,"0")),el("strong","",name),el("small","",state));list.append(row);
      }
      let count=chapters.length,done=s.done;
      function sideStory(progress,title,route,routeLabel,action){
        if(!progress)return;
        count++;if(progress.state==="Complete")done++;
        const row=el("li","chapter-"+progress.state.toLowerCase()+" notice-chapter");
        row.append(el("span","chapter-number",String(count).padStart(2,"0")),el("strong","",title),el("small","",progress.state),el("p","",progress.line));
        if(routeLabel&&action){
          const mark=button("Mark "+routeLabel,"pause-subaction",action);
          mark.setAttribute("data-journal",route);row.append(mark);
        }
        list.append(row);
      }
      sideStory(s.notice,"Sixty-Day Notice","notice-route",data.noticePin?.name,actions.notice);
      sideStory(s.supper,"A Place at the Table","supper-route",s.supper?.home,actions.supper);
      sideStory(s.soundings,"The Sounding Book","sounding-route",s.soundings?.place,actions.soundings);
      article.append(el("h4","chapter-count",done+" of "+count+" chapters complete"),list);
      actions.replays?.(article);
      view.append(article);
    }
    function jobsPage(target){
      if(data.activity){
        const current=el("article","pause-current");current.append(el("h3","",data.activity.name),el("p","",data.activity.target),
          button("Resume job","pause-action",actions.resume));target.append(current);
      }else{
        const list=el("div","pause-leads");
        for(const lead of data.leads){
          const notice=lead.pin===data.noticePin;
          const b=button(null,"pause-lead",notice?actions.notice:()=>actions.pin(lead.pin));
          if(notice)b.setAttribute("data-journal","notice-lead");
          b.append(el("strong","",lead.name),el("span","",lead.detail),el("small","",(lead.pay?"$"+lead.pay+" · ":"")+lead.metres+" m   /   Mark location"));list.append(b);
        }
        target.append(list);
      }
      const browse=button(data.activity?"Job details & directory":"Browse all jobs","pause-subaction",directoryPage);
      browse.setAttribute("data-journal","directory");target.append(browse);
    }
    function directoryPage(){
      actions.selected?.("directory");releaseMap?.();releaseMap=null;shell.setAttribute("data-tab","directory");
      view.replaceChildren();view.scrollTop=0;
      const back=button("← Back to jobs","pause-subaction",()=>select("jobs",true));
      const list=el("div","pause-directory");view.append(back,list);actions.directory(list);
      back.focus({preventScroll:true});
    }
    function awardsPage(){
      view.append(heading("","Achievements"));const list=el("div","award-list");
      for(const a of data.awards()){
        const row=el("article","award-line");row.append(el("strong","",a.name),el("small","",a.hint));
        if(a.ready&&!a.claimed)row.append(button("Claim $"+a.pay,"pause-action",()=>actions.claim(a.id,updatedBalance=>{
          balance.textContent=updatedBalance;
          if(Array.from(view.children).includes(list))select("achievements");
        })));else row.append(el("span","award-state",a.claimed?"Paid":"$"+a.pay+" · Locked"));
        list.append(row);
      }
      view.append(list);
      if(data.titles.length){view.append(heading("","Registered vehicles"));
        for(const [key,title] of data.titles)view.append(button(title.plate+" · "+title.name+" · Locate","pause-subaction",()=>actions.locate(key)));
      }
    }
    function settingsPage(){
      const title=heading("","Settings");view.append(title);
      const layout=el("div","settings-layout"),camera=el("section","settings-group"),sidebar=el("div","settings-sidebar"),sound=el("section","settings-group");
      const list=el("div","pause-options"),audio=el("div","pause-audio");
      camera.append(el("h4","","Camera"),list);sound.append(el("h4","","Sound"),audio);
      sidebar.append(sound);layout.append(camera,sidebar);view.append(layout);
      const refresh=()=>{
        const group=[list,audio].find(g=>Array.from(g.children).includes(document.activeElement));
        const index=group?Array.from(group.children).indexOf(document.activeElement):-1;
        list.replaceChildren();audio.replaceChildren();actions.settings(list,refresh,audio);
        if(group)group.children[index]?.focus({preventScroll:true});
      };
      actions.settings(list,refresh,audio);
      const controls=el("details","pause-bindings");controls.append(el("summary","","Keyboard & mouse"));actions.controls(controls);sidebar.append(controls);
      actions.performance?.(sidebar);
      const performance=Array.from(sidebar.children).find(child=>child.id==="performance-tools");
      if(performance){
        const jump=button("Performance","settings-performance-link",()=>{
          performance.open=true;const summary=performance.children[0];summary.focus({preventScroll:true});summary.scrollIntoView?.({block:"nearest"});
        });
        jump.setAttribute("aria-controls",performance.id);title.append(jump);
      }
    }
    select(initial);
    return {select,dispose(){releaseMap?.();releaseMap=null;}};
  }
  function directory(body){
    const rows=Array.from(body.children).filter(x=>x.tagName==="BUTTON");
    if(rows.length<8)return;
    const bar=el("div","directory-search"),input=el("input",""),count=el("output","");
    input.type="search";input.placeholder="Search jobs, places and records";input.setAttribute("aria-label",input.placeholder);count.setAttribute("aria-live","polite");
    const words=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    const entries=rows.map(row=>({row,words:words(row.textContent)}));
    function filter(){const terms=words(input.value.trim()).split(/\s+/);let matches=0;
      for(const item of entries){item.row.hidden=!terms.every(term=>item.words.includes(term));if(!item.row.hidden)matches++;}
      count.textContent=matches?matches+" of "+rows.length:"No matches";
    }
    bar.append(input,count);body.prepend(bar);input.addEventListener("input",filter);input.value="";filter();
  }
  window.BayCityJournal={story,recommend,paint,directory};
})();
