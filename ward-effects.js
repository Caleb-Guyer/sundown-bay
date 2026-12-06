/* Pilar keeps one numbered effects bag per patient at Palm County Clinic. */
(() => {
  "use strict";
  const windowPin={x:-90.9,z:60.75,kind:"clinic-effects",name:"Palm Clinic · Belongings window"};
  const counter={x:15,z:10,label:"Nurse Pilar · Check your belongings"};
  const staff={x:16.25,z:12.33,y:0,yaw:-2.66,name:"Nurse Pilar",style:4,role:"local",streetPost:true};
  const patients={
    guest:{name:"MARLIN / ROOM 14",item:"Room 14 key",line:"Fourteen. I used to clean that room on Sundays. The key still sticks, doesn’t it?"},
    frankie:{name:"PRADO, FRANKIE",item:"Film can · roll 27",line:"I told them to leave the lid on. My brother opened a roll at the beach once. Forty pictures of orange."}
  };
  const nurseColors=["#aa745a","#639b94","#43575e"];
  function read(raw){
    const effects={};
    for(const lead of Object.keys(patients)){
      const coat=raw?.[lead];
      if(["street","sol","mercado"].includes(coat)||coat!=="clinicgown"&&BayLowTide.custom(coat))effects[lead]=coat;
    }
    return effects;
  }
  function garment(lead,id){
    if(id==="street")return lead==="frankie"?"Location jacket":"Street shirt";
    return BayLowTide.wardrobe.find(s=>s.id===id)?.name||(id==="sol"?"Sol Beach No. 14":"Mercado No. 14");
  }
  function atDesk(r){return r?.place==="ward"&&Math.hypot(r.x-counter.x,r.z-counter.z)<1.85;}
  const roundLines={
    window:["Want me to pull the blind, Odessa?","Leave me a crack. My sister waves from the bus stop."],
    court:["How’s that little radio holding up?","You moved it two inches and the ballgame came back."],
    deck:["Your wheels keep catching on my cart, Dani.","Turn the board over. There. Brakes."],
    crate:["Did your sister pick up that crate?","She left three oranges in it. Take one when you go."],
    seedlings:["Bea came by and turned the pot for you.","I know. All the flowers were facing me when I woke up."]
  };
  function overhearRound(r,staff,now,speechEnds){
    const nurse=staff.at(-1),bay=nurse.round===5?1:nurse.round===7?2:0;
    const patient=staff[bay];
    // Only the open side of the occupied room is within earshot.
    if(!bay||!nurse.waiting||nurse.talking>0||nurse.down||patient.down||r.weapon?.slot||r.callBay!=null||r.bedsideVisit||
      r.x<22.5||(bay===1?r.z>=7.5:r.z<=12.5)||Math.hypot(r.x-nurse.x,r.z-nurse.z)>3.8){
      r.roundReply=null;return;
    }
    const pending=r.roundReply;
    if(pending){
      if(pending.patient!==patient||speechEnds!==pending.at){r.roundReply=null;return;}
      if(now<pending.at)return;
      r.roundReply=null;
      return {name:patient.name,text:pending.line,seconds:3.6};
    }
    if(speechEnds>now||nurse.waiting<3||r.heardAtBed?.[bay]===patient)return;
    const lines=roundLines[r.inpatients?.[bay-1]?.item]||roundLines[patient.bed.id];
    (r.heardAtBed||=[])[bay]=patient;
    r.roundReply={patient,at:now+2.65,line:lines[1]};
    return {name:nurse.name,text:lines[0],seconds:2.65};
  }
  function furniture(g){
    // A glazed green counter with one lowered shelf for returning parcels.
    g.box(16.60,.48,10.6,1.48,.94,2.6,"#5b867e");
    g.box(16.57,.99,10.6,1.65,.10,2.67,"#d3bea1");
    for(const z of [9.88,10.62,11.32])g.box(15.84,.50,z,.044,.66,.62,"#487970");
    g.box(16.19,1.23,10.16,.52,.39,.34,"#b99062");
    g.box(16.19,1.47,10.16,.48,.09,.29,"#98774e");
    g.box(15.917,1.25,10.16,.023,.19,.18,"#e8d8ac");
    g.box(16.27,1.08,11.33,.48,.05,.62,"#5d4b3a");
    g.box(16.26,1.114,11.32,.42,.024,.49,"#e3dcbd");
    for(const z of [11.18,11.3,11.42])g.box(16.25,1.13,z,.32,.008,.011,"#839283");
    // Glass over the old counter clock, with the minute hand tipped toward the door.
    g.box(17.37,2.32,10.60,.08,.56,.56,"#506460");
    g.box(17.31,2.32,10.60,.06,.45,.45,"#e5deca");
    g.box(17.27,2.38,10.60,.023,.12,.022,"#334848");
    g.box(17.27,2.32,10.53,.023,.022,.15,"#334848");
  }
  function exterior(list,model,see){
    if(!see(windowPin,65))return;
    const key="palm-clinic/effects-window";
    model(key,g=>{
      g.box(0,1.48,0,1.35,1.06,.075,"#476e69");
      g.box(0,1.53,.05,1.18,.75,.035,"#84aaa2");
      for(const x of [-.54,0,.54])g.box(x,1.54,.085,.036,.77,.045,"#d0d6bc");
      g.box(0,1.11,.12,1.48,.08,.23,"#e4cdac");
      g.box(-.25,1.31,.15,.31,.31,.13,"#b78f67");
      g.box(-.25,1.30,.225,.13,.13,.025,"#e9d9ab");
      g.box(.72,1.51,.1,.24,.26,.06,"#d1c7ae");
      g.box(.72,1.50,.147,.096,.096,.05,"#4c7467");
    });
    list.push([key,windowPin.x,.16,59.47,0]);
  }
  function map(c){
    c.fillStyle="#547c71";c.fillRect(3.67,2.33,.28,.52);
    c.fillStyle="#d3bd90";c.fillRect(3.66,2.34,.27,.09);
    c.fillStyle="#8d6849";c.fillRect(3.66,2.62,.12,.10);
  }
  function ticket(canvas,lead,coat){
    const c=canvas.getContext?.("2d");if(!c)return;
    const patient=patients[lead],w=canvas.width=600,h=canvas.height=208;
    c.fillStyle="#426b65";c.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=53){c.fillStyle="#4a726c";c.fillRect(x,0,1,h);}
    c.save();c.translate(100,106);c.rotate(-.075);
    const poly=(points,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();c.fill();};
    poly([[-70,-67],[62,-67],[77,-38],[70,68],[-66,68],[-75,-34]],"#a27b52");
    poly([[-64,-62],[56,-62],[65,-38],[61,61],[-58,61],[-65,-39]],"#be9567");
    poly([[-70,-67],[62,-67],[51,-44],[-58,-42]],"#d0ae7f");
    c.fillStyle="#ece1b9";c.fillRect(-38,-16,72,43);c.fillStyle="#46645d";c.font="bold 10px monospace";c.fillText("P.C. CLINIC",-32,-1);
    c.font="bold 13px monospace";c.fillText(lead==="guest"?"RM 14":"F PRADO",-32,17);
    c.restore();c.save();c.translate(173,147);c.rotate(.19);
    if(lead==="guest"){
      c.strokeStyle="#b4a98b";c.lineWidth=4;c.beginPath();c.arc(0,0,10,0,Math.PI*2);c.stroke();
      poly([[7,-4],[46,-4],[47,1],[42,5],[37,3],[34,7],[30,4],[9,4]],"#c1a35e");
      poly([[-7,3],[1,14],[-9,43],[-21,42],[-24,18]],"#a2503b");
      c.fillStyle="#f8e4b2";c.font="bold 10px monospace";c.fillText("14",-19,31);
    }else{
      poly([[-3,-13],[22,-11],[44,-25],[62,-24],[63,-7],[45,-8],[23,7],[-4,6]],"#746141");
      c.fillStyle="#dbc48d";for(const [x,y] of [[25,-12],[32,-17],[39,-21],[47,-23],[54,-23]])c.fillRect(x,y,3,3);
      c.fillStyle="#303e3a";c.fillRect(-25,-17,29,35);c.fillStyle="#d4a854";c.fillRect(-25,-11,29,20);
      c.fillStyle="#314641";c.font="bold 10px monospace";c.fillText("27",-18,3);
    }c.restore();
    c.save();c.translate(244,15);c.rotate(.017);
    c.fillStyle="#ccc4a5";c.fillRect(4,4,329,172);c.fillStyle="#efe7cb";c.fillRect(0,0,329,172);
    c.strokeStyle="#78978a";c.lineWidth=1;
    for(const y of [43,84,113,144]){c.beginPath();c.moveTo(14,y);c.lineTo(313,y);c.stroke();}
    c.fillStyle="#3e5e54";c.font="bold 13px monospace";c.fillText("PALM COUNTY   /   PATIENT PROPERTY",14,25);
    c.font="bold 18px monospace";c.fillText(patient.name,14,67);
    c.fillStyle="#3e4d48";c.font="15px Georgia";c.fillText(garment(lead,coat),14,105);c.fillText(patient.item,14,135);
    c.font="italic 13px Georgia";c.fillText("Received, P. · Evenings",154,160);c.restore();
  }
  function dischargeCopy({patient,incident,place,vehicle,plate,admitted,reviewed}){
    const paper=document.createElement("article"),head=document.createElement("header");
    paper.className="discharge-copy";paper.setAttribute("aria-label","Palm County Clinic discharge copy");
    const clinic=document.createElement("small"),title=document.createElement("h3"),date=document.createElement("span");
    clinic.textContent="Palm County Clinic · Ward 2";title.textContent="Discharge copy";date.textContent=admitted;
    head.append(clinic,title,date);paper.append(head);
    const lines=document.createElement("dl");
    function field(label,value){
      if(!value)return;
      const term=document.createElement("dt"),entry=document.createElement("dd");
      term.textContent=label;entry.textContent=value;lines.append(term,entry);
    }
    field("Patient",patient);field("Admitted for",incident);field("Collected from",place);
    field("Vehicle",[vehicle,plate].filter(Boolean).join(" · "));
    paper.append(lines);
    const followup=document.createElement("footer"),label=document.createElement("small"),status=document.createElement("span");
    label.textContent="Walk-in follow-up";
    status.textContent=reviewed?"Seen by Ora Bell · "+reviewed:"Bring this copy to Ora Bell in receiving.";
    followup.append(label,status);paper.append(followup);
    return paper;
  }
  window.BayWardEffects={windowPin,counter,staff,nurseColors,patients,read,garment,atDesk,overhearRound,furniture,exterior,map,ticket,dischargeCopy};
})();
