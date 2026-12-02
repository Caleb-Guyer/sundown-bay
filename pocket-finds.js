/* Six billfolds belong to six people. Money and the owner's keepsake travel together. */
(() => {
  "use strict";
  const items={
    meli:{title:"Two sisters at the tape",mark:"41",ink:"#48716c",leather:"#914d43",amount:18,kind:"photo",ask:"That's my finish-line print peeking out. Did the cash stay in there too?",thanks:"Look at forty-one. Both feet off the ground. I never got that shot again.",short:"You've brought the picture back. The eighteen dollars came out of the film envelope."},
    marisol:{title:"The spare race bib",mark:"40",ink:"#904639",leather:"#745b42",amount:24,kind:"bib",ask:"Forty. My sister's spare number. She folded it to fit that pocket.",thanks:"She'll tell me to get a new wallet. She says that every year.",short:"I'll keep the number. I still need the cash for Saturday's entry."},
    eli:{title:"Last ride at the wheel",mark:"072",ink:"#52657d",leather:"#576c65",amount:12,kind:"ticket",ask:"See the holes down one edge? Dad punched one for every turn.",thanks:"A whole summer on one ticket. Dad got away with murder at that window.",short:"The ticket's the part I can't buy back. The twelve was for my ride home."},
    nell:{title:"Ice-house locker key",mark:"9",ink:"#3f686f",leather:"#91653f",amount:30,kind:"key",ask:"Does that brass key still have the nine on it? My locker sticks otherwise.",thanks:"Look at the teeth on that thing. Granddad filed those himself.",short:"Good, I've got my locker back. The thirty was for tomorrow's ice."},
    ren:{title:"Mercado lunch card",mark:"6",ink:"#99563c",leather:"#655878",amount:16,kind:"card",ask:"Six stamps, all soup. Can you believe I've been eating there that long?",thanks:"Tomorrow's on the house. Rosario's going to count those stamps twice.",short:"You've kept my lunch money. I can still use the stamps."},
    ada:{title:"Bird count at Salt Creek",mark:"VII",ink:"#59714f",leather:"#6a5546",amount:21,kind:"birds",ask:"There's a little pencil drawing in there. Seven came over the rail in a line.",thanks:"Look close at the last bird. It was flying sideways into the wind.",short:"The drawing's safe. The twenty-one dollars paid for a fresh pad."}
  };
  const phases=new Set(["ground","held","short","whole"]);
  const after={meli:"I put that finish photo between two pieces of glass. The corners were getting soft.",marisol:"I pinned forty inside my running jacket. It can lose a race with me this time.",eli:"Bought the last ride myself this time. I kept the stub with Dad’s.",nell:"The nine key’s on a string these days. No more borrowing Granddad’s file.",ren:"Rosario counted six stamps and handed me a bowl without a word.",ada:"The last bird came back. I’ve got a second page going."};
  const leadOK=v=>v==="guest"||v==="frankie";
  function read(raw){
    const book={rev:Number.isSafeInteger(raw?.rev)&&raw.rev>=0?raw.rev:0,entries:{},loose:[]};
    for(const id of Object.keys(items)){
      const e=raw?.entries?.[id];if(!e||!phases.has(e.phase))continue;
      if(e.phase==="ground"?(!Number.isFinite(e.x)||!Number.isFinite(e.z)||Math.abs(e.x)>500||Math.abs(e.z)>500):!leadOK(e.lead))continue;
      const copy={id,phase:e.phase,day:Number.isSafeInteger(e.day)&&e.day>=0?e.day:0};
      if(e.phase==="ground"){copy.x=e.x;copy.z=e.z;book.loose.push(copy);}
      else{copy.lead=e.lead;copy.taken=e.taken===true;copy.remembered=e.remembered===true;}
      book.entries[id]=copy;
    }
    // The loose list is a spatial lookup for the two renderers, rebuilt at load.
    Object.defineProperty(book,"loose",{value:book.loose,enumerable:false});return book;
  }
  function set(book,id,e){
    const previous=book.entries[id];
    if(previous?.phase==="ground"){const i=book.loose.indexOf(previous);if(i>=0)book.loose.splice(i,1);}
    book.entries[id]={id,...e};if(e.phase==="ground")book.loose.push(book.entries[id]);
    book.rev++;return book.entries[id];
  }
  function drop(book,id,p,day){
    if(!items[id]||book.entries[id])return false;
    return set(book,id,{phase:"ground",x:p.x,z:p.z,day});
  }
  function steal(save,id,lead,day){
    const old=save.pockets.entries[id];if(old&&(old.phase!=="whole"||old.day>=day))return false;
    save.wallet+=items[id].amount;return set(save.pockets,id,{phase:"held",day,lead,taken:true});
  }
  function pick(book,id,lead){
    const old=book.entries[id];if(old?.phase!=="ground")return false;
    return set(book,id,{phase:"held",day:old.day,lead,taken:false});
  }
  function settle(save,id,lead,whole,day){
    const b=save.pockets,e=b.entries[id];if(!e||e.lead!==lead||e.phase!=="held"&&e.phase!=="short")return false;
    const amount=items[id].amount,owed=e.taken||e.phase==="short";
    if(e.phase==="short"&&!whole||whole&&owed&&save.wallet<amount)return false;
    if(whole&&owed)save.wallet-=amount;
    if(!whole&&!owed)save.wallet+=amount;
    return set(b,id,{phase:whole?"whole":"short",day,lead,taken:e.taken,remembered:false});
  }
  function nearby(book,p){
    let nearest=null,best=1.65;
    for(const e of book.loose){const d=Math.hypot(p.x-e.x,p.z-e.z);if(d<best){nearest=e;best=d;}}
    return nearest;
  }
  function world(model,list,see,ground,book){
    for(const e of book.loose){
      if(!see(e,40))continue;
      const item=items[e.id],key="lost-wallet/"+e.id;
      model(key,g=>{g.box(0,.036,0,.32,.062,.22,item.leather);g.box(.073,.052,-.094,.15,.02,.12,"#e3d5af");g.box(.046,.073,-.105,.06,.009,.06,item.ink);g.box(-.12,.074,0,.016,.012,.20,"#c9af85");});
      list.push([key,e.x,ground(e.x,e.z)+.013,e.z,.42]);
    }
  }
  function map(c,px,py,s,book,visible){
    for(const e of book.loose){
      const x=px(e.x),y=py(e.z);if(!visible(x,y,5))continue;
      const w=Math.max(2,s*.34),h=Math.max(1.5,s*.22);
      c.fillStyle=items[e.id].leather;c.fillRect(x-w/2,y-h/2,w,h);c.fillStyle="#eddfaf";c.fillRect(x,y-h/2-1,w*.46,h*.61);
    }
  }
  function picture(canvas,id,name,missing){
    const item=items[id],c=canvas.getContext?.("2d");canvas.width=480;canvas.height=214;
    if(!c)return;
    c.fillStyle="#dbd1b6";c.fillRect(0,0,480,214);c.save();c.translate(176,105);c.rotate(-.07);
    c.fillStyle="#594b40";c.fillRect(-116,-65,239,139);c.fillStyle=item.leather;c.fillRect(-119,-70,236,137);
    c.strokeStyle="#ccab80";c.lineWidth=1.3;c.setLineDash([4,4]);c.strokeRect(-113,-64,225,125);c.setLineDash([]);
    c.fillStyle="#dfcba5";c.fillRect(-3,-70,3,133);c.fillStyle="#e9dcbb";c.fillRect(7,-60,96,98);
    c.fillStyle=item.ink;c.fillRect(16,-49,77,65);
    if(item.kind==="photo"){
      c.fillStyle="#b8b89f";c.fillRect(18,-47,73,28);c.fillStyle="#4b5554";
      for(const [x,y] of [[39,-23],[65,-18]]){
        c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill();c.strokeStyle="#ece1bf";c.lineWidth=3;c.beginPath();
        c.moveTo(x,y+4);c.lineTo(x-4,y+15);c.lineTo(x-14,y+20);c.moveTo(x-4,y+15);c.lineTo(x+8,y+16);c.lineTo(x+12,y+9);c.stroke();
      }
    }else if(item.kind==="key"){
      c.strokeStyle="#e0b96b";c.lineWidth=5;c.beginPath();c.arc(43,-27,9,0,Math.PI*2);c.moveTo(49,-20);c.lineTo(76,4);c.lineTo(82,-2);c.stroke();
    }else if(item.kind==="birds"){
      c.strokeStyle="#dedbb6";c.lineWidth=2;for(let i=0;i<7;i++){const x=22+i*9,y=-22+Math.sin(i)*6;c.beginPath();c.moveTo(x-4,y-2);c.lineTo(x,y+1);c.lineTo(x+5,y-5);c.stroke();}
    }else if(item.kind==="card"){
      c.fillStyle="#dfbe77";for(let i=0;i<6;i++){c.beginPath();c.arc(30+i%3*23,-32+Math.floor(i/3)*23,6,0,Math.PI*2);c.fill();}
    }else{
      c.fillStyle="#f4dfac";c.font="bold 30px Georgia,serif";c.textAlign="center";c.fillText(item.mark,55,-5);c.textAlign="left";
      if(item.kind==="ticket")for(let i=0;i<5;i++){c.fillStyle="#e5d5af";c.beginPath();c.arc(18,-40+i*11,2.5,0,Math.PI*2);c.fill();}
    }
    c.fillStyle="#534d43";c.font="italic 12px Georgia,serif";c.fillText(name,15,32);c.restore();
    c.fillStyle=item.ink;c.fillRect(333,61,105,2);c.font="bold 12px monospace";c.fillText(missing?"CASH MISSING":"CASH INSIDE",333,84);
    c.font="italic 36px Georgia,serif";c.fillText("$"+item.amount,332,127);
  }
  window.BayPocketFinds={items,after,read,drop,pick,steal,settle,nearby,world,map,picture};
})();
