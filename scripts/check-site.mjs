import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { HOME_SECTIONS } from '../src/config/navigation.mjs';
const dist=path.resolve('dist');
async function list(directory){
  const entries=await readdir(directory,{withFileTypes:true});
  return (await Promise.all(entries.map(entry=>entry.isDirectory()?list(path.join(directory,entry.name)):path.join(directory,entry.name)))).flat();
}
const htmlFiles=(await list(dist)).filter(file=>file.endsWith('.html'));
const homepage=await readFile(path.join(dist,'index.html'),'utf8');
assert.ok(!homepage.includes('data-section-unavailable'), 'A homepage section failed to render; check the build output.');
assert.deepEqual([...homepage.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map(match=>match[1]),['about','research','projects','robots']);
const nav=homepage.match(/<nav\b[\s\S]*?<\/nav>/)?.[0]??'';
assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(match=>match[1]),['/#about','/#research','/#projects','/#robots']);
assert.match(homepage,/>Ongoing Research<\/h2>/);
for(const file of htmlFiles){
  const html=await readFile(file,'utf8');
  const researchSection=file===path.join(dist,'index.html')?html.match(/<section\b[^>]*\bid="research"[^>]*>[\s\S]*?<\/section>/):null;
  assert.doesNotMatch(html,/Claude Shannon|shannon@|Father of Information Theory|"jobTitle":"Professor"|href="\/dev-tools/);
  for(const match of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)){
    const starsRepo = match[2].match(/\bdata-github-stars="([^"]+)"/)?.[1];
    if(!starsRepo && !/\baria-label="Code"/.test(match[1]) && match[2].trim() !== 'Code')continue;
    const href=match[1].match(/\bhref="([^"]*)"/)?.[1];
    if(starsRepo)assert.equal(starsRepo, href, 'The star count must belong to the linked repository.');
    if(href === undefined){
      assert.match(match[1],/\brole="link"/,'Inactive Code must retain link semantics in '+path.relative(dist,file));
      assert.match(match[1],/\baria-disabled="true"/,'Inactive Code must be marked disabled in '+path.relative(dist,file));
    }else{
      const isResearchPlaceholder=href==='#research' && researchSection && match.index>=researchSection.index && match.index<researchSection.index+researchSection[0].length;
      if(!isResearchPlaceholder)assert.match(href,/^https:\/\/github\.com\/[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+\/?$/,'Code must link to a GitHub repository homepage in '+path.relative(dist,file));
    }
  }
  for(const match of html.matchAll(/\b(?:src|href)="([^"]+)"/g)){
    const href=match[1].replaceAll('&amp;','&');
    if(/^(?:https?:|mailto:|data:|tel:)/.test(href))continue;
    const url=new URL(href,'http://local/'+path.relative(dist,file).replaceAll('\\','/'));
    let target=path.join(dist,decodeURIComponent(url.pathname));
    const info=await stat(target).catch(()=>null);
    assert.ok(info,'Missing target '+href+' in '+path.relative(dist,file));
    if(info.isDirectory())target=path.join(target,'index.html');
    await stat(target);
    if(url.hash && target.endsWith('.html')){
      const targetHtml=target===file?html:await readFile(target,'utf8');
      assert.ok(targetHtml.includes('id="'+decodeURIComponent(url.hash.slice(1))+'"'),'Missing anchor '+href);
    }
  }
}
for (const { id } of HOME_SECTIONS) {
  const checkFile = new URL(`../src/modules/${id}/check-build.mjs`, import.meta.url);
  if (existsSync(checkFile)) {
    const { default: checkSection } = await import(checkFile.href);
    await checkSection({ dist, homepage });
  }
}
console.log('Checked '+htmlFiles.length+' HTML pages for section order, navigation, internal links, assets and demo removal.');
