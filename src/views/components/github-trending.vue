<template lang="pug">
    .github-trending
        .github-trending__title
            .select
                el-select(v-model="query.since")
                    el-option(:label="$t('Today')" value="daily")
                    el-option(:label="$t('ThisWeek')" value="weekly")
                    el-option(:label="$t('ThisMonth')" value="monthly")

                el-select.language(
                    multiple
                    filterable
                    :multiple-limit="5"
                    v-model="query.lang"
                    :placeholder="$t('AllLanguages')"
                    @visible-change="onLanguageMenuVisibility"
                )
                    el-option(
                        v-for="item in languageOptions"
                        :key="item.value"
                        :value="item.value"
                        :label="item.name"
                    )

            slot(name="search")

            .github-trending__actions
                el-button(
                    size="mini"
                    :disabled="loading || fetchError || !trendings.length"
                    @click="onDiscoverAction"
                ) {{$t('DiscoverRandomly')}}
                el-radio-group(v-model="query.type" size="small")
                    el-radio-button(label="repositories") {{$t('Repositories')}}
                    el-radio-button(label="developers") {{$t('Developers')}}

        slot(name="header-divider")

        .github-trending__loading(ref="loading" v-show="loading")

        .github-trending__error(v-if="fetchError")
            img(src="../../assets/network-error.png", alt="")
            p.title {{$t('NetworkErrorTitle')}}
            p.content {{$t('NetworkErrorContent')}}
            el-button(round type="primary" @click="init") {{$t('Refresh')}}

        .github-trending__content(v-if="!loading && !fetchError")
            .trending(
                v-for="(item, inx) in trendings"
                :key="inx"
                :class="{ 'trending--with-rank': rankChanges[item.url] === null || rankChanges[item.url] }"
            )
                span.trending__rank(v-if="rankChanges[item.url] === null") {{$t('NewOnRanking')}}
                span.trending__rank(
                    v-else-if="rankChanges[item.url]"
                    :class="{ 'trending__rank--down': rankChanges[item.url] < 0 }"
                    :title="rankTitle(rankChanges[item.url])"
                ) {{rankChanges[item.url] > 0 ? '↑' : '↓'}}{{Math.abs(rankChanges[item.url])}}
                el-card.repositories(
                    v-if="query.type === 'repositories'"
                    @click.native.exact="onLinkTapAction(item.url)"
                    @click.native.meta="onLinkTapAction(item.url, true)"
                    @click.native.ctrl="onLinkTapAction(item.url, true)"
                )
                    .repositories__title {{item.name}}
                    .repositories__desc {{item.description}}
                    .repositories__meta
                        span.color(:style="{background: item.languageColor}")
                        span.lang {{item.language}}
                        svg.octicon.octicon-star(v-html="octicons.star.path")
                        span.stars(
                            :title="item.totalStars === null ? $t('StarCountUnavailable') : null"
                        ) {{item.totalStars === null ? '—' : item.totalStars}}
                            .added +{{item.currentPeriodStars}}
                        svg.octicon.octicon-repo-forked(v-html="octicons['repo-forked'].path")
                        span.forks {{item.forks}}
                    .repositories__built
                        span(v-if="item.builtBy && item.builtBy.length") {{$t('BuiltBy')}}
                        img(v-for="(item, inx) in item.builtBy" :key="inx" :src="item.avatar")

                el-card.developers(v-if="query.type === 'developers'")
                    .developers__author(
                        @click.exact="onLinkTapAction(item.url)"
                        @click.meta="onLinkTapAction(item.url, true)"
                        @click.ctrl="onLinkTapAction(item.url, true)"
                    )
                        img.avatar(:src="item.avatar")
                        .author
                            h2 {{item.name || item.author || item.username}}
                            p {{item.username}}

                    .developers__content
                        h3(v-if="item.repo")
                            svg.octicon.octicon-repo(v-html="octicons.repo.path")
                            span {{item.repo.name}}

                        p(v-if="item.repo") {{item.repo.description}}
                    a.developers__more(
                        v-if="getDeveloperRepositoriesUrl(item.username)"
                        :href="getDeveloperRepositoriesUrl(item.username)"
                        target="_blank"
                        rel="noopener"
                    ) {{$t('MoreStarredRepositories')}}

</template>

<script>
import { Loading } from 'element-ui';
import octicons from 'octicons';
import { mapGetters, mapActions } from 'vuex';
import languages from '../../services/languages';
import { getDeveloperRepositoriesUrl } from '../../services/githubLinks';

export default {
    name: 'github-trending',
    props: {
        lang: [String, Array],
        since: String,
        type: String,
    },
    data() {
        let lang = [];

        if (typeof this.lang === 'object') {
            lang = this.lang;
        } else if (typeof this.lang === 'string' && this.lang !== 'all') {
            lang = [this.lang];
        }

        return {
            octicons,
            fetchError: false,
            loading: false,
            languageMenuOpened: false,
            requestId: 0,
            query: {
                lang,
                since: this.since || 'weekly',
                type: this.type || 'repositories',
            }
        };
    },
    async mounted() {
        this.init();
    },
    computed: {
        languageOptions() {
            const selected = Array.isArray(this.query.lang) ? this.query.lang : [];
            return this.languageMenuOpened
                ? languages
                : languages.filter(option => selected.includes(option.value));
        },
        ...mapGetters('github', ['trendings', 'rankChanges']),
    },
    methods: {
        ...mapActions('github', ['fetchTrending', 'discoverTrending']),
        getDeveloperRepositoriesUrl,
        onLanguageMenuVisibility(visible) {
            if (visible) {
                this.languageMenuOpened = true;
            }
        },
        rankTitle(change) {
            return this.$t(change > 0 ? 'RankUp' : 'RankDown', { count: Math.abs(change) });
        },
        async init() {
            const requestId = this.requestId + 1;
            this.requestId = requestId;
            const { loading } = this.$refs;
            const loadingInstance = Loading.service({ target: loading });

            this.loading = true;
            this.fetchError = false;

            try {
                this.$emit('update', this.query);
                await this.fetchTrending(this.query);
            } catch (e) {
                if (requestId === this.requestId) {
                    console.warn('加载热榜失败');
                    this.fetchError = true;
                }
            } finally {
                if (requestId === this.requestId) {
                    this.loading = false;
                }
                loadingInstance.close();
            }
        },
        async onDiscoverAction() {
            const item = await this.discoverTrending();
            if (item) {
                this.onLinkTapAction(item.url, true);
            }
        },
        onLinkTapAction(link, jump) {
            this.$emit('tap', link, jump);
        },
    },
    watch: {
        query: {
            handler: 'init',
            deep: true,
        },
        lang: {
            handler(val) {
                const lang = typeof val === 'string' ? [val] : [];
                this.query.lang = lang.length ? lang : val;
            },
            deep: true
        },
        since(val) {
            this.query.since = val;
        },
        type(val) {
            this.query.type = val;
        },
    }
};
</script>

<style lang="sass">
    @import './github-trending.sass'
</style>

