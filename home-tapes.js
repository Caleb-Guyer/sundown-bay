/* A cassette and its handwritten sleeve stay at the house where the two leads exchange them. */
(() => {
  "use strict";
  const places=["flats","cottage"],stages=["left","pocket","heard","returned"];
  const tracks=[2,0,1],validTrack=i=>tracks.includes(i);
  function read(raw){
    const book={};
    for(const place of places){
      const item=raw?.[place],rev=item?.rev;
      const shelf=book[place]={rev:Number.isSafeInteger(rev)&&rev>0?rev:0,side:validTrack(item?.side)?item.side:2,letter:null};
      const l=item?.letter;
      if(l&&["guest","frankie"].includes(l.from)&&stages.includes(l.stage)&&validTrack(l.side))
        shelf.letter={from:l.from,stage:l.stage,side:l.side};
      if(shelf.letter?.stage==="pocket"&&typeof l.loaded?.key==="string"&&l.loaded.key.length<=100&&
        Number.isFinite(l.loaded.x)&&Number.isFinite(l.loaded.z))
        shelf.letter.loaded={key:l.loaded.key,x:l.loaded.x,z:l.loaded.z};
      const kept=item?.kept;
      if(kept&&["frankie","guest"].includes(kept.by)&&validTrack(kept.side))shelf.kept={by:kept.by,side:kept.side};
    }
    return book;
  }
  function merge(book,raw){
    if(!raw||!places.some(p=>raw[p]?.rev>book[p].rev))return;
    const other=read(raw);
    for(const p of places)if(other[p].rev>book[p].rev)book[p]=other[p];
  }
  function inPocket(book,lead){
    return places.find(p=>{const l=book[p].letter;return l?.from!==lead&&(l?.stage==="pocket"||l?.stage==="heard");});
  }
  function response(side,lead){
    if(lead==="frankie")return side===2?"Took the long way past the cinema. A whole piano and nobody in a hurry. I kept the window down.":
      side===1?"Caught the red at the pier. The DJ had the same cut on. For eight bars I had two speakers and the whole boardwalk.":"Got all the way to Port Sol before I realised I’d missed my turn. You owe me the gas.";
    return side===2?"That’s the tune the Marlin piano used to play. Didn’t think I remembered the second part. I did.":
      side===1?"Nia left the count-in on the label. I drummed it on the wheel all the way back.":"The bass made a dime jump out of the door pocket. Best-paid drive I’ve had all week.";
  }
  window.BayHomeTapes={read,merge,inPocket,response};
})();
