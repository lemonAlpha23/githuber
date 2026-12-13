<template lang="pug">
    .cat-gait
        .cat-gait__rig(v-show="active")
            .cat-gait__body(data-gait-part)
                .cat-gait__rump
                    .cat-gait__haunch(data-gait-part)
                .cat-gait__body-art
            .cat-gait__tail(data-gait-part)
            span.cat-gait__leg(
                v-for="leg in legs"
                :key="leg.id"
                :class="{ 'cat-gait__leg--far': leg.far, 'cat-gait__leg--hind': leg.hind }"
            )
                span.cat-gait__bone.cat-gait__bone--upper(v-if="!leg.haunch" data-gait-part)
                span.cat-gait__bone.cat-gait__bone--lower(data-gait-part)
                span.cat-gait__bone.cat-gait__bone--hock(v-if="leg.hind" data-gait-part)
                span.cat-gait__paw(data-gait-part)
        .cat-pet__sprite(v-show="!active")
</template>

<script>
import { gaitFrames, gaitLegs } from './cat-gait';

const resizeDelay = 120;
const reducedMotion = '(prefers-reduced-motion: reduce)';
const travelName = 'cat-pet-travel';
const hopName = 'cat-pet-hop-advance';

function animationAt(element, name) {
    return element
        .getAnimations()
        .find((effect) => effect.animationName === name);
}

function routePoints(animation) {
    return animation.effect
        .getKeyframes()
        .map(({ offset, transform, easing }) => ({
            x: new DOMMatrixReadOnly(transform).m41,
            offset,
            easing,
        }));
}

export default {
    name: 'CatGait',
    props: { paused: Boolean, motion: Object },
    data() {
        return { active: false, legs: gaitLegs };
    },
    watch: {
        paused() {
            this.$nextTick(this.syncGait);
        },
    },
    mounted() {
        this.gaitAnimations = [];
        this.motionPreference = window.matchMedia(reducedMotion);
        this.motionPreference.addEventListener('change', this.scheduleGait);
        window.addEventListener('resize', this.scheduleGait);
        this.$nextTick(this.rebuildGait);
    },
    beforeDestroy() {
        window.removeEventListener('resize', this.scheduleGait);
        this.motionPreference.removeEventListener('change', this.scheduleGait);
        window.clearTimeout(this.gaitTimer);
        this.clearGait();
    },
    methods: {
        scheduleGait() {
            window.clearTimeout(this.gaitTimer);
            this.gaitTimer = window.setTimeout(this.rebuildGait, resizeDelay);
        },
        clearGait() {
            this.gaitAnimations.forEach((animation) => animation.cancel());
            this.gaitAnimations = [];
            this.travel = null;
        },
        rebuildGait() {
            this.clearGait();
            const travel = this.motion
                ? this.motion.travel
                : animationAt(this.$el.closest('.cat-pet__track'), travelName);
            if (!travel) {
                this.active = false;
                return;
            }

            try {
                const bound = this.$el.closest('.cat-pet__bound');
                const hop = this.motion ? null : animationAt(bound, hopName);
                const route = this.motion
                    ? this.motion.route
                    : routePoints(travel);
                const hopRoute = hop ? routePoints(hop) : [];
                const frames = gaitFrames(route, hopRoute);
                const { duration, iterations } = travel.effect.getTiming();
                const options = { duration, iterations, fill: 'both' };
                const parts = this.$el.querySelectorAll('[data-gait-part]');
                parts.forEach((part, index) => {
                    const animation = part.animate(frames[index], options);
                    this.gaitAnimations.push(animation);
                });
                this.travel = travel;
                this.syncGait();
                this.active = true;
            } catch (error) {
                this.useFallback(error);
            }
        },
        useFallback(error) {
            this.clearGait();
            this.active = false;
            console.warn('RepoNova 小猫步态载入失败', error.name);
        },
        syncGait() {
            const route = this.travel;
            if (!route) return;

            // 先刷新路线的暂停状态，再读取与 CSS 动画同步的时间。
            route.effect.target.getAnimations();
            const { currentTime } = route;
            this.gaitAnimations.forEach((animation) => {
                if (this.paused) {
                    animation.pause();
                } else {
                    animation.play();
                }
                animation.currentTime = currentTime || 0;
            });
            if (!this.paused) this.alignGait(route);
        },
        async alignGait(route) {
            try {
                await route.ready;
            } catch (error) {
                // 关闭宠物或切换减少动态效果时，浏览器会取消路线动画。
                if (route === this.travel && error.name !== 'AbortError') {
                    this.useFallback(error);
                }
                return;
            }
            if (
                route !== this.travel ||
                this.paused ||
                route.startTime === null
            ) {
                return;
            }
            this.gaitAnimations.forEach((animation) => {
                animation.startTime = route.startTime;
            });
        },
    },
};
</script>

<style lang="sass">
@import '../../stylesheet/cat-pet.sass'

$walk-strip-width: $cat-frame-width * $cat-walk-frames

.cat-gait
    position: relative
    width: $cat-frame-width
    height: $cat-frame-height

    &__rig
        position: absolute
        inset: 0

    &__body-art, &__tail
        position: absolute
        inset: 0
        background: url('../../assets/reponova-cat-run.png') 0 0 no-repeat
        background-size: $walk-strip-width $cat-frame-height

    &__body
        position: absolute
        inset: 0
        z-index: 3
        transform-origin: left top

    &__body-art
        // 背侧下缘由臀部路径绘制，避免原贴图的截断描边盖在摆动的大腿上。
        clip-path: polygon(13px 23.5px, 14px 20px, 25px 19px, 25px 3px, 54px 3px, 54px 28px, 41px 28px,
            38px 29px, 35px 30px, 31px 33px, 25px 33px, 22px 31.5px, 20px 29px, 17px 28px, 13.5px 26px)

    &__rump, &__haunch
        position: absolute
        inset: 0

    &__rump
        filter: drop-shadow(-.7px .35px 0 $cat-edge)

    &__haunch
        background: $cat-fur
        clip-path: inset(100%)

    &__tail
        z-index: 1
        transform-origin: 12px 23px
        clip-path: polygon(0 0, 18px 0, 18px 18px, 14px 23px, 13px 25px, 0 26px)

    &__leg
        --leg-fur: #{$cat-fur}
        --leg-edge: #{$cat-edge}
        position: absolute
        inset: 0
        z-index: 2

        &--far
            --leg-fur: #{$cat-fur-shadow}
            --leg-edge: #{$cat-edge-shadow}
            z-index: 0

    &__bone, &__paw
        position: absolute
        left: 0
        top: 0
        background: var(--leg-fur)

    &__bone
        width: 5px
        height: 10px
        margin-left: -2.5px
        border-radius: 1px
        box-shadow: inset 1px 0 var(--leg-edge), inset -1px 0 var(--leg-edge)
        transform-origin: center top

        &--upper
            --upper-edge: linear-gradient(transparent 34%, var(--leg-edge) 82%)
            width: 6px
            margin-left: -3px
            box-shadow: none
            background-image: var(--upper-edge), var(--upper-edge)
            background-repeat: no-repeat
            background-position: left, right
            background-size: 1px 100%

        &--hock
            width: 3.5px
            margin-left: -1.75px

    &__leg--hind
        .cat-gait__bone--upper
            width: 9px
            margin-left: -4.5px
            clip-path: path('M4 0C7 0 9 2 9 4S7.4 8 6.6 10H2.2C2.1 8.2 0 6.8 0 4.2S1.5 0 4 0Z')

        .cat-gait__bone--lower
            width: 4.5px
            margin-left: -2.25px

    &__paw
        width: 6px
        height: 3px
        margin: -1.5px 0 0 -2px
        border-radius: 2px 2px 1px 1px
        box-shadow: inset 0 -1px var(--leg-edge), inset 1px 0 var(--leg-edge), inset -1px 0 var(--leg-edge)

.cat-pet__sprite
    width: $walk-strip-width
    height: $cat-frame-height
    background: url('../../assets/reponova-cat-run.png') 0 0 no-repeat
    background-size: $walk-strip-width $cat-frame-height
    animation: cat-gait-fallback 640ms steps($cat-walk-frames, end) infinite

.cat-pet--paused .cat-pet__sprite
    animation-play-state: paused

@keyframes cat-gait-fallback
    to
        transform: translateX(-$walk-strip-width)

@media (prefers-reduced-motion: reduce)
    .cat-gait .cat-pet__sprite
        animation: none
</style>
