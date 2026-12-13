import assert from 'node:assert/strict';
import test from 'node:test';
import { gaitFrames } from './cat-gait.js';

const route = [
    { offset: 0, x: 0, easing: 'linear' },
    { offset: 1, x: 100, easing: 'linear' },
];
const translatePattern = /^translate\(([-.\d]+)px, ([-.\d]+)px\)/;
const scalePattern = /scaleY\(([-.\d]+)\)$/;
const rotationPattern = /rotate\(([-.\d]+)deg\)$/;
const capPattern = / Q([-.\d]+) ([-.\d]+)/;
const upperParts = [3, 7, 13];

function position(frame) {
    const match = frame.transform.match(translatePattern);
    assert.ok(match);
    return { x: Number(match[1]), y: Number(match[2]) };
}

function transformPoint(frame, local) {
    const origin = position(frame);
    const rotation = frame.transform.match(rotationPattern);
    assert.ok(rotation);
    const angle = Number(rotation[1]) * (Math.PI / 180);
    const offsetX = local.x * Math.cos(angle);
    const leanX = local.y * Math.sin(angle);
    const offsetY = local.x * Math.sin(angle);
    const leanY = local.y * Math.cos(angle);
    const rotatedX = offsetX - leanX;
    return { x: origin.x + rotatedX, y: origin.y + offsetY + leanY };
}

test('the rear hock stays raised and behind the paw through stance and swing', () => {
    const frames = gaitFrames(route, []);
    assert.equal(frames.length, 16, 'each rear leg needs its own hock track');

    [5, 11].forEach((part) => {
        const knees = frames[part - 1];
        const hocks = frames[part];
        const paws = frames[part + 1];
        let planted = 0;
        let lifted = 0;
        hocks.forEach((frame, index) => {
            const knee = position(knees[index]);
            const hock = position(frame);
            const paw = position(paws[index]);
            assert.ok(knee.y < hock.y && hock.y <= paw.y - 3);
            assert.ok(hock.x < paw.x - 1);
            if (paw.y === 40.5) planted += 1;
            if (paw.y < 38) lifted += 1;
        });
        assert.ok(planted > 0 && lifted > 0);
    });
});

test('a short chase segment keeps the rear hock inside the sprite', () => {
    const shortRoute = [route[0], { ...route[1], x: 36 }];
    const frames = gaitFrames(shortRoute, []);
    [5, 11].forEach((part) => {
        frames[part].forEach((frame) => {
            assert.ok(position(frame).x >= 1.75);
        });
    });
});

test('front elbows fold back and hind knees fold forward through the stride', () => {
    const frames = gaitFrames(route, []);
    const legDirections = [1, -1, -1];

    legDirections.forEach((direction, leg) => {
        const start = upperParts[leg];
        const upper = frames[start];
        const lower = frames[start + 1];
        const ankle = frames[start + 2];
        let folds = 0;

        upper.forEach((frame, index) => {
            const hip = position(frame);
            const knee = position(lower[index]);
            const foot = position(ankle[index]);
            const across = (knee.x - hip.x) * (foot.y - hip.y);
            const along = (knee.y - hip.y) * (foot.x - hip.x);
            const fold = (across - along) * direction;
            assert.ok(
                fold >= -0.04,
                `limb ${leg} bends the wrong way at frame ${index}`
            );
            assert.ok(
                knee.y > hip.y && knee.y < foot.y,
                `limb ${leg} folds past its joint`
            );
            if (fold > 1) folds += 1;
        });

        assert.ok(folds > 0, `limb ${leg} never bends`);
    });
});

test('each painted segment overlaps its next joint during the stride', () => {
    const frames = gaitFrames(route, []);
    const boneParts = [3, 4, 5, 7, 8, 10, 11, 13, 14];
    boneParts.forEach((part) => {
        frames[part].forEach((frame, index) => {
            const start = position(frame);
            const joint = position(frames[part + 1][index]);
            const scale = frame.transform.match(scalePattern);
            assert.ok(scale);
            const length = 10 * Number(scale[1]);
            const distance = Math.hypot(joint.x - start.x, joint.y - start.y);
            assert.ok(length - distance > 0.75);
        });
    });
});

test('each leg root stays inside the torso as the torso rises and tilts', () => {
    const frames = gaitFrames(route, []);
    upperParts.forEach((part) => {
        const root = position(frames[part][0]);
        assert.ok(
            root.y <= 27,
            'the root must reach past the visible belly edge'
        );

        frames[0].forEach((frame, index) => {
            const actual = position(frames[part][index]);
            const expected = transformPoint(frame, root);
            const drift = Math.hypot(
                actual.x - expected.x,
                actual.y - expected.y
            );
            assert.ok(drift < 0.003, `leg root drifted at frame ${index}`);
        });
    });
});

test('the visible rear thigh shares a continuous outline with the rump and overlaps the moving knee', () => {
    const frames = gaitFrames(route, []);
    const [body, haunch] = frames;
    const knee = frames[10];
    const caps = new Set();
    haunch.forEach((frame, index) => {
        assert.match(frame.clipPath, /^path\('M12\.4 22\.8 /);
        const match = frame.clipPath.match(capPattern);
        assert.ok(match);
        caps.add(match[0]);
        const local = { x: Number(match[1]), y: Number(match[2]) };
        const edge = transformPoint(body[index], local);
        const joint = position(knee[index]);
        const overlap = Math.hypot(edge.x - joint.x, edge.y - joint.y);
        assert.ok(overlap >= 2.18 && overlap <= 2.22);
    });
    assert.ok(caps.size > 10, 'the outline should deform as the thigh moves');
});
