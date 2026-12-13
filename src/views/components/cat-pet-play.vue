<template lang="pug">
    .cat-pet-play
        .cat-pet-play__runner(ref="runner")
            .cat-pet-play__facing(ref="facing")
                .cat-pet-play__walk(ref="walk")
                    cat-gait(v-if="motion" :motion="motion" :paused="paused")
                .cat-pet-play__climb(v-if="climbs" ref="climb")
                    .cat-pet__climb-sprite
        .cat-pet-play__fly(v-for="(_, index) in plan.flies" :key="index" ref="flies")
            span.cat-pet-play__wings
            span.cat-pet-play__insect
</template>

<script>
import CatGait from './cat-gait.vue';

const climbThreshold = 30;
const climbBlend = 0.02;

function translatedFrame({ offset, easing, x, y }) {
    return { offset, easing, transform: `translate(${x}px, ${y}px)` };
}

function flightFrame({ offset, x, y, angle, opacity }) {
    return {
        offset,
        opacity,
        transform: `translate(${x}px, ${y}px) rotate(${angle}deg)`,
    };
}

export default {
    name: 'CatPetPlay',
    components: { CatGait },
    props: {
        plan: { type: Object, required: true },
        paused: Boolean,
    },
    data() {
        return { motion: null };
    },
    computed: {
        climbs() {
            return this.plan.route[0].y < -climbThreshold;
        },
    },
    watch: {
        paused() {
            this.syncPlayback();
        },
    },
    mounted() {
        this.effects = [];
        this.start();
    },
    beforeDestroy() {
        this.effects.forEach((effect) => effect.cancel());
    },
    methods: {
        play(element, frames) {
            const options = { duration: this.plan.duration, fill: 'both' };
            const effect = element.animate(frames, options);
            this.effects.push(effect);
            return effect;
        },
        async start() {
            try {
                const { route, facing, flies } = this.plan;
                const travel = this.play(
                    this.$refs.runner,
                    route.map(translatedFrame)
                );
                const turns = facing.map(({ offset, direction }) => ({
                    offset,
                    transform: `scaleX(${direction})`,
                }));
                this.play(this.$refs.facing, turns);
                this.$refs.flies.forEach((fly, index) => {
                    this.play(fly, flies[index].map(flightFrame));
                });
                if (this.climbs) this.blendClimb();
                this.motion = { travel, route };
                this.syncPlayback();
                await travel.finished;
                this.$emit('finish');
            } catch (error) {
                // 场景退出或关闭宠物时，浏览器会取消正在播放的动画。
                if (error.name === 'AbortError') return;
                console.warn('RepoNova 蜻蜓互动载入失败', error.name);
                this.$emit('finish');
            }
        },
        blendClimb() {
            const [, landed, , , returnToBranch] = this.plan.route;
            const climb = [
                { offset: 0, opacity: 1 },
                { offset: landed.offset - climbBlend, opacity: 1 },
                { offset: landed.offset, opacity: 0 },
                { offset: returnToBranch.offset, opacity: 0 },
                { offset: returnToBranch.offset + climbBlend, opacity: 1 },
                { offset: 1, opacity: 1 },
            ];
            const walk = climb.map(({ offset, opacity }) => ({
                offset,
                opacity: 1 - opacity,
            }));
            this.play(this.$refs.climb, climb);
            this.play(this.$refs.walk, walk);
        },
        syncPlayback() {
            this.effects.forEach((effect) => {
                if (this.paused) {
                    const time = effect.currentTime;
                    effect.pause();
                    effect.currentTime = time || 0;
                } else {
                    effect.play();
                }
            });
        },
    },
};
</script>

<style lang="sass">
@import '../../stylesheet/cat-pet.sass'

.cat-pet-play
    position: absolute
    inset: 0
    pointer-events: none

    &__runner
        position: absolute
        bottom: 0
        left: 0
        width: $cat-frame-width
        height: $cat-frame-height

    &__climb
        position: absolute
        inset: 0
        opacity: 0

        .cat-pet__climb-sprite
            visibility: visible
            animation-name: cat-pet-climb-paws

    &__fly
        position: absolute
        top: -3px
        left: -4px
        width: 8px
        height: 6px
        opacity: 0

    &__wings
        position: absolute
        inset: 0
        animation: cat-pet-wingbeat 110ms ease-in-out infinite alternate

        &::before, &::after
            content: ''
            position: absolute
            left: 2px
            width: 4.5px
            height: 1.5px
            border-radius: 80% 35%
            background: $dragonfly-wing
            box-shadow: 0 0 0 .35px $dragonfly-edge, -1px .4px 0 $dragonfly-wing

        &::before
            top: .8px
            transform: rotate(32deg)

        &::after
            bottom: .8px
            transform: rotate(-32deg)

    &__insect
        position: absolute
        top: 2.4px
        left: 1px
        width: 6px
        height: 1.2px
        border-radius: 50%
        background: $dragonfly-body
        box-shadow: 0 0 0 .35px $dragonfly-edge

        &::after
            content: ''
            position: absolute
            top: -.5px
            right: -.5px
            width: 2px
            height: 2px
            border-radius: 50%
            background: $dragonfly-body
            box-shadow: 0 0 0 .35px $dragonfly-edge

@keyframes cat-pet-wingbeat
    from
        transform: scaleY(.55)
    to
        transform: scaleY(1)

.cat-pet--paused .cat-pet-play__wings
    animation-play-state: paused
</style>
