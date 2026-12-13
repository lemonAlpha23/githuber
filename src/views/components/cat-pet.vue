<template lang="pug">
    .cat-pet(:class="{ 'cat-pet--paused': pageHidden, 'cat-pet--chasing': chase }" aria-hidden="true")
        .cat-pet__tree
            span.cat-pet__leaf
            span.cat-pet__leaf
        .cat-pet__track
            .cat-pet__climb
                .cat-pet__facing(ref="facing")
                    .cat-pet__bound
                        .cat-pet__jump(ref="idleCat")
                            .cat-pet__walk
                                .cat-pet__stride
                                    cat-gait(:paused="idlePaused")
                            .cat-pet__airborne
                            .cat-pet__rest
                                .cat-pet__rest-body
                                    .cat-pet__rest-sprite
                            .cat-pet__climb-sprite
                .cat-pet__sleep
                    span.cat-pet__sleep-text Zzz
        cat-pet-play(v-if="chase" :plan="chase" :paused="pageHidden" @finish="finishChase")
</template>

<script>
import CatGait from './cat-gait.vue';
import CatPetPlay from './cat-pet-play.vue';
import { planChase } from './cat-pet-play';

const playRadius = 108;
const reducedMotion = '(prefers-reduced-motion: reduce)';
const backgroundSurfaces =
    '.main-content, .github-trending, .github-trending__content, .trending';

function isPlayClick(event) {
    return (
        event.button === 0 &&
        event.detail > 0 &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        event.target instanceof Element &&
        event.target.matches(backgroundSurfaces)
    );
}

export default {
    name: 'cat-pet',
    components: { CatGait, CatPetPlay },
    data() {
        return { pageHidden: document.hidden, chase: null };
    },
    computed: {
        idlePaused() {
            return this.pageHidden || this.chase !== null;
        },
    },
    mounted() {
        document.addEventListener('visibilitychange', this.updateVisibility);
        this.updateVisibility();
        this.playArea = this.$el.closest('.main-content');
        this.playArea.addEventListener('click', this.onPlayClick);
        this.motionPreference = window.matchMedia(reducedMotion);
        this.motionPreference.addEventListener('change', this.onMotionChange);
        window.addEventListener('resize', this.onResize);
    },
    beforeDestroy() {
        document.removeEventListener('visibilitychange', this.updateVisibility);
        this.playArea.removeEventListener('click', this.onPlayClick);
        this.motionPreference.removeEventListener(
            'change',
            this.onMotionChange
        );
        window.removeEventListener('resize', this.onResize);
    },
    methods: {
        updateVisibility() {
            this.pageHidden = document.hidden;
        },
        onMotionChange(event) {
            if (event.matches) this.finishChase();
        },
        onResize() {
            if (!this.chase) return;
            const { width, bottom } = this.$el.getBoundingClientRect();
            const bounds = this.chase.bounds;
            if (width !== bounds.width || bottom !== bounds.height) {
                this.finishChase();
            }
        },
        finishChase() {
            this.chase = null;
        },
        onPlayClick(event) {
            const unavailable =
                this.chase || this.pageHidden || this.motionPreference.matches;
            if (unavailable || !isPlayClick(event)) return;

            const cat = this.$refs.idleCat.getBoundingClientRect();
            const halfBox = cat.width / 2;
            const halfHeight = cat.height / 2;
            const centerX = cat.x + halfBox;
            const centerY = cat.y + halfHeight;
            const distance = Math.hypot(
                centerX - event.clientX,
                centerY - event.clientY
            );
            if (distance > playRadius) return;

            const scene = this.$el.getBoundingClientRect();
            const width = this.$refs.idleCat.offsetWidth;
            if (scene.width <= width) return;

            const facing = getComputedStyle(this.$refs.facing).transform;
            const direction = new DOMMatrixReadOnly(facing).a < 0 ? -1 : 1;
            const x = centerX - scene.left;
            const halfWidth = width / 2;
            const pose = {
                x: x - halfWidth,
                y: cat.bottom - scene.bottom,
                width,
                direction,
            };
            const click = {
                x: event.clientX - scene.left,
                y: event.clientY - scene.bottom,
            };
            this.chase = planChase(pose, click, {
                width: scene.width,
                height: scene.bottom,
            });
        },
    },
};
</script>

<style lang="sass">
@import '../../stylesheet/cat-pet.sass'

$rest-height: 50px
$rest-strip-width: $cat-frame-width * 4
$hop-strip-width: $cat-frame-width * 4
$climb-frame-count: 4
$climb-strip-width: $cat-frame-width * $climb-frame-count
$travel-time: 100s
$pose-blend: .18%
$turn-span: .28%
$hop-peaks: 7%, 39%, 65%, 92%
$hop-height: 28px
$hop-windup: .44%
$hop-lift: .27%
$hop-tuck: .07%
$hop-reach: .12%
$hop-land: .26%
$hop-recover: .5%
$hop-follow-through: 2.7%
$side-inset: 10px
$travel-inset: $cat-frame-width + (2 * $side-inset)
$hop-distance: min(1.4vw, 16px)
$first-stop: 12%
$stretch: 16%
$first-nap: 18%
$resume-right: 26%
$right-stop: 53%
$climb-start: 53.27%
$reach-branch: 55.17%
$perch-start: 55.54%
$perch-end: 57.86%
$leave-branch: 58.19%
$climb-end: 59.62%
$resume-left: 60%
$second-nap: 70%
$return-left: 78%
$trunk-from-right: calc(var(--cat-tree-size) * .43 - 9px)
$branch-lift: calc(var(--cat-tree-size) * -.395)
$branch-step: calc(var(--cat-tree-size) * -.14)
$walking-positions: (
    0%, 100%, $first-stop, $right-stop, $second-nap,
    $resume-right + $pose-blend, $resume-left + $pose-blend, $return-left + $pose-blend
)
$resting-positions: (
    $first-stop + $pose-blend, $right-stop + $pose-blend, $second-nap + $pose-blend,
    $resume-right, $resume-left, $return-left
)

.cat-pet
    position: fixed
    right: $side-inset
    bottom: 8px
    left: $side-inset
    z-index: 0
    pointer-events: none

    &__tree
        position: absolute
        right: 0
        bottom: 0
        width: var(--cat-tree-size)
        height: var(--cat-tree-size)
        background: url('../../assets/reponova-cat-tree.webp') center / contain no-repeat

    &__leaf
        position: absolute
        top: 38%
        left: 30%
        width: 6px
        height: 3px
        border-radius: 95% 10%
        opacity: 0
        background: var(--green)
        animation: cat-pet-leaf-drift 10s linear infinite

        &:nth-child(2)
            top: 27%
            left: 67%
            animation-delay: -5s

    &__track
        position: absolute
        bottom: 0
        left: 0
        width: $cat-frame-width
        animation: cat-pet-travel $travel-time cubic-bezier(.12, 0, .88, 1) infinite

    &__facing
        width: $cat-frame-width
        animation: cat-pet-turn $travel-time ease-in-out infinite

    &__climb
        animation: cat-pet-climb-path $travel-time ease-in-out infinite

    &__bound
        animation: cat-pet-hop-advance $travel-time ease-in-out infinite

    &__jump
        position: relative
        height: $rest-height
        overflow: hidden
        animation: cat-pet-hop $travel-time linear infinite

    &__airborne
        position: absolute
        left: 0
        bottom: 0
        width: $cat-frame-width
        height: $cat-frame-height
        visibility: hidden
        background: url('../../assets/reponova-cat-jump.png') 0 0 no-repeat
        background-size: $hop-strip-width $cat-frame-height
        transform-origin: center bottom
        animation-name: cat-pet-hop-pose, cat-pet-hop-body
        animation-duration: $travel-time
        animation-timing-function: steps(1, end), ease-in-out
        animation-iteration-count: infinite

    &__walk, &__rest
        position: absolute
        bottom: 0
        left: 0
        width: $cat-frame-width
        animation: cat-pet-walk-visible $travel-time linear infinite

    &__rest
        visibility: hidden
        animation-name: cat-pet-rest-visible

    &__stride
        animation: cat-pet-hop-walk $travel-time steps(1, end) infinite

    &__rest-body
        transform-origin: center bottom
        animation-name: cat-pet-rest-motion, cat-pet-climb-rest
        animation-duration: $travel-time
        animation-timing-function: ease-in-out, steps(1, end)
        animation-iteration-count: infinite

    &__rest-sprite
        width: $rest-strip-width
        height: $rest-height
        background: url('../../assets/reponova-cat-rest.png') 0 0 no-repeat
        background-size: $rest-strip-width $rest-height
        animation: cat-pet-rest-pose $travel-time steps(1, end) infinite

    &__climb-sprite
        position: absolute
        left: 0
        bottom: 0
        width: $cat-frame-width
        height: $cat-frame-height
        visibility: hidden
        background: url('../../assets/reponova-cat-climb.png') 0 0 no-repeat
        background-size: $climb-strip-width $cat-frame-height
        animation-name: cat-pet-climb-paws, cat-pet-climb-visible
        animation-duration: 520ms, $travel-time
        animation-timing-function: steps($climb-frame-count, end), steps(1, end)
        animation-iteration-count: infinite

    &__sleep
        position: absolute
        bottom: 36px
        left: 0
        right: 0
        display: flex
        justify-content: center
        visibility: hidden
        color: var(--fontColor)
        font-size: 12px
        font-weight: 600
        animation: cat-pet-sleep-visibility $travel-time steps(1, end) infinite

    &__sleep-text
        animation: cat-pet-sleep-drift 2s ease-in-out .18s infinite both

    &--paused *
        animation-play-state: paused

    &--chasing &__track
        opacity: 0

    &--chasing &__track, &--chasing &__track *
        animation-play-state: paused

@keyframes cat-pet-travel
    0%, 100%
        transform: translateX(0)
    #{$first-stop}, #{$resume-right}
        transform: translateX(calc((100vw - #{$travel-inset}) * 0.25))
    #{$right-stop}, #{$resume-left}
        transform: translateX(calc(100vw - #{$travel-inset} - #{$trunk-from-right}))
    #{$second-nap}, #{$return-left}
        transform: translateX(calc((100vw - #{$travel-inset}) * 0.6))

@keyframes cat-pet-turn
    0%, #{$resume-left - $turn-span}, 100%
        transform: scaleX(1)
    #{$resume-left}, #{100% - $turn-span}
        transform: scaleX(-1)

@keyframes cat-pet-climb-path
    0%, #{$climb-start}, #{$climb-end}, 100%
        transform: translate(0, 0)
    #{$reach-branch}, #{$leave-branch}
        transform: translate(0, $branch-lift)
    #{$perch-start}, #{$perch-end}
        transform: translate($branch-step, $branch-lift)

@keyframes cat-pet-climb-paws
    to
        background-position-x: -$climb-strip-width

@keyframes cat-pet-climb-visible
    0%, #{$perch-start}, #{$climb-end}, 100%
        visibility: hidden
    #{$climb-start}, #{$perch-end}
        visibility: visible

@keyframes cat-pet-climb-rest
    0%, #{$perch-start}, #{$climb-end}, 100%
        opacity: 1
    #{$climb-start}, #{$perch-end}
        opacity: 0

@keyframes cat-pet-leaf-drift
    0%
        opacity: 0
        transform: translate(0, 0) rotate(-30deg)
    6%, 22%
        opacity: .45
    20%
        transform: translate(8px, 12px) rotate(65deg)
    48%, 100%
        opacity: 0
        transform: translate(17px, 36px) rotate(215deg)

@keyframes cat-pet-hop
    0%, 100%
        transform: translateY(0)
    @each $peak in $hop-peaks
        #{$peak - $hop-lift}
            transform: translateY(0)
            animation-timing-function: cubic-bezier(.16, .52, .48, 1)
        #{$peak}
            transform: translateY(-$hop-height)
            animation-timing-function: cubic-bezier(.52, 0, .84, .48)
        #{$peak + $hop-land}
            transform: translateY(0)

@keyframes cat-pet-hop-advance
    0%, 100%
        transform: translateX(0)
    @each $peak in $hop-peaks
        #{$peak - $hop-lift}, #{$peak + $hop-follow-through}
            transform: translateX(0)
        #{$peak + $hop-land}
            transform: translateX($hop-distance)

@keyframes cat-pet-hop-pose
    0%, 100%
        visibility: hidden
    @each $peak in $hop-peaks
        #{$peak - $hop-windup}
            visibility: visible
            background-position-x: 0
        #{$peak - $hop-lift}
            background-position-x: -$cat-frame-width
        #{$peak - $hop-tuck}
            background-position-x: -2 * $cat-frame-width
        #{$peak + $hop-reach}
            background-position-x: -3 * $cat-frame-width
        #{$peak + $hop-recover}
            visibility: hidden

@keyframes cat-pet-hop-walk
    0%, 100%
        opacity: 1
    @each $peak in $hop-peaks
        #{$peak - $hop-windup}
            opacity: 0
        #{$peak + $hop-recover}
            opacity: 1

@keyframes cat-pet-hop-body
    0%, 100%
        transform: none
    @each $peak in $hop-peaks
        #{$peak - $hop-windup}, #{$peak + $hop-recover}
            transform: none
        #{$peak - $hop-lift - .02%}
            transform: scale(1.04, .94)
        #{$peak - $hop-tuck}
            transform: scale(.99, 1.04) rotate(-3deg)
        #{$peak + $hop-land + .04%}
            transform: scale(1.05, .88) rotate(3deg)
        #{$peak + $hop-land + .12%}
            transform: scale(.99, 1.04) rotate(-1deg)

@keyframes cat-pet-walk-visible
    #{$walking-positions}
        opacity: 1
        visibility: visible
    #{$resting-positions}
        opacity: 0
        visibility: hidden

@keyframes cat-pet-rest-visible
    #{$walking-positions}
        opacity: 0
        visibility: hidden
    #{$resting-positions}
        opacity: 1
        visibility: visible

@keyframes cat-pet-rest-pose
    0%, #{$first-stop}, 13.25%, #{$right-stop}, 56.8%, 100%
        transform: translateX(0)
    13%, 56.55%
        transform: translateX(-$cat-frame-width)
    #{$stretch}
        transform: translateX(-2 * $cat-frame-width)
    #{$first-nap}, #{$second-nap}
        transform: translateX(-3 * $cat-frame-width)

@keyframes cat-pet-rest-motion
    0%, #{$stretch}, #{$first-nap}, 20%, 22%, 24%, #{$resume-right}
        transform: none
    #{$second-nap}, 72%, 74%, 76%, #{$return-left}, 100%
        transform: none
    17%
        transform: scaleX(1.05) scaleY(.96)
    19%, 21%, 23%, 25%, 71%, 73%, 75%, 77%
        transform: scaleY(.94)

@keyframes cat-pet-sleep-visibility
    0%, #{$resume-right}, #{$return-left}, 100%
        visibility: hidden
    #{$first-nap + $pose-blend}, #{$second-nap + $pose-blend}
        visibility: visible

@keyframes cat-pet-sleep-drift
    0%
        opacity: 0
        transform: translateY(2px) scale(.82)
    28%, 52%
        opacity: .85
    100%
        opacity: 0
        transform: translate(9px, -15px) scale(1.08)

@media (prefers-reduced-motion: reduce)
    .cat-pet *
        animation: none
    .cat-pet__walk
        visibility: hidden
    .cat-pet__rest
        visibility: visible
</style>
