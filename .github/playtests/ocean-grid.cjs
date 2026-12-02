// Place spectators on an open sidewalk at the green. Attendants following a
// displaced newsstand can otherwise spend the whole race in the starting lane.
module.exports = function stageOceanGrid(car, route, people, safe) {
  for (const person of people) {
    const ahead = person.z - car.z;
    if (ahead < 0 || ahead > 12 || person.x < route.x - 1.6 || person.x > car.x + 2.6) continue;
    const clear = (x, z) => safe(x, z) && !people.some(other =>
      other !== person && Math.hypot(x - other.x, z - other.z) < .9);
    let place = person.home;
    if (!Number.isFinite(place?.x) || !Number.isFinite(place.z) || Math.abs(place.x - route.x) < 8.4 || Math.hypot(place.x - person.x, place.z - person.z) > 9 ||
        Math.abs(place.z - route.z) < 8 || !clear(place.x, place.z)) {
      place = null;
      const near = person.x >= route.x ? 1 : -1;
      for (const side of [near, -near]) {
        for (const offset of [0, -1.4, 1.4, -2.8, 2.8, -4.2, 4.2, -5.6]) {
          const z = Math.min(route.z - 8.5, person.z) + offset;
          if (z > route.z - 8) continue;
          for (const edge of [8.8, 10.3, 11.8]) {
            const x = route.x + side * edge;
            if (clear(x, z)) { place = {x, z}; break; }
          }
          if (place) break;
        }
        if (place) break;
      }
    }
    if (!place) throw Error("No open Ocean Drive spectator space for " + (person.name || person.role));
    person.x = place.x;
    person.z = place.z;
  }
};
