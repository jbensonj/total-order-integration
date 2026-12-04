import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

function testsIn(directory) {
  return readdirSync(directory, {withFileTypes:true}).flatMap(entry => {
    const path = join(directory,entry.name);
    if (entry.isDirectory()) return testsIn(path);
    return /\.test\.(?:mjs|ts|js)$/.test(entry.name) ? [path] : [];
  });
}
const files = testsIn('tests');
if (!files.length) throw new Error('No unit tests found.');
const run = spawnSync(process.execPath,['--test',...files],{stdio:'inherit'});
process.exitCode = run.status ?? 1;
