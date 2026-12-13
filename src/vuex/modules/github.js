/*
 * @Author: 卓文理
 * @Email: 531840344@qq.com
 * @Date: 2018-01-18 10:53:12
 */

'use strict';

import { fetch } from '../../services/fetch';
import endpoints from '../../services/githubEndpoints.json';
import storage from '../../services/storage';
import * as types from '../types';

const CACHE_KEY_PREFIX = 'GITHUBER_TRENDING:';
const CACHE_DURATION_MS = 30 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10000;
const REPOSITORIES = 'repositories';
const DEVELOPERS = 'developers';
const BEGIN_REQUEST = 'BEGIN_REQUEST';
const RECORD_DISCOVERY = 'RECORD_DISCOVERY';
const pendingLists = new Map();

function normalizeQuery({ lang = [], since, type }) {
    const languages = Array.isArray(lang) ? lang : [lang];
    return {
        type: type === DEVELOPERS ? DEVELOPERS : REPOSITORIES,
        since,
        languages: !languages.length || languages.includes('') ? [''] : [...new Set(languages)].sort(),
    };
}

function getList({ type, since }, language) {
    const key = JSON.stringify([type, since, language]);
    if (pendingLists.has(key)) {
        return pendingLists.get(key);
    }

    const pending = fetch({
        method: 'get',
        timeout: REQUEST_TIMEOUT_MS,
        url: `${endpoints.trending}/${type}`,
        data: { language, since },
        headers: {},
    }).then((items) => {
        if (!Array.isArray(items)) {
            throw new Error('热榜响应格式错误');
        }
        return items;
    }).finally(() => pendingLists.delete(key));
    pendingLists.set(key, pending);
    return pending;
}

function getUrl(item) {
    return item && typeof item.url === 'string' ? item.url : '';
}

function combineLists(lists, type) {
    if (lists.length === 1) {
        return lists[0];
    }

    const combined = new Map();
    lists.flat().forEach((item) => {
        const key = getUrl(item).toLowerCase();
        if (key && !combined.has(key)) {
            combined.set(key, item);
        }
    });

    const items = [...combined.values()];
    if (type === REPOSITORIES) {
        items.sort((left, right) => {
            const leftStars = Number(left.currentPeriodStars || left.added) || 0;
            const rightStars = Number(right.currentPeriodStars || right.added) || 0;
            return rightStars - leftStars;
        });
    }
    return items;
}

function compareRankings(previous, current) {
    if (!previous) {
        return {};
    }

    const previousRanks = new Map(previous.map((item, index) => [getUrl(item).toLowerCase(), index]));
    return current.reduce((changes, item, index) => {
        const key = getUrl(item).toLowerCase();
        if (key) {
            changes[item.url] = previousRanks.has(key) ? previousRanks.get(key) - index : null;
        }
        return changes;
    }, {});
}

function loadSnapshot(key) {
    try {
        const snapshot = storage.getItem(key);
        return snapshot && Array.isArray(snapshot.items) ? snapshot : null;
    } catch (error) {
        console.warn('读取热榜缓存失败');
        return null;
    }
}

function saveSnapshot(key, snapshot) {
    const previous = loadSnapshot(key);
    if (previous && previous.fetchedAt > snapshot.fetchedAt) {
        return;
    }

    try {
        storage.setItem(key, snapshot);
    } catch (error) {
        console.warn('保存热榜缓存失败');
    }
}

async function loadTrending(query) {
    const normalized = normalizeQuery(query);
    const key = CACHE_KEY_PREFIX + JSON.stringify(normalized);
    const previous = loadSnapshot(key);
    const fetchedAt = Date.now();

    if (previous && fetchedAt - previous.fetchedAt < CACHE_DURATION_MS) {
        return previous;
    }

    const lists = await Promise.all(normalized.languages.map(language => getList(normalized, language)));
    const items = combineLists(lists, normalized.type);
    const snapshot = { items, rankChanges: compareRankings(previous && previous.items, items), fetchedAt };
    saveSnapshot(key, snapshot);
    return snapshot;
}

export const getters = {
    trendings: state => state.trendings,
    rankChanges: state => state.rankChanges,
};

export const actions = {
    async fetchTrending({ commit, state }, query) {
        const requestId = state.requestId + 1;
        commit(BEGIN_REQUEST, requestId);
        const snapshot = await loadTrending(query);

        if (requestId === state.requestId) {
            commit(types.RECEIVE_GITHUB_TRENDINGS, snapshot);
        }

        return snapshot.items;
    },

    discoverTrending({ state, commit }) {
        const items = state.trendings.filter(item => /^https:\/\/github\.com\//i.test(getUrl(item)));
        const unseen = items.filter(item => !state.discovered.includes(item.url));
        const choices = unseen.length ? unseen : items;
        const item = choices[Math.floor(Math.random() * choices.length)];
        if (item) {
            commit(RECORD_DISCOVERY, { url: item.url, reset: !unseen.length });
        }

        return item;
    },
};

export const mutations = {
    [BEGIN_REQUEST](state, requestId) {
        state.requestId = requestId;
    },

    [types.RECEIVE_GITHUB_TRENDINGS](state, snapshot) {
        state.trendings = snapshot.items;
        state.rankChanges = snapshot.rankChanges;
        state.discovered = [];
    },

    [RECORD_DISCOVERY](state, { url, reset }) {
        state.discovered = reset ? [url] : [...state.discovered, url];
    },
};

export default {
    actions,
    getters,
    mutations,
    namespaced: true,
    state: {
        trendings: [],
        rankChanges: {},
        discovered: [],
        requestId: 0,
    },
};
