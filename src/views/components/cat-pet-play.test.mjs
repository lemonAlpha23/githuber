import assert from 'node:assert/strict';
import test from 'node:test';
import { neighborSteering } from './cat-pet-flock.js';
import { planChase } from './cat-pet-play.js';

const bounds = { width: 370, height: 720 };
const cat = { x: 90, y: 0, width: 56, direction: 1 };

test('the cat follows the flock out and returns to its idle spot', () => {
    const click = { x: 144, y: -32 };
    const play = planChase(cat, click, bounds);
    const [start, , outward, inward, , end] = play.route;
    const [lead, neighbor] = play.flies;
    const halfWidth = cat.width / 2;
    const last = lead.length - 1;
    const at = (offset) => lead[Math.round(offset * last)];

    assert.equal(play.flies.length, 3);
    assert.equal(lead[0].x, click.x);
    assert.equal(lead[0].opacity, 0);
    assert.equal(at(0.15).opacity, 1);
    assert.equal(at(1).opacity, 0);
    assert.ok(at(outward.offset).x > outward.x + halfWidth);
    assert.ok(at(inward.offset).x < inward.x + halfWidth);
    assert.equal(start.x, cat.x);
    assert.ok(outward.x > start.x && inward.x < start.x);
    assert.equal(end.x, start.x);
    assert.equal(end.offset, 1);
    assert.ok(play.facing.some((part) => part.direction === -1));
    const gaps = lead.map((point, index) => point.x - neighbor[index].x);
    assert.ok(Math.max(...gaps) - Math.min(...gaps) > 3);
});

test('flock neighbors repel at close range and attract at a larger distance', () => {
    const fly = { x: 0, y: 0, vx: 0, vy: 0 };
    const close = neighborSteering(fly, [fly, { ...fly, x: 6 }]);
    const farther = neighborSteering(fly, [fly, { ...fly, x: 20 }]);
    assert.ok(close.x < 0);
    assert.ok(farther.x > 0);
    assert.deepEqual(neighborSteering(fly, [fly, { ...fly, x: 50 }]), {
        x: 0,
        y: 0,
    });
});

test('a fly aligns with neighboring velocities when their positions balance', () => {
    const fly = { x: 0, y: 0, vx: 0, vy: 0 };
    const left = { ...fly, x: -20, vy: -35 };
    const right = { ...fly, x: 20, vy: -35 };
    const steer = neighborSteering(fly, [left, fly, right]);
    assert.equal(steer.x, 0);
    assert.ok(steer.y < 0);
});

test('near an edge the cat turns toward available space and the insects stay visible', () => {
    const perch = { ...cat, x: 314, y: -74, direction: -1 };
    const click = { x: 368, y: -92 };
    const play = planChase(perch, click, bounds);
    const [start, ground, outward, , , end] = play.route;

    assert.equal(start.y, perch.y);
    assert.equal(ground.y, 0);
    assert.ok(outward.x < start.x);
    assert.equal(end.x, start.x);
    assert.equal(end.y, start.y);
    play.route.forEach(({ x }) => {
        assert.ok(x >= 0 && x + cat.width <= bounds.width);
    });
    play.flies.flat().forEach(({ x, y }) => {
        assert.ok(x > 0 && x < bounds.width);
        assert.ok(y < 0 && y > -bounds.height);
    });
});
