/* A piece taken off the rail belongs to the fitting visit until the till rings it up. */
(() => {
  "use strict";
  class Session{
    constructor(lead,wornId){
      this.lead=lead;
      this.item=BayLowTide.turnstile.find(item=>item.id===wornId)||BayLowTide.turnstile[0];
    }
    select(id){
      const item=BayLowTide.turnstile.find(piece=>piece.id===id);
      if(!item)return false;
      this.item=item;return true;
    }
    cycle(direction){
      const rail=BayLowTide.turnstile;
      const index=rail.indexOf(this.item);
      this.item=rail[(index+Math.sign(direction)+rail.length)%rail.length]||this.item;
      return this.item;
    }
    quote(save){
      const {id,price}=this.item;
      const owned=save.threads.owned.includes(id),wearing=owned&&save.threads.wear[this.lead]===id;
      const cost=owned?0:price,canAfford=save.wallet>=cost;
      const label=wearing?"Wearing":owned?"Wear it":canAfford?"Buy · $"+price:"Need $"+(price-save.wallet)+" more";
      return {label,enabled:!wearing&&canAfford,price:cost,owned,wearing};
    }
    take(save,lead){
      if(lead!==this.lead||!this.quote(save).enabled)return false;
      return BayLowTide.outfit(save,lead,this.item.id,true);
    }
  }
  window.BayTurnstileFitting={Session};
})();
