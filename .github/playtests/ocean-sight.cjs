// The race begins below the game's bumper-test speed. Read pavement staff
// directly from their normal update while the driver is still at the light.
module.exports=function observeOceanStreet(){
  let props=[],street=[];
  const sight={safe:null,people(){
    const actors=new Set(street);
    for(const p of props)actors.add(p.worker);
    return [...actors].filter(p=>!p.onTour&&!p.palmManaged&&!p.palmPassenger&&!p.down);
  }};
  const attendants=BayPavement.Street.prototype.attendants;
  BayPavement.Street.prototype.attendants=function(dt,focus,env){
    props=this.props;sight.safe=env.safe;
    return attendants.apply(this,arguments);
  };
  const bumper=BayStreetAction.Action.prototype.bumper;
  BayStreetAction.Action.prototype.bumper=function(v,people){
    street=people;
    return bumper.apply(this,arguments);
  };
  return sight;
};
