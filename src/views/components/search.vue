<template lang="pug">
    .search
        el-form(@submit.prevent.native="")
            el-autocomplete(
                clearable
                :fetch-suggestions="onQuerySearchAction"
                :placeholder="searchEngine.name"
                :trigger-on-focus="false"
                placement="bottom-start"
                v-model="searchText"
                @select="onSearchAction"
                @keydown.enter.native.exact="onSearchEnter"
                @keydown.enter.native.shift="onSearchEnter($event, true)"
            )
                el-dropdown(
                    slot="prefix"
                    trigger="click"
                    placement="bottom-start"
                    @command="onEngineChangeAction"
                )
                    button.icon-search(
                        type="button"
                        :aria-label="$t('SearchEngine')"
                        :class="`icon-search--${searchEngine.value}`"
                    )
                    el-dropdown-menu(slot="dropdown")
                        el-dropdown-item(
                            v-for="item in searchEngines"
                            :key="item.value"
                            :command="item"
                        ) {{$t(item.name)}}

                .suggestion(slot-scope="props")
                    .suggestion__search(v-if="props.item.search") {{props.item.name}}
                    .suggestion__url(v-else-if="props.item.url") {{props.item.name}}
                    .suggestion__word(v-else) {{props.item.name}}

                el-button(
                    slot="append"
                    icon="el-icon-search"
                    :aria-label="$t('Search')"
                    @click="onSearchAction"
                )
</template>

<script>
import { mapGetters, mapActions } from 'vuex';
import defaultConfig from '../../services/config';
import searchEngines, { buildSearchUrl, resolveSearchShortcut } from '../../services/searchEngines';

export default {
    name: 'search-box',
    props: {
        engineName: String,
    },
    data() {
        return {
            searchEngines,
            searchText: '',
        };
    },
    computed: {
        ...mapGetters('search', ['customSearchEngines']),
        // 搜索引擎
        searchEngine() {
            const selected = this.searchEngines.find(item => item.value === this.engineName);
            return selected || this.searchEngines.find(item => item.value === defaultConfig.engineName);
        },
    },
    mounted() {
        this.fetchCustomSearchEngine();
    },
    methods: {
        ...mapActions('search', ['fetchCustomSearchEngine']),

        /**
         * 搜索联想
         * @param {String} str 搜索内容
         * @param {Function} cb 回调
         */
        onQuerySearchAction(str, cb) {
            if (!str || resolveSearchShortcut(str, this.customSearchEngines)) {
                cb([]);
                return;
            }

            cb(this.customSearchEngines.slice().reverse().map(item => ({
                name: `${this.$t('SearchFrom')} ${item.name}`,
                search: item.url,
                value: str,
            })));
        },

        onSearchEnter(event, jump = false) {
            if (event.defaultPrevented || event.isComposing || event.repeat || event.target.tagName !== 'INPUT') {
                return;
            }

            event.preventDefault();
            this.onSearchAction(event, jump);
        },

        /**
         * 请求搜索事件
         *
         * @param {Object} item 搜索事件
         * @param {String} item.search 自定义搜索类型
         * @param {String} item.url 搜索联想链接
         * @param {String} item.value 默认搜索值
         * @param {String} item.name 搜索联想内容
         */
        onSearchAction({ search, name, url, value }, jump = false) {
            if (value) {
                this.searchText = value;
            }

            if (search) {
                return this.$emit('search', buildSearchUrl(search, this.searchText), jump);
            }

            if (url) {
                return this.$emit('search', url, jump);
            }

            if (name) {
                this.searchText = name;
            }

            const shortcutUrl = resolveSearchShortcut(this.searchText, this.customSearchEngines);
            return this.$emit('search', shortcutUrl || buildSearchUrl(this.searchEngine.url, this.searchText), jump);
        },

        /**
         * 切换搜索引擎
         * @param {Object} item 搜索引擎选项
         * @param {String} item.value 搜索引擎标识
         */
        onEngineChangeAction({ value }) {
            this.$emit('update', { engineName: value });
        },
    },
};
</script>

<style lang="sass">
    @import './search.sass'
</style>
