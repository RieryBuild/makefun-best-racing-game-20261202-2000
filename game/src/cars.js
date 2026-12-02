// FROZEN LIGHTHOUSE GP — cars.js
// The field: eight cars on the grid, each with its own livery, handling
// and a place on the start grid. Positions and lap progress rank the
// field; the timing tower reads from here.
import { FIELD_SIZE, LAPS_TO_WIN } from './config.js';
import { createCar } from './physics.js';

export function createField(track, liveries) {
  const start = track.startPoint;
  const cars = [];
  const rows = Math.ceil(FIELD_SIZE / 2);
  for (let i = 0; i < FIELD_SIZE; i += 1) {
    const livery = liveries[i % liveries.length];
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    // Grid slots trail back from the line, two abreast, staggered.
    const back = 70 + row * 62;
    const lateral = side * 42;
    const px = Math.cos(start.heading);
    const py = Math.sin(start.heading);
    const nx = -py;
    const ny = px;
    const x = start.x - px * back + nx * lateral;
    const y = start.y - py * back + ny * lateral;
    const car = createCar(livery, x, y, start.heading);
    car.gridSlot = i + 1;
    cars.push(car);
  }
  return cars;
}

// Race progress for ranking: laps completed, then distance along the lap.
export function raceProgress(car, track) {
  return (car.lap - 1) * track.length + car.progress * track.length;
}

export function rankField(cars, track) {
  const order = [...cars].sort((a, b) => raceProgress(b, track) - raceProgress(a, track));
  order.forEach((car, i) => { car.position = i + 1; });
  return order;
}

export function raceOver(cars) {
  return cars.some((c) => c.lap > LAPS_TO_WIN);
}
