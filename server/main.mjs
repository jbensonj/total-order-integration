import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { accounts } from './accounts.mjs';
import { showcaseProvider } from './enka.mjs';
import { makeServer } from './app.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const port = Number(process.env.PORT || 8718);
const origin = process.env.PUBLIC_ORIGIN || `http://127.0.0.1:${port}`;
const dbPath = resolve(process.env.DATA_DIR || resolve(root,'.local'),'accounts.sqlite');
mkdirSync(dirname(dbPath),{recursive:true,mode:0o700});
const store = accounts(dbPath);
const server = makeServer({accounts:store,showcase:showcaseProvider(),origin,dist:resolve(root,'dist'),
  trustLoopbackProxy:process.env.TRUST_LOOPBACK_PROXY==='1'});
server.listen(port,process.env.BIND_ADDRESS || '127.0.0.1',()=>console.log('Total Order Integration listening at '+origin));
for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>server.close(()=>{store.close();process.exit(0);}));
