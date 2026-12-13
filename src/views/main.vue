<template lang="pug">
    .main(:class="{ 'main--cat': config.showCat }")
        main.main-content
            cat-pet(v-if="config.showCat")
            github-trending(
                :lang="config.lang"
                :since="config.since"
                :type="config.type"
                @tap="onLinkTapAction"
                @update="onConfigUpdateAction"
            )
                .main__search(slot="search" role="search")
                    search-box(
                        :engineName="config.engineName"
                        @search="onSearchAction"
                        @update="onConfigUpdateAction"
                    )
                .search-border(slot="header-divider" :class="config.engineName" aria-hidden="true")

        button.btn-setting(
            type="button"
            :aria-label="$t('Setting')"
            :aria-expanded="config.showSetting"
            @click="onToggleSettingAction"
        )
            svg.octicon.oction-x(v-html="octicons.x.path" v-if="config.showSetting")
            svg.octicon.oction-gear(v-html="octicons.gear.path" v-else)

        main-setting(v-model="config" @upload="onUploadAction")
</template>

<script>
import octicons from 'octicons';
import searchBox from './components/search.vue';
import githubTrending from './components/github-trending.vue';
import CatPet from './components/cat-pet.vue';
import mainSetting from './components/setting.vue';
import storage from '../services/storage';
import defaultConfig, { getConfigOverrides } from '../services/config';
import themeBlack from '../theme/black';
import themeDefault from '../theme/default';
import manifest from '../../static/manifest.json';

export default {
    name: 'hero',
    components: { searchBox, githubTrending, mainSetting, CatPet },
    data() {
        const savedConfig = storage.getItem('GITHUBER_CONFIGURATION');
        return {
            octicons,
            config: { ...defaultConfig, ...getConfigOverrides(savedConfig) },
        };
    },
    mounted() {
        this.onLocaleChange();
        this.onThemeChange();
    },
    methods: {
        // 搜索事件
        onSearchAction(url, jump = false) {
            if (this.config.openSearchInNewTab || jump) {
                chrome.tabs.create({ url });
            } else {
                chrome.tabs.update({ url });
            }
        },

        // 点击链接跳转
        onLinkTapAction(url, jump = false) {
            if (this.config.openLinkInNewTab || jump) {
                chrome.tabs.create({ url });
            } else {
                chrome.tabs.update({ url });
            }
        },

        // 显示设置面板
        onToggleSettingAction() {
            this.config.showSetting = !this.config.showSetting;
        },

        // 更新配置
        async onConfigUpdateAction(item) {
            Object.assign(this.config, item);
        },

        // i18n
        onLocaleChange() {
            this.$i18n.locale = this.config.locale;
            document.documentElement.lang = this.config.locale;
            document.title = this.$t('NewTabs', { name: manifest.name });
        },

        // 导入配置
        onUploadAction({ config }) {
            Object.assign(this.config, getConfigOverrides(config));
            this.$message({
                message: this.$t('RestoreBackupSuccess'),
                type: 'success'
            });
        },

        onThemeChange() {
            const theme = this.config.nightMode ? themeBlack : themeDefault;
            Object.keys(theme).forEach((key) => {
                document.body.style.setProperty(key, theme[key]);
            });
        }
    },
    watch: {
        config: {
            handler() {
                storage.setItem('GITHUBER_CONFIGURATION', this.config);
            },
            deep: true,
        },
        'config.locale': 'onLocaleChange',
        'config.nightMode': 'onThemeChange'
    }
};
</script>

<style lang="sass" src="./main.sass"></style>
