// Count only public, authored commits on the default branches of the featured repositories.
import { writeFile } from 'node:fs/promises';
const owner = 'sharunerajeev';
const request = async (path) => {
  const response = await fetch('https://api.github.com/' + path, {
    headers: process.env.GITHUB_TOKEN
      ? { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN }
      : {},
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error('GitHub status ' + response.status);
  return response.json();
};
const now = new Date();
const since = new Date(now);
since.setUTCDate(now.getUTCDate() - 181);
since.setUTCHours(0, 0, 0, 0);
const counts = {};
try {
  const repos = (await request('users/' + owner + '/repos?per_page=100&sort=pushed&type=owner'))
    .filter((r) => !r.fork && !r.private && r.size)
    .slice(0, 3);
  if (!repos.length) throw Error('No public repositories');
  for (const repo of repos) {
    for (let page = 1; ; page++) {
      const commits = await request(
        'repos/' +
          repo.full_name +
          '/commits?author=' +
          owner +
          '&per_page=100&page=' +
          page +
          '&since=' +
          since.toISOString()
      );
      for (const { commit } of commits) {
        const day = commit.committer.date.slice(0, 10);
        counts[day] = (counts[day] ?? 0) + 1;
      }
      if (commits.length < 100) break;
    }
  }
  const projects = repos.map(({ name, language, pushed_at }) => ({ name, language, pushed_at }));
  await writeFile(
    'src/activity.json',
    JSON.stringify({ asOf: now.toISOString(), projects, counts }, null, 2) + '\n'
  );
} catch (e) {
  console.warn('Keeping bundled activity snapshot.', e.message);
}
