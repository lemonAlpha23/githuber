import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchMissingStarCounts, withTotalStars } from './githubStarCounts.js';

const endpoint = 'https://api.github.com/search/repositories';
const repo = (name, stars, currentPeriodStars = 8) => ({
    url: `https://github.com/example/${name}`,
    stars,
    currentPeriodStars,
});

test('an upstream zero becomes unknown until GitHub supplies the total', async () => {
    const items = withTotalStars([
        repo('one', 0),
        repo('two', 54),
        repo('three', 0),
        repo('missing', 0),
    ]);
    assert.deepEqual(
        items.map((item) => item.totalStars),
        [null, 54, null, null]
    );

    const totals = await fetchMissingStarCounts(
        items,
        endpoint,
        async ({ data }) => {
            assert.equal(
                data.q,
                'repo:example/one repo:example/three repo:example/missing fork:true'
            );
            return {
                items: [
                    { full_name: 'Example/One', stargazers_count: 4192 },
                    { full_name: 'example/three', stargazers_count: 0 },
                    { full_name: 'example/two', stargazers_count: 672 },
                ],
            };
        }
    );
    const filled = withTotalStars(items, totals);
    assert.deepEqual(
        filled.map((item) => item.totalStars),
        [4192, 54, 0, null]
    );
    assert.deepEqual(
        filled.map((item) => item.currentPeriodStars),
        [8, 8, 8, 8]
    );
    assert.deepEqual(withTotalStars(filled), filled);
});

test('requests use bounded batches of public GitHub repository keys', async () => {
    const sample = (_, index) => repo(`sample-${index}`, 0);
    const items = Array.from({ length: 26 }, sample);
    items.push(items[0], {
        url: 'https://github.com.example.net/example/unsafe',
        stars: 0,
    });
    const queries = [];
    await fetchMissingStarCounts(
        withTotalStars(items),
        endpoint,
        async ({ data, url, timeout }) => {
            assert.equal(url, endpoint);
            assert.ok(timeout > 0);
            const qualifiers = data.q
                .split(' ')
                .filter((part) => part.startsWith('repo:'));
            queries.push(qualifiers);
            return { items: [] };
        }
    );

    assert.deepEqual(
        queries.map((batch) => batch.length),
        [25, 1]
    );
    assert.equal(new Set(queries.flat()).size, 26);
    assert.ok(queries.flat().every((part) => part.startsWith('repo:example/')));
});

test('an unavailable batch leaves its totals unknown and preserves other results', async () => {
    const sample = (_, index) => repo(`sample-${index}`, 0);
    const items = withTotalStars(Array.from({ length: 26 }, sample));
    const request = async ({ data }) => {
        if (data.q.startsWith('repo:example/sample-0 ')) {
            throw new Error('Rate limit');
        }
        return {
            items: [{ full_name: 'example/sample-25', stargazers_count: 314 }],
        };
    };
    const totals = await fetchMissingStarCounts(items, endpoint, request);
    const updated = withTotalStars(items, totals);
    assert.equal(updated[0].totalStars, null);
    assert.equal(updated[25].totalStars, 314);
});
