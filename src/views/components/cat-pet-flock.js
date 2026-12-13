const sampleInterval = 40;
const screenInset = 9;
const spawnSpread = 8;
const neighborRadius = 38;
const separationRadius = 14;
const separationForce = 330;
const alignmentWeight = 1.35;
const cohesionWeight = 2.4;
const guideWeight = 10;
const drag = 4.4;
const wanderForce = 26;
const speedLimit = 162;
const wallBounce = -0.45;
const fadeInUntil = 0.08;
const fadeOutFrom = 0.77;
const initialOffsets = [
    { x: 0, y: 0, vx: 28, vy: -9 },
    { x: -8, y: -5, vx: 16, vy: -26 },
    { x: 8, y: 6, vx: 39, vy: 3 },
];

function clamp(value, min, max) {
    return Math.max(min, Math.min(value, max));
}

/** 按 Boids 规则计算邻居产生的加速度。位置和速度均以像素为单位，无邻居时返回零向量。 */
export function neighborSteering(fly, flock) {
    const center = { x: 0, y: 0 };
    const velocity = { x: 0, y: 0 };
    const separation = { x: 0, y: 0 };
    let count = 0;

    flock.forEach((neighbor) => {
        if (fly === neighbor) return;
        const dx = neighbor.x - fly.x;
        const dy = neighbor.y - fly.y;
        const distance = Math.hypot(dx, dy);
        if (distance === 0 || distance > neighborRadius) return;

        count += 1;
        center.x += dx;
        center.y += dy;
        velocity.x += neighbor.vx - fly.vx;
        velocity.y += neighbor.vy - fly.vy;
        if (distance < separationRadius) {
            const distanceRatio = distance / separationRadius;
            const proximity = 1 - distanceRatio;
            const force = proximity * proximity * separationForce;
            separation.x -= (dx / distance) * force;
            separation.y -= (dy / distance) * force;
        }
    });

    if (count === 0) return separation;
    const cohesionX = (center.x / count) * cohesionWeight;
    const cohesionY = (center.y / count) * cohesionWeight;
    const alignmentX = (velocity.x / count) * alignmentWeight;
    const alignmentY = (velocity.y / count) * alignmentWeight;
    return {
        x: separation.x + alignmentX + cohesionX,
        y: separation.y + alignmentY + cohesionY,
    };
}

function flyingArea(bounds) {
    return {
        minX: screenInset,
        maxX: Math.max(screenInset, bounds.width - screenInset),
        minY: Math.min(-screenInset, screenInset - bounds.height),
        maxY: -screenInset,
    };
}

function initialFlock(point, area, direction) {
    const roomX = (area.maxX - area.minX) / 2;
    const roomY = (area.maxY - area.minY) / 2;
    const spreadX = Math.min(spawnSpread, roomX);
    const spreadY = Math.min(spawnSpread, roomY);
    const x = clamp(point.x, area.minX + spreadX, area.maxX - spreadX);
    const y = clamp(point.y, area.minY + spreadY, area.maxY - spreadY);

    return initialOffsets.map((seed, index) => {
        const offsetX = seed.x * direction;
        return {
            x: clamp(x + offsetX, area.minX, area.maxX),
            y: clamp(y + seed.y, area.minY, area.maxY),
            vx: seed.vx * direction,
            vy: seed.vy,
            phase: index * 2.37,
        };
    });
}

function goalAt(guide, offset, area) {
    const index = guide.findIndex((point) => point.offset >= offset);
    const end = guide[index];
    const start = guide[index - 1];
    const ratio = (offset - start.offset) / (end.offset - start.offset);
    const dx = (end.x - start.x) * ratio;
    const dy = (end.y - start.y) * ratio;
    return {
        x: clamp(start.x + dx, area.minX, area.maxX),
        y: clamp(start.y + dy, area.minY, area.maxY),
    };
}

function acceleration(fly, flock, goal, elapsed) {
    const local = neighborSteering(fly, flock);
    const pullX = (goal.x - fly.x) * guideWeight;
    const pullY = (goal.y - fly.y) * guideWeight;
    const dampingX = fly.vx * drag;
    const dampingY = fly.vy * drag;
    const phase = fly.phase;
    const oscillationX = elapsed * 5.2;
    const oscillationY = elapsed * 6.6;
    const wanderX = Math.cos(oscillationX + phase) * wanderForce;
    const wanderY = Math.sin(oscillationY + phase) * wanderForce;

    return {
        x: local.x + (pullX - dampingX) + wanderX,
        y: local.y + (pullY - dampingY) + wanderY,
    };
}

function advanceFly(fly, force, area, dt) {
    const changeX = force.x * dt;
    const changeY = force.y * dt;
    const vx = fly.vx + changeX;
    const vy = fly.vy + changeY;
    const speed = Math.hypot(vx, vy);
    const scale = speed > speedLimit ? speedLimit / speed : 1;
    const nextVx = vx * scale;
    const nextVy = vy * scale;
    const dx = nextVx * dt;
    const dy = nextVy * dt;
    const targetX = fly.x + dx;
    const targetY = fly.y + dy;
    const x = clamp(targetX, area.minX, area.maxX);
    const y = clamp(targetY, area.minY, area.maxY);

    return {
        x,
        y,
        vx: x === targetX ? nextVx : nextVx * wallBounce,
        vy: y === targetY ? nextVy : nextVy * wallBounce,
        phase: fly.phase,
    };
}

function flightFrame(fly, offset, previous) {
    const heading = Math.atan2(fly.vy, fly.vx) * (180 / Math.PI);
    const turn = previous ? (heading - previous.angle) % 360 : 0;
    const shortestTurn = ((turn + 540) % 360) - 180;
    const opacity = Math.min(
        1,
        offset / fadeInUntil,
        (1 - offset) / (1 - fadeOutFrom)
    );

    return {
        offset,
        x: fly.x,
        y: fly.y,
        opacity,
        angle: previous ? previous.angle + shortestTurn : heading,
    };
}

/**
 * 将一次有界的蜻蜓群飞行预计算为变换关键帧。引导点的偏移从 0 严格递增到 1，时长为正数毫秒。
 * 场景使用左下角为原点的像素坐标，初始方向为 1 或 -1。返回每只蜻蜓独立的轨迹与透明度。
 */
export function flockPaths(guide, bounds, duration, direction) {
    const area = flyingArea(bounds);
    const steps = Math.ceil(duration / sampleInterval);
    const seconds = duration / 1000;
    const dt = seconds / steps;
    let flock = initialFlock(guide[0], area, direction);
    const paths = flock.map((fly) => [flightFrame(fly, 0)]);

    for (let step = 1; step <= steps; step += 1) {
        const offset = step / steps;
        const elapsed = dt * step;
        const goal = goalAt(guide, offset, area);
        const previous = flock;
        flock = previous.map((fly) => {
            const force = acceleration(fly, previous, goal, elapsed);
            return advanceFly(fly, force, area, dt);
        });
        flock.forEach((fly, index) => {
            const path = paths[index];
            path.push(flightFrame(fly, offset, path[path.length - 1]));
        });
    }

    return paths;
}
