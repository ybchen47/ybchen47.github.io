// Exercise the initial data alone: opening the route planner must not be
// necessary to select holiday schedules or live shuttle departures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHongKongOpenChecker } from '../js/openHours.js';
import { getHKTime, getNextArrivalAtStop, getNextRouteDeparture, parseHKDateTimeMs } from '../js/liveSchedule.js';

const load = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8'));
const features = load('features');
assert.deepEqual(features.holidays, load('academicCalendar').holidays, 'Run compress-features.py --sync-holidays');
const holidays = new Set(features.holidays);
assert.equal(holidays.size, features.holidays.length);
const check = createHongKongOpenChecker(features.holidays);
const restaurants = features.buildings.flatMap(b => b.restaurants || []);
const closed = restaurants.find(r => r.id === 'res_017');
const special = restaurants.find(r => r.id === 'res_030');
const gym = load('sports').facilities.find(f => f.id === 'ufr');
const routes = load('shuttle').shuttleRoutes;
const route = code => routes.find(r => r.code === code);
globalThis.window = {};
function at(date, time) {
  const ms = parseHKDateTimeMs(date + 'T' + time);
  window.__CUHK_DEBUG_NOW_MS = ms;
  return getHKTime(ms);
}

// Hong Kong Gazette, https://www.info.gov.hk/gia/general/202605/15/P2026051400300p.htm
const dates = '01-01 02-06 02-08 02-09 03-26 03-27 03-29 04-05 05-01 05-13 06-09 07-01 09-16 10-01 10-08 12-25 12-27'
  .split(' ').map(d => '2027-' + d);
assert.deepEqual([...holidays].filter(d => d.startsWith('2027-')), dates);
for (const date of [...dates, '2026-12-25']) {
  const hk = at(date, '13:00');
  assert.equal(check(closed), false, date);
  assert.equal(check(special), true, date);
  assert.equal(check.getRouteStatus(route('H')).open, true, date);
  assert.equal(check.getRouteStatus(route('1')).open, false, date);
  assert.ok(getNextRouteDeparture('H', hk, holidays), date);
  assert.equal(getNextRouteDeparture('1', hk, holidays), null, date);
  assert.ok(getNextArrivalAtStop(route('H'), route('H').lengthM, 'pgh1', hk, holidays), date);
  assert.equal(getNextArrivalAtStop(route('1'), route('1').lengthM, 'sports', hk, holidays), null, date);
  assert.equal(check.getSportStatus(gym).open, true, date);
  at(date, '18:30');
  assert.equal(check(special), false, date);
  assert.equal(check.getSportStatus(gym).open, false, date);
}

// A normal Friday and Sunday retain their respective schedules.
at('2027-01-08', '13:00');
assert.ok(check(closed));
assert.ok(check.getRouteStatus(route('1')).open);
assert.ok(!check.getRouteStatus(route('H')).open);
at('2027-01-08', '18:30');
assert.ok(check(special));
assert.ok(check.getSportStatus(gym).open);
at('2027-01-10', '13:00');
assert.ok(check.getRouteStatus(route('H')).open);
console.log('Hong Kong holidays passed: 17 dates in 2027, prior year, weekday and Sunday controls.');
