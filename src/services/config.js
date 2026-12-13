/*
 * @Author: 卓文理
 * @Email: 531840344@qq.com
 * @Date: 2018-01-20 21:14:27
 */

'use strict';

import searchEngines from './searchEngines';

const defaultConfig = {
    engineName: 'google',
    since: 'daily',
    type: 'repositories',
    lang: [],
    locale: 'zh',
    nightMode: true,
    showCat: true,
    openSearchInNewTab: false,
    openLinkInNewTab: false,
    showSetting: false,
};

/**
 * 从已保存或导入的配置中提取当前版本支持的设置。
 * 配置缺失时返回空对象，交由调用方应用默认值。
 */
export function getConfigOverrides(config) {
    const overrides = {};
    Object.keys(config || {}).forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(defaultConfig, key)) {
            overrides[key] = config[key];
        }
    });
    if ('engineName' in overrides && !searchEngines.some(engine => engine.value === overrides.engineName)) {
        overrides.engineName = defaultConfig.engineName;
    }
    return overrides;
}

export default defaultConfig;

