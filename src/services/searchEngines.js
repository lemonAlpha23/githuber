/*
 * @Author: 卓文理
 * @Email: 531840344@qq.com
 * @Date: 2018-01-18 20:31:28
 */

'use strict';

export const GITHUB_REPOSITORY_SEARCH = 'https://github.com/search?q=%s&type=repositories&s=stars&o=desc';

export function buildSearchUrl(template, text) {
    const query = encodeURIComponent(text);
    return template.includes('%s') ? template.replace('%s', query) : template + query;
}

export function resolveSearchShortcut(text, engines) {
    const match = /^([a-z]+)\s+(.+)$/i.exec(text.trim());
    if (!match) {
        return null;
    }

    const engine = engines.find(item => item.shortcut === match[1].toLowerCase());
    return engine ? buildSearchUrl(engine.url, match[2]) : null;
}

export default [
    {
        name: 'Google',
        value: 'google',
        url: 'https://www.google.com/search?q=',
    },
    {
        name: 'Bing',
        value: 'bing',
        url: 'https://www.bing.com/search?isource=infinity&iname=bing&itype=web&q=',
    },
    {
        name: 'DogeDoge',
        value: 'dogedoge',
        url: 'https://www.dogedoge.com/results?q=',
    },
    {
        name: 'DuckDuckGo',
        value: 'duckduckgo',
        url: 'https://duckduckgo.com/?ia=web&q=',
    },
    {
        name: 'Startpage',
        value: 'startpage',
        url: 'https://www.startpage.com/sp/search?query=',
    },
];
