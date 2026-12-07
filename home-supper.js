/* A Place at the Table follows the tenants' chapter into whichever home the player opens. */
(() => {
  "use strict";
  const phases=["plates","carrying","served","finished"];
  const portions=["guest","leona"];
  const moods={
    file:{id:"pilar",name:"Nurse Pilar",first:"Pilar",
      hello:"I found Ma’s black pot under the sign-in sheets. Same nick in the rim. Where do you keep your plates?",
      set:"She used to make us turn our plates upside down while the rice steamed. Lift one. Smell that?",
      guest:"You sure? Give me the crust off the bottom. My brother always got there first.",
      leona:"Write 1B on the lid. Leona’s got three tins from me and swears they all belong to her."},
    broadcast:{id:"meli",name:"Meli Funes",first:"Meli",
      hello:"I brought the plantains. Carried them on top of the recorder so they wouldn’t mash. Two plates?",
      set:"Mrs. Bell called nine minutes after we went off air. Asked if you’d eaten. I told her I’d find out.",
      guest:"Slide that brown one over. Give me a second to put the microphone away. This part’s ours.",
      leona:"I’ll walk it over. Last time I rang her bell she made me read every name on the buzzer."}
  };
  const memory={
    file:{guest:"Pilar left a recipe on the back of a spare rent card. Beside the last line she drew the nick in her mother’s pot.",
      leona:"Leona returned the tin with a strip of blue tape on the lid: 1B. Inside, she tucked the browned rice Pilar never got as a kid."},
    broadcast:{guest:"Under the door is a folded dedication slip. Meli wrote TWO PLATES across the song-request box. The little red ON AIR square is blank.",
      leona:"Leona returned the tin with two guava sweets and a dedication slip. Meli has penciled in the first song Leona ever danced to."}
  };
  let previousGuest=null;
  function read(raw,civic){
    if(!raw||civic.chapter!=="closed"||!moods[civic.choice]||raw.choice!==civic.choice||
        !civic.houses.includes(raw.home)||!phases.includes(raw.phase))return null;
    const done=raw.phase==="finished";
    if(done&&(!portions.includes(raw.portion)||!Number.isSafeInteger(raw.day)||raw.day<0))return null;
    return {home:raw.home,choice:raw.choice,phase:raw.phase,portion:done?raw.portion:"",day:done?raw.day:0,remembered:done&&raw.remembered===true};
  }
  function merge(current,incoming,civic){
    const other=read(incoming,civic);
    if(!other)return current;
    if(!current)return other;
    if(other.home!==current.home||other.choice!==current.choice)return current;
    if(phases.indexOf(other.phase)>phases.indexOf(current.phase))return other;
    if(other.phase==="finished"&&current.phase==="finished"&&other.portion===current.portion&&other.remembered)current.remembered=true;
    return current;
  }
  function bind(r,b,day,now,meliColors){
    const record=b.supper;
    if(b.chapter!=="closed"||!b.houses.includes(r.place)||!moods[b.choice]||record&&record.home!==r.place){r.supper=null;return;}
    const tomorrow=record?.phase==="finished"&&day>record.day;
    const phase=tomorrow?"morning":record?.phase||"invite",mood=moods[b.choice];
    if(r.supper?.phase===phase&&r.supper.choice===b.choice&&r.supper.portion===(record?.portion||"")&&r.supper.remembered===!!record?.remembered)return;
    const layout=BayHomeRooms.supper(r.place);
    let guest=null;
    if(phase!=="invite"&&phase!=="morning"){
      const old=previousGuest;
      if(old?.home===r.place&&old.id===mood.id){
        guest=old;
        if(guest.awayAt!=null&&guest.down&&!guest.down.roomPlace){
          guest.down.age+=Math.max(0,now-guest.awayAt);
          if(guest.down.age>=guest.down.duration)guest.down=null;
        }
        guest.awayAt=null;
      }else{
        const colors=b.choice==="file"?BayWardEffects.nurseColors:meliColors;
        guest={...layout.guest,home:r.place,id:mood.id,name:mood.name,y:0,
          yaw:Math.atan2(layout.table.x-layout.guest.x,layout.table.z-layout.guest.z),
          style:4,role:"local",streetPost:true,colors,skin:colors[0],shirt:colors[1],pants:colors[2]};
        previousGuest=guest;
      }
    }
    const points=[];
    const add=(anchor,action,label)=>points.push({...layout[anchor],supper:action,label});
    if(phase==="invite")add("invitation","invite","Invite "+mood.first+" in for supper");
    if(phase==="plates")add("sideboard","plates","Pick up two enamel plates");
    if(phase==="carrying")add("setting","set","Lay both plates on the supper table");
    if(phase==="served"){
      add("guest","guest","Give "+mood.first+" the last helping");
      add("tin","leona","Pack the last helping for Leona");
    }
    if(phase==="finished")add("guest","visit","Sit a minute with "+mood.first);
    if(phase==="morning")add("invitation","read",record.portion==="leona"?"Open Leona’s returned tin":b.choice==="file"?"Read Pilar’s recipe card":"Read Meli’s dedication slip");
    const hint=phase==="plates"?"Pick up two enamel plates at the sideboard.":phase==="carrying"?"Carry the plates to the table.":
      phase==="served"?"The last helping: serve "+mood.first+" at the table, or fill Leona’s tin by the shelf.":"";
    r.supper={phase,choice:b.choice,portion:record?.portion||"",remembered:!!record?.remembered,guest,points,people:guest?[guest]:[],hint};
  }
  function leave(r,now){if(r.supper?.guest?.down)r.supper.guest.awayAt=now;}
  function use(r,b,action,day){
    const s=r.supper,record=b.supper;
    if(!s||!s.points.some(p=>p.supper===action)||s.guest?.down)return;
    const m=moods[s.choice];
    if(action==="invite"&&!record){
      b.supper={home:r.place,choice:b.choice,phase:"plates",portion:"",day:0,remembered:false};
      return [m.name,m.hello];
    }
    if(!record||record.home!==r.place)return;
    if(action==="plates"&&record.phase==="plates"){
      record.phase="carrying";return ["Two enamel plates","Carry them to the supper table."];
    }
    if(action==="set"&&record.phase==="carrying"){
      record.phase="served";return [m.name,m.set];
    }
    if(portions.includes(action)&&record.phase==="served"){
      Object.assign(record,{phase:"finished",portion:action,day});return [m.name,m[action]];
    }
    if(action==="visit"&&record.phase==="finished")return [m.name,s.choice==="file"?"My coat can stay on the hook another minute.":"I told the desk to put the phone on hold."];
    if(action==="read"&&record.phase==="finished"&&day>record.day){
      record.remembered=true;return [record.portion==="leona"?"Leona’s tin":m.first+"'s note",memory[b.choice][record.portion]];
    }
  }
  function porch(record,day){
    if(record?.phase!=="finished"||!(day>record.day))return "";
    if(record.portion==="guest")return record.choice==="file"?"Leona taps her rent card. “Pilar asked me for a clean one. Said she owed you a recipe.”":
      "Leona turns down her radio. “Meli told me she had a whole meal with you and didn’t record a word. Good.”";
    return record.choice==="file"?"Leona pats her apron pocket. “You sent me the crispy bit. Check that tin I left at yours.”":
      "Leona hums a few bars. “Meli stayed for a song when she brought your plantains. I wrote the name down for you.”";
  }
  function progress(record,day){
    if(!record)return null;
    const name=moods[record.choice].first,home=BayCivicLife.plans[record.home].name;
    let line;
    if(record.phase==="plates")line=name+" is at "+home+". Find the two enamel plates on the sideboard.";
    else if(record.phase==="carrying")line="Lay both plates on the table at "+home+". "+name+" brought supper.";
    else if(record.phase==="served")line="At "+home+", there’s one helping left for "+name+" or Leona.";
    else{
      line=record.portion==="leona"?name+" took the last helping from "+home+" to Leona.":"You and "+name+" shared the last helping at "+home+".";
      if(day>record.day)line+=record.remembered?" "+memory[record.choice][record.portion]:" See what was left by your front door.";
    }
    return {state:record.phase==="finished"?"Complete":"Current",line,home};
  }
  window.BayHomeSupper={read,merge,bind,leave,use,porch,progress};
})();
