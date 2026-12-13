import { GITHUB_REPOSITORY_SEARCH, buildSearchUrl } from './searchEngines';

const GITHUB_USERNAME = /^[a-z\d-]+$/i;

export function getDeveloperRepositoriesUrl(username) {
    return typeof username === 'string' && GITHUB_USERNAME.test(username)
        ? buildSearchUrl(GITHUB_REPOSITORY_SEARCH, `user:${username}`)
        : '';
}
