const strideLength = 25;
const maxStrideLength = 29;
const stancePortion = 5 / 8;
const samplesPerStride = 16;
const settlingDistance = 11;
const pawGround = 40.5;
const boneHeight = 10;
const jointLength = 8.6;
const jointOverlap = 1.1;
const foreElbowBend = -2.6;
const hindKneeBend = 3.7;
const hockInset = 2.55;
const hockReachInfluence = 0.085;
const hockHeightRatio = 0.32;
const haunchKneeWidth = 2.55;
const jointHeightRange = 0.4;
const curveIterations = 18;
const easeInOut = [0.42, 0, 0.58, 1];
const torsoPivot = { x: 25, y: 29 };

/** 按绘制顺序定义四条腿的根点、步态和远近侧。近侧后腿的大腿并入躯干轮廓。 */
export const gaitLegs = [
    {
        id: 'far-hind',
        far: true,
        hind: true,
        hipX: 16.5,
        hipY: 24.7,
        phase: 0.5,
        bend: hindKneeBend,
        lift: 3.9,
    },
    {
        id: 'far-front',
        far: true,
        hind: false,
        hipX: 32,
        hipY: 26,
        phase: 0.75,
        bend: foreElbowBend,
        lift: 4.8,
    },
    {
        id: 'near-hind',
        far: false,
        hind: true,
        haunch: true,
        hipX: 14,
        hipY: 24.7,
        phase: 0,
        bend: hindKneeBend,
        lift: 4.4,
    },
    {
        id: 'near-front',
        far: false,
        hind: false,
        hipX: 35,
        hipY: 26.3,
        phase: 0.25,
        bend: foreElbowBend,
        lift: 5.3,
    },
];
const trackCount = gaitLegs.reduce((count, leg) => {
    const parts = leg.hind && !leg.haunch ? 4 : 3;
    return count + parts;
}, 3);

function mix(start, end, progress) {
    const displacement = (end - start) * progress;
    return start + displacement;
}

function smoothStep(progress) {
    const twice = 2 * progress;
    return progress * progress * (3 - twice);
}

function cubic(startControl, endControl, progress) {
    const start = progress * startControl;
    const middle = mix(startControl, endControl, progress);
    const end = mix(endControl, 1, progress);
    return mix(
        mix(start, middle, progress),
        mix(middle, end, progress),
        progress
    );
}

function easeAt(progress, curve) {
    if (!curve || progress === 0 || progress === 1) return progress;

    const [x1, y1, x2, y2] = curve;
    let lower = 0;
    let upper = 1;
    for (let iteration = 0; iteration < curveIterations; iteration += 1) {
        const middle = (lower + upper) / 2;
        if (cubic(x1, x2, middle) < progress) lower = middle;
        else upper = middle;
    }
    return cubic(y1, y2, (lower + upper) / 2);
}

function curveFor(easing) {
    if (easing === 'ease-in-out') return easeInOut;
    if (!easing.startsWith('cubic-bezier(')) return null;
    return easing.slice(13, -1).split(',').map(Number);
}

function inverseCurve(curve) {
    if (!curve) return null;
    const [x1, y1, x2, y2] = curve;
    return [y1, x1, y2, x2];
}

function advanceAt(advance, offset) {
    const index = advance.findIndex((point) => point.offset > offset);
    if (index < 1) return 0;
    const end = advance[index];
    const start = advance[index - 1];
    if (start.x === end.x) return start.x;
    const progress = (offset - start.offset) / (end.offset - start.offset);
    return mix(start.x, end.x, easeAt(progress, start.curve));
}

function pawAt(limb, phase, stride, strength) {
    const step = (phase + limb.phase) % 1;
    const swing = Math.max(0, (step - stancePortion) / (1 - stancePortion));
    const front = stancePortion / 2;
    const shift = front - step;
    const offset = stride * (shift + smoothStep(swing)) * strength;
    const lift = Math.sin(Math.PI * swing) * limb.lift * strength;
    return {
        x: limb.hipX + offset,
        y: pawGround - lift,
    };
}

function hockAt(hip, paw) {
    const reach = paw.x - hip.x;
    const strideOffset = reach * hockReachInfluence;
    const back = hockInset + strideOffset;
    const height = (paw.y - hip.y) * hockHeightRatio;
    return {
        x: paw.x - Math.max(1.75, Math.min(3.3, back)),
        y: paw.y - Math.max(3.3, Math.min(5.1, height)),
    };
}

function kneeAt(hip, ankle, bend) {
    const dx = ankle.x - hip.x;
    const dy = ankle.y - hip.y;
    const reach = Math.hypot(dx, dy);
    const half = reach / 2;
    const halfSquared = half * half;
    const lengthSquared = jointLength * jointLength;
    const availableBend = Math.sqrt(Math.max(0, lengthSquared - halfSquared));
    const side = Math.min(Math.abs(bend), availableBend) * Math.sign(bend);
    const kneeX = (side * dy) / reach;
    const maxRise = dy * jointHeightRange;
    const kneeY = Math.max(-maxRise, Math.min(maxRise, (-side * dx) / reach));
    return {
        x: mix(hip.x, ankle.x, 0.5) + kneeX,
        y: mix(hip.y, ankle.y, 0.5) + kneeY,
    };
}

function translate(x, y) {
    return `translate(${x.toFixed(3)}px, ${y.toFixed(3)}px)`;
}

function bone(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const angle = Math.atan2(-dx, dy).toFixed(4);
    const paintedLength = Math.hypot(dx, dy) + jointOverlap;
    const length = (paintedLength / boneHeight).toFixed(4);
    return `${translate(from.x, from.y)} rotate(${angle}rad) scaleY(${length})`;
}

function rotatePoint(x, y, sin, cos) {
    const horizontal = x * cos;
    const horizontalLean = y * sin;
    const vertical = y * cos;
    const verticalLean = x * sin;
    return { x: horizontal - horizontalLean, y: vertical + verticalLean };
}

function pathPoint(x, y) {
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

function haunchPath(limb, knee) {
    const dx = knee.x - limb.hipX;
    const dy = knee.y - limb.hipY;
    const reach = Math.hypot(dx, dy);
    const flank = (dy / reach) * haunchKneeWidth;
    const incline = (dx / reach) * haunchKneeWidth;
    const cuffX = (dx / reach) * jointOverlap;
    const cuffY = (dy / reach) * jointOverlap;
    const endX = knee.x + cuffX;
    const endY = knee.y + cuffY;
    const frontX = endX + flank;
    const frontY = endY - incline;
    const rearX = endX - flank;
    const rearY = endY + incline;
    const front = pathPoint(frontX, frontY);
    const frontCurve = pathPoint(frontX + 1, frontY - 1.55);
    const rear = pathPoint(rearX, rearY);
    const rearCurve = pathPoint(rearX - 1.75, rearY - 0.8);
    const cap = pathPoint(endX + cuffX, endY + cuffY);

    // 背侧固定点和膝盖边缘一起组成连续的外轮廓，路径坐标以躯干为基准。
    const back =
        'M12.4 22.8 C15.8 20.6 20.7 20.1 24 22.2 C25 25.8 24.5 29.3 22 30.7';
    const leg = `C20.8 31.6 ${frontCurve} ${front} Q${cap} ${rear}`;
    const rump = `C${rearCurve} 8.8 31.4 9.2 27.8 C9.3 25.4 10.5 23.9 12.4 22.8 Z`;
    return `path('${back} ${leg} ${rump}')`;
}

function addPose(tracks, offset, phase, stride, strength) {
    const cycle = phase * 2 * Math.PI;
    const bob = -(1 - Math.cos(cycle * 2)) * 0.65 * strength;
    const tilt = (Math.sin(cycle * 2) * 1.25 * strength).toFixed(2);
    const sway = Math.sin(cycle - 0.7) * 6.5 * strength;
    const rotation = Number(tilt) * (Math.PI / 180);
    const sin = Math.sin(rotation);
    const cos = Math.cos(rotation);
    const pivot = rotatePoint(torsoPivot.x, torsoPivot.y, sin, cos);
    const bodyX = torsoPivot.x - pivot.x;
    const rise = torsoPivot.y - pivot.y;
    const bodyY = bob + rise;
    const tailDip = 13 * sin;
    const push = (index, transform) =>
        tracks[index].push({ offset, transform });

    push(0, `${translate(bodyX, bodyY)} rotate(${tilt}deg)`);
    push(2, `${translate(0, bob - tailDip)} rotate(${sway.toFixed(2)}deg)`);
    let part = 3;
    gaitLegs.forEach((limb) => {
        const root = rotatePoint(limb.hipX, limb.hipY, sin, cos);
        const hip = { x: root.x + bodyX, y: root.y + bodyY };
        const paw = pawAt(limb, phase, stride, strength);
        const ankle = limb.hind ? hockAt(hip, paw) : paw;
        const knee = kneeAt(hip, ankle, limb.bend);
        if (limb.haunch) {
            const localKnee = rotatePoint(
                knee.x - bodyX,
                knee.y - bodyY,
                -sin,
                cos
            );
            tracks[1].push({ offset, clipPath: haunchPath(limb, localKnee) });
        } else {
            push(part, bone(hip, knee));
            part += 1;
        }
        push(part, bone(knee, ankle));
        part += 1;
        if (limb.hind) {
            push(part, bone(ankle, paw));
            part += 1;
        }
        push(part, translate(paw.x, paw.y));
        part += 1;
    });
}

function addWalk(tracks, start, end, advance) {
    const distance = Math.abs(end.x - start.x);
    if (!distance) {
        addPose(tracks, start.offset, 0, 0, 0);
        return;
    }

    const strides = Math.max(
        Math.round(distance / strideLength),
        Math.ceil(distance / maxStrideLength)
    );
    const stride = distance / strides;
    const sampleCount = strides * samplesPerStride;
    const curve = inverseCurve(curveFor(start.easing));

    for (let sample = 0; sample < sampleCount; sample += 1) {
        const progress = sample / sampleCount;
        const offset = mix(start.offset, end.offset, easeAt(progress, curve));
        const base = progress * distance;
        const travelled = base + advanceAt(advance, offset);
        const phase = (travelled % stride) / stride;
        const distanceToRest = Math.min(progress, 1 - progress) * distance;
        const ramp = Math.min(1, distanceToRest / settlingDistance);
        addPose(tracks, offset, phase, stride, smoothStep(ramp));
    }
}

/**
 * 根据水平路线和跳跃前冲距离预计算身体、尾巴和四肢的关键帧。
 * 每组路线点包含递增的 0–1 偏移、像素位置和 CSS 缓动。水平路线首尾偏移须为 0 和 1，跳跃路线可为空。
 * 返回按绘制部件排列的变换关键帧。
 */
export function gaitFrames(route, hopRoute) {
    const advance = hopRoute.map((point) => ({
        ...point,
        curve: curveFor(point.easing),
    }));
    const tracks = Array.from({ length: trackCount }, () => []);
    const departures = route.slice(0, -1);
    departures.forEach((start, index) => {
        addWalk(tracks, start, route[index + 1], advance);
    });
    addPose(tracks, 1, 0, 0, 0);
    return tracks;
}
