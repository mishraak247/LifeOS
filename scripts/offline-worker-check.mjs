// Standalone worker contract tests; uses Node web APIs and mocked Cache Storage.
// This is not a substitute for Playwright service-worker lifecycle testing.
import assert from 'node:assert/strict'
import { createHash, webcrypto } from 'node:crypto'
import { readFile, writeFile, mkdir, mkdtemp, cp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { runInNewContext } from 'node:vm'
const root = await mkdtemp(join(tmpdir(),'lifeos-worker-'))
try {
  await mkdir(join(root,'dist/assets'),{recursive:true})
  await mkdir(join(root,'scripts'))
  for (const file of ['build-offline.mjs','sw-template.txt']) await cp(new URL(file,import.meta.url),join(root,'scripts',file))
  const fixtures = {'index.html':'<html>LifeOS</html>','assets/index-a.js':'console.log(1)','assets/index-a.css':'body{}','manifest.webmanifest':'{}'}
  for (const [name,body] of Object.entries(fixtures)) await writeFile(join(root,'dist',name),body)
  execFileSync(process.execPath,[join(root,'scripts/build-offline.mjs')])
  const source = await readFile(join(root,'dist/sw.js'),'utf8')
  assert(source.includes(createHash('sha256').update(fixtures['index.html']).digest('hex')))
  execFileSync(process.execPath,[join(root,'scripts/build-offline.mjs')])
  assert.equal(await readFile(join(root,'dist/sw.js'),'utf8'),source)
  console.log('PASS deterministic manifest and SHA-256 file digests')
  const scope='https://example.test/release/', stores=new Map(), handlers=new Map()
  let offline=false, corrupt=false, claims=0, calls=0
  const requestURL = req => typeof req==='string'?req:req.url
  const caches={open:async key=>{if(!stores.has(key))stores.set(key,new Map());const store=stores.get(key);return {put:async(req,res)=>store.set(requestURL(req),res.clone()),match:async req=>store.get(requestURL(req))?.clone(),keys:async()=>[...store.keys()].map(url=>({url}))}},keys:async()=>[...stores.keys()],delete:async key=>stores.delete(key)}
  const env={self:{registration:{scope},clients:{claim:async()=>{claims++}},addEventListener:(name,fn)=>handlers.set(name,fn)},caches,URL,Response,crypto:webcrypto,fetch:async url=>{calls++;if(offline)throw Error('Offline');assert.notEqual(url,scope+'index.html');const key=new URL(url).pathname.slice('/release/'.length)||'index.html';return new Response(corrupt&&key==='index.html'?'wrong':fixtures[key],{status: key in fixtures?200:404})}}
  runInNewContext(source,env)
  const invoke=(name,args={})=>{let pending;handlers.get(name)({...args,waitUntil:p=>{pending=p},respondWith:p=>{pending=p}});return pending}
  await invoke('install')
  assert.equal(stores.size,1)
  assert.equal([...stores.values()][0].size,4)
  const current=[...stores.keys()][0]
  console.log('PASS install caches every verified file')
  stores.set('lifeos-shell:'+scope+':old',new Map())
  stores.set('other-app',new Map())
  await invoke('activate')
  assert.equal(claims,1);assert(stores.has(current));assert(stores.has('other-app'));assert(!stores.has('lifeos-shell:'+scope+':old'))
  console.log('PASS scoped activation preserves unrelated caches')
  offline=true
  const before=calls
  assert.equal(await (await invoke('fetch',{request:{url:scope,mode:'navigate',method:'GET'}})).text(),fixtures['index.html'])
  assert.equal(await (await invoke('fetch',{request:{url:scope+'assets/index-a.js',mode:'cors',method:'GET'}})).text(),fixtures['assets/index-a.js'])
  assert.equal(calls,before)
  console.log('PASS cached navigation and asset fetch without network')
  assert.equal(invoke('fetch',{request:{url:scope+'private-record',mode:'cors',method:'GET'}}),undefined)
  assert.equal(invoke('fetch',{request:{url:'https://external.test/',mode:'cors',method:'GET'}}),undefined)
  assert.equal(invoke('fetch',{request:{url:scope,mode:'navigate',method:'POST'}}),undefined)
  console.log('PASS private, external and non-GET requests not intercepted')
  let status
  await invoke('message',{data:'LIFEOS_CACHE_STATUS',ports:[{postMessage:x=>{status=x}}]})
  assert.equal(status.ready,true)
  stores.get(current).delete(scope+'index.html')
  await invoke('message',{data:'LIFEOS_CACHE_STATUS',ports:[{postMessage:x=>{status=x}}]})
  assert.equal(status.ready,false)
  console.log('PASS offline status detects missing cached files')
  offline=false;corrupt=true
  assert.equal((await invoke('fetch',{request:{url:scope,mode:'navigate',method:'GET'}})).status,503)
  assert(!stores.get(current).has(scope+'index.html'))
  console.log('PASS repair rejects mismatched deployment bytes')
  // Simulate a fresh release installation with corrupt bytes; prior cache must survive.
  stores.set('lifeos-shell:'+scope+':older-release',new Map())
  const next=source.replace(/const RELEASE = "[a-f0-9]+"/,'const RELEASE = "new-release"')
  runInNewContext(next,{...env})
  await assert.rejects(invoke('install'))
  assert(!stores.has('lifeos-shell:'+scope+':new-release'));assert(stores.has('lifeos-shell:'+scope+':older-release'))
  console.log('PASS failed install does not remove earlier releases')
} finally { await rm(root,{recursive:true,force:true}) }
