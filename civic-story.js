/* Sixty-Day Notice. Read from the active save at each transaction, including after a cross-tab merge. */
(() => {
  "use strict";
  const site=id=>BayCivicLife.sites.find(s=>s.id===id);
  function pin(save,id,clinic,cinema){
    return id==="file"?{x:clinic.x+1.6,z:clinic.z+1.5,name:"Palm Clinic · records desk",id,kind:"witness"}:
      id==="porch"?{...BayPelicanLanding.approach,id,name:"Inés Bell · Pelican Flats landing"}:
      id==="broadcast"?{x:cinema.x-.32,z:cinema.z+2,name:"Cine Luna · press box",id,kind:"witness"}:site(id);
  }
  function nextId(b){return b.chapter==="parcel"?"store":b.chapter==="decide"?b.choice:b.chapter==="return"?"flats":null;}
  function lead(b,branch){
    const id=b.chapter==="closed"?(b.choice&&!b.porch?"porch":null):b.chapter?nextId(b):"flats";
    if(!id)return null;
    const spot=branch(id);
    const [name,objective]={
      flats:["Leona Bell · Pelican Flats",b.chapter==="return"?"Bring the brass number back to Leona":"Meet Leona on the landing"],
      store:["Turnstile Outfitters",b.cardsFound?"Choose where to take the rent cards":"Find the rent cards at Turnstile"],
      file:["Pilar · Palm Clinic records","File the households with Pilar"],
      broadcast:["Meli · Cine Luna press box","Bring the interview to Meli"],
      porch:["Inés Bell · Pelican Flats landing",b.choice==="file"?"Help Inés hang the ninth rent card":"Tune the porch radio with Inés"]
    }[id];
    return {x:spot.x,z:spot.z,id,kind:"rent-case",name,objective};
  }
  function progress(b){
    if(b.chapter==="closed"){
      const filed=b.choice==="file",visited=b.porch===b.choice;
      return {state:"Complete",line:filed?"Nine households entered on the county roll. "+(visited?"You helped Inés put up the last card.":"Inés has one card left to hang on the Pelican Flats landing."):
        "Leona’s testimony aired from Cine Luna. "+(visited?"You heard the family’s reply on the porch set.":"Inés is trying to get the station on her porch radio at Pelican Flats.")};
    }
    return {state:b.chapter?"Current":"Available",line:b.chapter==="parcel"?(b.cardsFound?"The nine rent cards are out. Choose where to take them at Nilo’s counter.":"Find Cora’s yellow racing jacket at Turnstile Outfitters."):b.chapter==="decide"?
      (b.choice==="file"?"Pilar is waiting for the cards at Palm Clinic.":"Meli has the microphone ready at Cine Luna."):b.chapter==="return"?"Bring the brass number home to Leona.":"Meet Leona on the landing of Pelican Flats."};
  }
  function at(hero,b,branch){
    const sites=b.chapter==="decide"&&b.choice?[branch(b.choice),...BayCivicLife.sites]:BayCivicLife.sites;
    return sites.find(s=>Math.hypot(hero.x-s.x,hero.z-s.z)<1.8);
  }
  function panel(body,spot,e){
    const save=e.save,b=save.civic,para=words=>{const p=document.createElement("p");p.textContent=words;body.append(p);};
    const button=(title,detail,right,act)=>body.append(e.button(title,detail,right,act));
    const route=words=>{e.advance();e.commit();e.close();e.speak("Leona Bell",words);};
    if(spot.id==="flats"&&!BayCivicLife.cast[1].down){
      if(!b.chapter){
        para("Leona Bell stands on the landing with half a brass number in her hand. Inside, somebody has painted straight over the pencil marks that measured her kids.");
        button("Sixty-Day Notice","The new deed calls these flats vacant. Leona has one night to prove who lives here.","Take the case",()=>{
          if(save.civic.chapter||BayCivicLife.cast[1].down)return;save.civic.chapter="parcel";route("Cora sewed our rent cards into a jacket at Turnstile. Get there before the last curtain.");e.film("rentNotice");
        });
      }else if(b.chapter==="return"){
        const filed=b.choice==="file";
        para(filed?"Leona unfolds the stamped rent cards. Someone has ruled a line through VACANT and written nine names beneath it.":"A radio is playing on the porch. Leona hears her mother’s voice outside nine different windows. The city has suspended the sale.");
        button("Return the brass number","Leona holds the ladder while you screw the number back above the landing.","Finish chapter",()=>e.sale(()=>{
          if(e.screen()!=="civic-flats"||save.civic.chapter!=="return"||BayCivicLife.cast[1].down)return;
          save.wallet+=135;save.paid++;save.civic.chapter="closed";e.advance();e.commit();e.close();
          e.speak("Leona Bell",filed?"They want all nine signatures. They can climb the stairs like everybody else.":"Somebody rang the station asking which room was mine. They wanted to send flowers.");
          e.note("Sixty-Day Notice","Nine households on record · $135",5);e.film(filed?"rentFiled":"rentOnAir");
        }));
      }else if(b.chapter==="closed")para(b.choice==="file"?(b.porch?"All nine signed rent cards hang under glass by the door.":"Inés is on the landing with a loose rent card and two brass tacks."):
        (b.porch?"Inés keeps the radio set to the station that took the families’ calls.":"A radio sits on the sill beside a bunch of flowers. Inés motions you over to help find the station."));
      else{const target=lead(b,e.branch);if(target)button("Follow Leona’s case",target.name,"Mark on map",e.track);}
      const supper=BayHomeSupper.porch(b.supper,e.day);if(supper)para(supper);
    }
    if(spot.id==="store"||spot.id==="wardrobe"){
      if(spot.id==="store"&&b.chapter==="parcel"){
        if(!b.cardsFound){
          para("Nilo takes a yellow racing jacket off the alterations rail. “For Leona? Cora said you'd know what to look for.”");
          button("Inspect the racing jacket","Look through the lining at Nilo’s cutting table.","Examine",e.jacket);
        }else{
          para("Nine rent cards, still folded to fit the lining. The clinic can put the names on record. Cine Luna can let the families speak for themselves.");
          for(const [choice,label,detail] of [["file","Take the cards to Palm Clinic","Pilar can enter the names in the public records."],["broadcast","Take them to Cine Luna","Meli can put the families’ voices on the air."]])
            button(label,detail,"Choose route",()=>{if(save.civic.chapter!=="parcel"||!save.civic.cardsFound)return;save.civic.chapter="decide";save.civic.choice=choice;route(choice==="file"?"Pilar knows our handwriting. She took the rent upstairs when Ma was sick.":"Tell Meli I can do the talking. Nobody ever asked what those rooms sounded like.");});
        }
      }
      if(spot.id==="store"&&b.chapter==="closed"&&!save.threads.owned.includes("firstfloor"))
        button("Pick up the 1B pit jacket","Leona had Nilo close the lining for you. The blue thread is still there.","From the tenants",()=>e.sale(()=>{
          if(e.screen()!=="civic-store"||save.civic.chapter!=="closed"||save.threads.owned.includes("firstfloor"))return;
          save.threads.owned.push("firstfloor");save.threads.rev++;e.commit();e.refresh();
        }));
      if(e.counterOnly)return;
      const shop=spot.id==="store",stock=BayLowTide;
      const clothes=stock.wardrobe.filter(i=>save.threads.owned.includes(i.id)||shop&&stock.turnstile.includes(i));
      for(const item of [...clothes,{id:"street",name:"Street clothes"}]){
        const owned=item.id==="street"||save.threads.owned.includes(item.id);
        button(item.name,item.note||"Your everyday wardrobe.",e.worn()===item.id?"Wearing":owned?"Wear":e.cash(item.price),()=>e.sale(()=>{
          if(e.screen()!=="civic-"+spot.id||!stock.outfit(save,e.lead(),item.id,shop))return;
          e.wear(item.id);e.commit();e.close();e.note("Wardrobe",item.name,2.5);
        }));
      }return;
    }
    if(spot.kind==="witness"&&b.chapter==="decide"&&b.choice===spot.id){
      const file=spot.id==="file";
      para(file?"Pilar slides a green records book under the glass. There is space for nine names.":"Meli puts the microphone on the ticket counter. The red light comes on. Leona starts with the year she moved in.");
      button(file?"Enter the households":"Broadcast the interview","Return to Leona with the receipt.","Sign off",()=>{if(save.civic.chapter!=="decide"||save.civic.choice!==spot.id)return;save.civic.chapter="return";route("Come back up the stairs. Bring the screwdriver this time.");});return;
    }
    if(!spot.price)return;
    if(b.houses.includes(spot.id)){
      button("Go inside",spot.name,"Your keys",()=>{e.close();e.open(spot.id);});return;
    }
    para((spot.id==="flats"?"First-floor walk-up with a bedroom and clothes rail.":"A bungalow with a private bedroom and wardrobe.")+" The deed costs "+e.cash(spot.price)+".");
    button("Buy the property","Pay from your wallet and keep the deed.",e.cash(spot.price),()=>e.sale(()=>{
      if(e.screen()!=="civic-"+spot.id||save.civic.houses.includes(spot.id))return;
      if(save.wallet<spot.price){e.note(spot.name,"You need "+e.cash(spot.price-save.wallet)+" more.",3);return;}
      save.wallet-=spot.price;save.civic.houses.push(spot.id);e.commit();e.close();e.open(spot.id);
    }));
  }
  window.BayCivicStory={pin,nextId,lead,progress,at,panel};
})();
