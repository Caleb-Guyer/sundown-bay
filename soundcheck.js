(() => {
  // Paz plays each four-lamp phrase first. The driver's reply uses the same spacing.
  const sides=[
    {beat:.594,first:.035,phrases:[[0,1,2,3],[0,1.5,2.5,3.5]]},
    {beat:.522,first:.025,phrases:[[0,1.5,2.5,3.5],[0,1,2.5,3.5]]},
    {beat:.527,first:.075,phrases:[[0,1.5,2.5,4],[0,1,2.5,4]]}
  ];
  const windowTime=.22;
  const read=value=>({met:value?.met===true,best:[0,1,2].map(i=>{
    const n=value?.best?.[i];return Number.isInteger(n)&&n>=0&&n<=100?n:0;
  })});
  const prize=n=>n>=90?85:n>=70?55:n>=45?25:0;
  function file(book,index,score){
    const before=book.best[index];book.best[index]=Math.max(score,before);
    return prize(book.best[index])-prize(before);
  }
  class Set {
    constructor(vehicle,index){
      this.vehicle=vehicle;this.index=index;this.phase="choose";
      this.age=0;this.hits=0;this.points=0;this.strays=0;this.next=0;this.feedback="";
    }
    start(){
      const side=sides[this.index];
      this.demo=[];this.reply=[];
      for(let i=0;i<2;i++)for(const beat of side.phrases[i]){
        this.demo.push(side.first+(2+12*i+beat)*side.beat);
        this.reply.push(side.first+(8+12*i+beat)*side.beat);
      }
      this.phase="play";
    }
    advanceTo(offset){
      if(this.phase!=="play")return;
      this.age=Math.max(this.age,offset);
      while(this.next<8&&this.age>this.reply[this.next]+windowTime){
        this.feedback="Missed";this.next++;
      }
      if(this.age>this.reply[7]+.55)this.phase="done";
    }
    tap(){
      if(this.phase!=="play"||this.next>=8)return;
      const delta=Math.abs(this.age-this.reply[this.next]);
      if(delta>windowTime){
        if(this.age>=this.reply[this.next]-.7&&this.age-(this.lastTap??-1)>.12){this.strays++;this.feedback="Early";}
      }else{
        this.hits++;this.next++;this.points+=delta<=.115?1:.75;
        this.feedback=delta<=.115?"Clean":"Caught it";
      }
      this.lastTap=this.age;
    }
    score(){return Math.max(0,Math.round(100*(this.points-.25*this.strays)/8));}
    light(){
      if(this.phase!=="play")return 0;
      let nearest=1;for(const cues of [this.demo,this.reply])for(const t of cues)nearest=Math.min(nearest,Math.abs(this.age-t));
      return Math.max(0,1-nearest/.26);
    }
    cue(){
      const i=this.next;
      if(i>=8)return this.feedback+" · "+this.hits+"/8";
      const reply=this.reply[i],demo=this.demo.slice(i<4?0:4,i<4?4:8);
      if(this.age<demo[3]+.36&&this.age<reply-.75){
        const lit=demo.findIndex(t=>Math.abs(this.age-t)<.22);
        return "Watch Paz   "+demo.map((_,j)=>j===lit?"●":"○").join("  ");
      }
      const lead=reply-this.age;
      return (lead<=windowTime?"TAP":lead<.55?"Ready":"Your turn")+"   "+(i+1)+"/8";
    }
  }
  window.BaySoundcheck={read,prize,file,Set};
})();
