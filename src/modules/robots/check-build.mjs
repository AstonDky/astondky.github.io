import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export default async function checkRobots({ dist, homepage }) {
  const wall = homepage.match(/<section\b[^>]*\bid="robots"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.doesNotMatch(wall, /<figcaption\b|data-gallery-progress\b|<button\b/);
  assert.doesNotMatch(homepage, /data-robot-dialog=/);

  const albums = new Map();
  for (const match of wall.matchAll(/<a\b([^>]*\bdata-photo-id="([^"]+)"[^>]*)>([\s\S]*?)<\/a>/g)) {
    const [, attributes, cover, images] = match;
    const target = new URL(attributes.match(/\bhref="([^"]+)"/)[1], 'http://local');
    assert.equal(target.searchParams.get('photo'), cover);
    assert.ok(!albums.has(target.pathname), 'Duplicate album on the photo wall: ' + target.pathname);
    const detail = await readFile(path.join(dist, target.pathname, 'index.html'), 'utf8');
    const photos = [...detail.matchAll(/\bdata-detail-photo="([^"]+)"/g)].map(item => item[1]);
    assert.ok(photos.includes(cover));
    assert.deepEqual([...detail.matchAll(/\bdata-select-photo="([^"]+)"/g)].map(item => item[1]), photos);
    assert.match(detail, /href="\/#robots"/);
    const sources = new Set([...images.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(item => item[1]));
    assert.ok(sources.size >= 1 && sources.size <= 2);
    for (const src of sources) assert.ok(detail.includes('src="' + src + '"'));
    albums.set(target.pathname, { detail, photos });
  }

  const competition = albums.get('/robots/hust-robocon/');
  assert.ok(competition, 'The campus competition needs one shared album.');
  for (const id of ['r1', 'r2']) {
    for (const photo of [id, id + '-1']) assert.ok(competition.photos.includes(photo));
    assert.ok(!albums.has('/robots/' + id + '/'));
    const legacy = await readFile(path.join(dist, 'robots', id, 'index.html'), 'utf8');
    assert.ok(legacy.includes('data-select-photo="' + id + '-1" aria-pressed="true"'));
  }
  assert.match(competition.detail, /R1 · Mobile manipulator/);
  assert.match(competition.detail, /R2 · Omni-wheel robot/);
  const project = homepage.match(/<article\b[^>]*id="project-me2110"[^>]*>([\s\S]*?)<\/article>/)?.[1];
  const title = project?.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/)?.[1].replace(/<[^>]*>/g, '').trim();
  assert.ok(title, 'Missing ME 2110 project heading');
  const albumHref = project.match(/href="(\/robots\/[^"#?]+\/)"/)?.[1];
  const album = albums.get(albumHref);
  assert.ok(album, 'The project and photo wall must open the same album.');
  assert.ok(wall.includes('aria-label="查看 ' + title + ' 项目相册"'));
  assert.equal(album.detail.match(/<h1\b[^>]*>([^<]*)<\/h1>/)?.[1], title);
  assert.ok(album.detail.includes('<title>' + title + ' | Keyan Dong</title>'));
  for (const property of ['og:title', 'twitter:title']) {
    assert.ok(album.detail.includes('property="' + property + '" content="' + title + '"'));
  }
}
