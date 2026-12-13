import { fetch } from './fetch.js';

const batchSize = 25;
const timeout = 4000;
const repositoryPattern =
    /^https:\/\/github\.com\/([a-z\d-]{1,39}\/[a-z\d_.-]{1,100})\/?(?:[?#].*)?$/i;

function repositoryKey(url) {
    const match = typeof url === 'string' && url.match(repositoryPattern);
    return match ? match[1].toLowerCase() : '';
}

function isStarCount(value) {
    return Number.isSafeInteger(value) && value >= 0;
}

function trendingCount(value) {
    const count =
        typeof value === 'string' && /^\d+$/.test(value)
            ? Number(value)
            : value;
    return isStarCount(count) && count > 0 ? count : null;
}

/** 为仓库卡片提供累计 Star。官方统计可确认 0，热榜返回的 0 暂视为未知。 */
export function withTotalStars(items, verified = new Map()) {
    return items.map((item) => {
        const count = verified.get(repositoryKey(item.url));
        const saved = isStarCount(item.totalStars)
            ? item.totalStars
            : trendingCount(item.stars);
        return { ...item, totalStars: isStarCount(count) ? count : saved };
    });
}

async function fetchBatch(keys, endpoint, request) {
    const qualifiers = keys.map((key) => `repo:${key}`);
    const response = await request({
        method: 'get',
        url: endpoint,
        timeout,
        data: {
            q: [...qualifiers, 'fork:true'].join(' '),
            per_page: batchSize,
        },
        headers: {},
    });
    if (!response || !Array.isArray(response.items)) {
        throw new Error('GitHub 累计 Star 响应格式错误');
    }

    const requested = new Set(keys);
    const totals = new Map();
    response.items.forEach((item) => {
        if (!item || typeof item.full_name !== 'string') return;
        const key = item.full_name.toLowerCase();
        if (requested.has(key) && isStarCount(item.stargazers_count)) {
            totals.set(key, item.stargazers_count);
        }
    });
    return totals;
}

/** 批量补查累计 Star 缺失的公开仓库。仅返回 GitHub 确认的结果，失败的批次不影响其他结果。 */
export async function fetchMissingStarCounts(items, endpoint, request = fetch) {
    const unknown = items.filter((item) => item.totalStars === null);
    const repositories = unknown.map((item) => repositoryKey(item.url));
    const keys = [...new Set(repositories.filter(Boolean))];
    const batches = [];
    for (let index = 0; index < keys.length; index += batchSize) {
        const batch = keys.slice(index, index + batchSize);
        const pending = fetchBatch(batch, endpoint, request).catch(() => {
            console.warn('GitHub 累计 Star 批量查询失败');
            return new Map();
        });
        batches.push(pending);
    }

    const results = await Promise.all(batches);
    const totals = new Map();
    results.forEach((result) => {
        result.forEach((count, key) => totals.set(key, count));
    });
    return totals;
}
