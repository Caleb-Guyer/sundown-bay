function observe() {
  const times = window.driveCosts = {world: [], game: [], first: null}, frame = BayFrameCheck.prototype.frame;
  const begin = BayView.prototype.begin, present = BayStreetRaster.prototype.present;
  let driving = false, tickStart, worldStart, raster;
  BayFrameCheck.prototype.frame = function(...args) {
    driving = this.run?.id === "Street drive";
    if (driving) {tickStart = performance.now(); worldStart = null;}
    return frame.apply(this, args);
  };
  BayView.prototype.begin = function(...args) {
    const start = driving && performance.now(), result = begin.apply(this, args);
    if (driving && this.rasterActive && this.rasterDisplayed) {worldStart = start; raster = this.streetRaster;}
    return result;
  };
  BayStreetRaster.prototype.present = function() {
    const result = present.apply(this, arguments);
    if (driving && raster === this && worldStart != null) {
      const end = performance.now(), world = end - worldStart, game = end - tickStart;
      times.world.push(world); times.game.push(game); times.first ??= {world,game}; driving = false;
    }
    return result;
  };
}
async function install(js) {await js("(" + observe.toString() + ")();true");}
async function measure(js) {
  const times = await js("driveCosts");
  const stats = a => {
    a.sort((x,y)=>x-y);return {frames:a.length, mean:a.reduce((n,v)=>n+v,0)/a.length,
      median:a[Math.ceil(.5*a.length)-1], p95:a[Math.ceil(.95*a.length)-1]};
  };
  if (times.world.length < 1200 || times.world.length !== times.game.length) throw Error("Missing real Street rendering samples");
  return {world:stats(times.world),game:stats(times.game),first:times.first};
}
module.exports = {install,measure};
