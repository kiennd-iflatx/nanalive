// Nana always wins her seat: a visitor in the porch rocker gets up and moves off BEFORE she arrives; nobody takes it while she walks there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crowdWorld } from './crowd-sim.js';

test('the porch rocker: the visitor leaves before Nana arrives, the two bodies never meet', async () => {
  const sim = await crowdWorld({ n: 8, fps: 10, nana: [-3, 9] });
  const { vis, stage } = sim; const rock = vis.spots.all.get('porch_rocker');
  vis.fake(8, { roles: ['wander'] });
  await sim.run(100);
  const who = vis.list.find((v) => v.phase === 'stay' && !v.spot?.ref); assert.ok(who, 'a visitor');
  const r = await new Promise((res) => vis.run({ op: 'visitor', action: 'goto', vid: who.id, spot: 'porch_rocker' }, (ok, why) => res({ ok, why })));
  assert.equal(r.ok, true, r.why);
  await sim.run(60);
  assert.equal(rock.owner, who.id); assert.ok(Math.hypot(who.nana.position.x - rock.x, who.nana.position.z - rock.z) < 0.6, 'seated in the rocker');
  // she walks to the rocker and sits
  stage.nana.walkTo('porch_rocker').catch(() => {});
  const t0 = sim.clock.t; let minD = Infinity; let offAt = null; let nearAt = null; let takenBy = null;
  for (let f = 0; f < 600 && (nearAt == null || offAt == null); f += 1) {
    await sim.run(0.1);
    const t = (sim.clock.t - t0) / 1000;
    const nh = stage.nana.hipPoint(); const vh = who.nana.hipPoint();
    minD = Math.min(minD, Math.hypot(nh.x - vh.x, nh.z - vh.z));
    const dv = Math.hypot(who.nana.position.x - rock.x, who.nana.position.z - rock.z); const dn = Math.hypot(stage.nana.position.x - rock.x, stage.nana.position.z - rock.z);
    if (offAt == null && dv > 0.9) offAt = t; if (nearAt == null && dn < 1.5) nearAt = t;
    if (rock.owner && rock.owner !== who.id) takenBy = rock.owner;
  }
  assert.ok(offAt != null, 'the visitor got up and moved off the rocker');
  assert.ok(nearAt != null && offAt <= nearAt, `the visitor was off at ${offAt} s, she was by the rocker at ${nearAt} s`);
  assert.ok(minD >= 0.3, `bodies met: ${minD.toFixed(2)} m`);
  assert.equal(takenBy, null, 'nobody takes the rocker while she goes to it');
  assert.notEqual(rock.owner, who.id);
});
