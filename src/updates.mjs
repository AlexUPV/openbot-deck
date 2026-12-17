export const currentVersion = '0.3.0';
export function releasesURL(repository) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(repository)) throw new Error('Invalid release repository');
  return `https://github.com/${repository}/releases`;
}

export function newerVersion(tag, current = currentVersion) {
  const parse = value => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(value)?.slice(1).map(Number);
  const next = parse(tag);
  const previous = parse(current);
  if (!next || !previous) return false;
  for (let i = 0; i < 3; i++) {
    if (next[i] !== previous[i]) return next[i] > previous[i];
  }
  return false;
}

export async function checkRelease(repository, fetcher = fetch) {
  releasesURL(repository);
  const response = await fetcher(`https://api.github.com/repos/${repository}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'OpenBot-Deck-release-check' },
    signal: AbortSignal.timeout(5000), redirect: 'error',
  });
  if (response.status === 404) return { state: 'current', version: currentVersion };
  if (!response.ok) throw new Error('Release check unavailable');
  const release = await response.json();
  if (release.draft || release.prerelease || typeof release.tag_name !== 'string') {
    throw new Error('Unsupported release metadata');
  }
  return { state: newerVersion(release.tag_name) ? 'available' : 'current', version: release.tag_name.replace(/^v/, '') };
}
