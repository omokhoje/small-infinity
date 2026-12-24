import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {JSDOM} from 'jsdom';
const read=path=>readFileSync(path,'utf8');
const root='dist/small-infinity/play/';
const html=read(root+'index.html');
const doc=new JSDOM(html).window.document;

test('Every control in the game has an assigned behavioral test suite',()=>{
 const owners=new Set();
 for(const file of readdirSync('test').filter(x=>x.endsWith('.test.mjs'))){
  const inventory=read('test/'+file).match(/export const covered\s*=\s*\[([^\]]+)\]/);
  for(const item of inventory?.[1].matchAll(/['"]([\w-]+)['"]/g)??[])owners.add(item[1])
 }
 const seen=new Set(),missing=[];
 for(const file of readdirSync(root).filter(f=>/\.(js|html)$/.test(f)&&!f.startsWith('three.'))){
  const source=read(root+file);
  for(const mark of source.matchAll(/<(?:button|input|select|textarea|details|form)\b[^>]*>/gi)){
   const tag=mark[0],id=tag.match(/\bid="([\w-]+)"/)?.[1];
   const grouped=tag.match(/\b(data-[\w-]+)=/)?.[1];
   const key=id||grouped;
   if(!owners.has(key))missing.push(file+': '+tag.slice(0,100));
   seen.add(key)
  }
  for(const def of source.matchAll(/(\w+)\s*=\s*document\.createElement\(['"]button['"]\)/g)){
   const id=[...source.matchAll(/(\w+)\.id=['"]([\w-]+)['"]/g)].find(m=>m[1]===def[1])?.[2];
   if(!owners.has(id))missing.push(file+': '+def[0]);
   seen.add(id)
  }
 }
 for(const id of ['world','pad','starMap']){
  assert.ok(owners.has(id),'Canvas or gesture test missing for '+id);seen.add(id)
 }
 assert.deepEqual(missing,[],'Add behavioral tests and register any new control in covered. Missing '+JSON.stringify(missing));
 assert.ok(seen.size>=68);
 console.log('Controls and control families tracked:',seen.size)
});
test('Returning players load matching intro, menu and game resources',()=>{
 // Update the intro import first, then the game entry when a dependency changes.
 const version=name=>name+'?v='+createHash('sha256').update(readFileSync(root+name)).digest('hex').slice(0,12);
 const intro=version('intro.js');
 assert.ok(read(root+'game.js').includes("from './"+intro+"'"),'Update game.js to import '+intro);
 for(const file of ['game.js','phone.js','intro.css']){
  const url='/small-infinity/play/'+version(file);
  assert.ok(html.includes(url),'Update index.html to use '+url)
 }
});
test('Stable game entry, local dependencies, touch styles and unique IDs',()=>{
 const ids=[...doc.querySelectorAll('[id]')].map(e=>e.id);
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(doc.querySelector('meta[name="viewport"]').content.includes('viewport-fit=cover'));
 assert.equal(doc.querySelector('a.brand').getAttribute('href'),'/small-infinity/');
 for(const node of doc.querySelectorAll('[src],link[rel=stylesheet]')){
  const path=node.getAttribute('src')||node.getAttribute('href');
  if(path.startsWith('/'))assert.ok(existsSync('dist'+new URL(path,'https://omokhoje.com').pathname),path)
 }
 for(const name of ['game.js','phone.css','phone.js'])assert.ok(html.includes(name)&&existsSync(root+name),name);
 assert.ok(!existsSync('dist/check-phones.html'),'Remove the temporary layout fixture before deploying');
 for(const el of doc.querySelectorAll('button,input'))assert.ok(el.getAttribute('aria-label')||el.textContent.trim()||el.title||el.hidden||el.labels?.length||el.closest('[hidden]'),el.outerHTML)
});
test('The project launches the game, offers touch instructions, credits ChatGPT and links to the author',async()=>{
 const page=new JSDOM(read('dist/small-infinity/index.html')).window.document;
 assert.ok(page.querySelector('a[href="/small-infinity/play/"]'));
 assert.ok(page.querySelector('a[href="https://github.com/omokhoje"]'));
 const home=page.querySelector('header a.logo');
 const projects=page.querySelector('nav a[href="https://omokhoje.com/projects/"]');
 assert.equal(home.href,'https://omokhoje.com/');
 assert.equal(projects?.textContent,'Projects','Projects needs its own listing page');
 const source=page.querySelector('.project-code');
 assert.equal(source.href,'https://github.com/omokhoje/small-infinity');
 assert.ok(source.relList.contains('noopener'));assert.match(source.textContent,/source/i);
 assert.match(page.querySelector('.credits').textContent,/ChatGPT/);
 assert.match(page.querySelector('.touchkeys').textContent,/stick/i);
 globalThis.document=page;
 await import('../dist/small-infinity/compare.js');
 const samples={human:'¾ inch',fly:'218.8 feet',crawl:'323.6 feet',cell:'2.1 miles',micro:'20.7 miles'};
 for(const [mode,result] of Object.entries(samples)){
  const b=page.querySelector('[data-body="'+mode+'"]');b.click();
  assert.equal(b.getAttribute('aria-pressed'),'true');assert.equal(page.getElementById('distance').textContent,result);
  assert.equal(page.querySelectorAll('[aria-pressed="true"]').length,1)
 }
});
