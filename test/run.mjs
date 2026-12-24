import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const cases=readdirSync('test').filter(x=>x.endsWith('.test.mjs')).map(x=>'test/'+x);
if(!cases.length)throw Error('No regression tests discovered');
const result=spawnSync(process.execPath,['--test','--test-concurrency=2','--test-reporter=spec',...cases],{stdio:'inherit'});
if(result.error)throw result.error;
process.exitCode=result.status??1;
