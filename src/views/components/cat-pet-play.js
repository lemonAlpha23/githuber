import { flockPaths } from './cat-pet-flock.js';

const playDuration = 5800;
const chaseReach = 86;
const returnReach = 57;
const flyLead = 26;
const chaseGap = 16;
const pace = 'cubic-bezier(.23, 0, .77, 1)';
const chaseStart = 0.075;
const firstTurn = 0.34;
const secondTurn = 0.66;
const backAtStart = 0.92;
const turnSpan = 0.016;

function clamp(value, min, max) {
    return Math.max(min, Math.min(value, max));
}

function facingAt(cat, home, first, second) {
    const initial = cat.direction;
    const out = Math.sign(first - home) || initial;
    const back = Math.sign(second - first) || out;
    const returning = Math.sign(home - second) || back;
    return [
        { offset: 0, direction: initial },
        { offset: chaseStart, direction: out },
        { offset: firstTurn - turnSpan, direction: out },
        { offset: firstTurn + turnSpan, direction: back },
        { offset: secondTurn - turnSpan, direction: back },
        { offset: secondTurn + turnSpan, direction: returning },
        { offset: backAtStart, direction: returning },
        { offset: 1, direction: initial },
    ];
}

function guideFor(click, pose) {
    const { center, near, far, direction } = pose;
    const lead = direction * flyLead;
    return [
        { offset: 0, x: click.x, y: click.y },
        { offset: 0.11, x: (center + near) / 2, y: -45 },
        { offset: 0.3, x: near + lead, y: -59 },
        { offset: 0.49, x: (near + far) / 2, y: -74 },
        { offset: 0.62, x: far - lead, y: -44 },
        { offset: 0.8, x: center, y: -65 },
        { offset: 1, x: near + lead, y: -109 },
    ];
}

function flockCenterAt(flies, offset) {
    const frame = Math.round(offset * (flies[0].length - 1));
    const total = flies.reduce((sum, path) => sum + path[frame].x, 0);
    return total / flies.length;
}

/**
 * 根据小猫、点击点及场景尺寸生成一次追逐动画，坐标单位为像素，原点位于场景左下方。
 * 小猫坐标为脚下矩形的左下角，方向为 1 或 -1，场景必须比小猫宽。
 * 返回场景尺寸、时长、猫的路线、转身和蜻蜓的路线。路线点均限制在可见区域内。
 */
export function planChase(cat, click, bounds) {
    const maxX = bounds.width - cat.width;
    const home = clamp(cat.x, 0, maxX);
    const halfWidth = cat.width / 2;
    const center = home + halfWidth;
    const prefer = click.x >= center ? 1 : -1;
    const room = prefer > 0 ? maxX - home : home;
    const otherRoom = maxX - room;
    const direction =
        room < chaseReach / 2 && otherRoom > room ? -prefer : prefer;
    const outward = direction * chaseReach;
    const backward = direction * returnReach;
    const outwardLimit = clamp(home + outward, 0, maxX);
    const backwardLimit = clamp(home - backward, 0, maxX);
    const height = clamp(cat.y, -bounds.height, 0);
    const guide = guideFor(click, {
        center,
        near: outwardLimit + halfWidth,
        far: backwardLimit + halfWidth,
        direction,
    });
    const flies = flockPaths(guide, bounds, playDuration, direction);
    const gap = direction * chaseGap;
    const outwardX = flockCenterAt(flies, firstTurn) - halfWidth - gap;
    const backwardCenter = flockCenterAt(flies, secondTurn) - halfWidth;
    const backwardX = backwardCenter + gap;
    const first = clamp(
        outwardX,
        Math.min(home, outwardLimit),
        Math.max(home, outwardLimit)
    );
    const second = clamp(
        backwardX,
        Math.min(home, backwardLimit),
        Math.max(home, backwardLimit)
    );
    const route = [
        { offset: 0, x: home, y: height },
        { offset: chaseStart, x: home, y: 0 },
        { offset: firstTurn, x: first, y: 0 },
        { offset: secondTurn, x: second, y: 0 },
        { offset: backAtStart, x: home, y: 0 },
        { offset: 1, x: home, y: height },
    ];

    return {
        bounds,
        duration: playDuration,
        route: route.map((point) => ({ ...point, easing: pace })),
        facing: facingAt(cat, home, first, second),
        flies,
    };
}
