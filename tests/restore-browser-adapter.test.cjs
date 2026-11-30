'use strict';
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');

function copy(value){return value===undefined?undefined:structuredClone(value);}
const databases=new Map();
class FakeTransaction{
  constructor(db,names,mode){
    this.db=db;this.mode=mode;this.names=Array.isArray(names)?names:[names];this.pending=0;this.aborted=false;this.finished=false;
    this.before=new Map();
    if(mode==='readwrite')this.names.forEach(name=>this.before.set(name,new Map([...db.stores.get(name).records].map(([k,v])=>[k,copy(v)]))));
    setTimeout(()=>this.maybeComplete(),0);
  }
  objectStore(name){
    if(!this.names.includes(name))throw new Error('Store not in transaction: '+name);
    const store=this.db.stores.get(name),tx=this;
    const request=(action)=>{const req={result:undefined,error:null,onsuccess:null,onerror:null};tx.pending++;queueMicrotask(()=>{
      if(tx.aborted)return;
      try{req.result=action();if(req.onsuccess)req.onsuccess({target:req});}
      catch(error){req.error=error;if(req.onerror)req.onerror({target:req});tx.abort();}
      finally{tx.pending--;tx.maybeComplete();}
    });return req;};
    return {
      add(value){return request(()=>{const v=copy(value);let key=store.keyPath?v[store.keyPath]:undefined;if(key===undefined){if(!store.autoIncrement)throw new Error('Key required');key=store.nextKey++;if(store.keyPath)v[store.keyPath]=key;}if(store.records.has(key))throw new Error('ConstraintError');store.records.set(key,v);return key;});},
      put(value){return request(()=>{const v=copy(value);let key=store.keyPath?v[store.keyPath]:undefined;if(key===undefined){if(!store.autoIncrement)throw new Error('Key required');key=store.nextKey++;if(store.keyPath)v[store.keyPath]=key;}store.records.set(key,v);return key;});},
      get(key){return request(()=>copy(store.records.get(key)));},
      delete(key){return request(()=>store.records.delete(key));},
      clear(){return request(()=>store.records.clear());},
      openCursor(){const req={result:null,error:null,onsuccess:null,onerror:null};tx.pending++;const keys=[...store.records.keys()].sort((a,b)=>a-b);let i=0;
        const advance=()=>queueMicrotask(()=>{if(tx.aborted)return;const key=keys[i++];if(key===undefined){req.result=null;if(req.onsuccess)req.onsuccess({target:req});tx.pending--;tx.maybeComplete();return;}
          const cursor={key,value:copy(store.records.get(key)),continue(){advance();}};
          req.result=cursor;if(req.onsuccess)req.onsuccess({target:req});
        });advance();return req;}
    };
  }
  abort(){if(this.finished||this.aborted)return;this.aborted=true;if(this.mode==='readwrite')this.before.forEach((records,name)=>{this.db.stores.get(name).records=records;});queueMicrotask(()=>{this.finished=true;if(this.onabort)this.onabort({target:this});});}
  maybeComplete(){if(this.finished||this.aborted||this.pending!==0)return;setTimeout(()=>{if(this.finished||this.aborted||this.pending!==0)return;this.finished=true;if(this.oncomplete)this.oncomplete({target:this});},0);}
}
class FakeDb{
  constructor(name){this.name=name;this.stores=databases.get(name)||new Map();databases.set(name,this.stores);this.objectStoreNames={contains:n=>this.stores.has(n)};}
  createObjectStore(name,opts){if(this.stores.has(name))throw new Error('Store exists');this.stores.set(name,{keyPath:opts.keyPath,autoIncrement:!!opts.autoIncrement,nextKey:1,records:new Map()});return this.stores.get(name);}
  transaction(names,mode){return new FakeTransaction(this,names,mode);}
  close(){}
}
global.window=global;
global.indexedDB={open(name,version){const req={result:null,error:null,onupgradeneeded:null,onsuccess:null,onerror:null,onblocked:null};queueMicrotask(()=>{try{let db=new FakeDb(name);if(!databases.has(name)||databases.get(name).size===0){req.result=db;if(req.onupgradeneeded)req.onupgradeneeded({target:req});}else req.result=db;if(req.onsuccess)req.onsuccess({target:req});}catch(error){req.error=error;if(req.onerror)req.onerror({target:req});}});return req;}};
const local=new Map([['lunaCharacterProfile','{"name":"old"}'],['lunaEpisodes','[{"id":1}]']]);
global.localStorage={getItem:k=>local.has(k)?local.get(k):null,setItem:(k,v)=>local.set(k,String(v)),removeItem:k=>local.delete(k)};
const lockCalls=[];
Object.defineProperty(global,'navigator',{configurable:true,writable:true,value:{locks:{request:async(name,opts,fn)=>{lockCalls.push({name,mode:opts.mode});return fn();}},storage:{estimate:async()=>({quota:100000000,usage:1000})}}});
Object.defineProperty(global,'crypto',{configurable:true,writable:true,value:webcrypto});
global.LunaBackupPreview={inspectBackup:async backup=>{if(!backup||!backup.data)throw new Error('bad archive');}};
const adapterApi=require('../restore-browser-adapter.js');
const {create}=require('../restore-engine-core.js');

(async()=>{
  const adapter=adapterApi.create();
  let managedWriteRan=false;
  await adapter.withAppWrite(()=>{managedWriteRan=true;});
  assert.equal(managedWriteRan,true);
  assert.deepEqual(lockCalls[0],{name:'luna-restore-operation-v1',mode:'exclusive'},'Ordinary managed writes must share the restore/recovery Web Lock');
  await adapter.live.replaceImages([{dataUrl:'data:image/png;base64,b2xk',meta:{label:'old'},createdAt:'old-time'}]);
  const before=await adapter.live.readSnapshot();
  assert.equal(before.profileRaw,'{"name":"old"}');
  assert.equal(before.episodesRaw,'[{"id":1}]');
  assert.equal(before.imageRows.length,1);
  const id=await adapter.recovery.saveSnapshot(before);
  assert.equal(typeof id,'string');
  assert.deepEqual(await adapter.recovery.readSnapshot(id),before);
  await adapter.recovery.writeJournal({version:1,state:'prepared',snapshotId:id});
  assert.equal((await adapter.recovery.readJournal()).state,'prepared');
  await adapter.recovery.cleanup(id);
  assert.equal(await adapter.recovery.readJournal(),undefined);
  assert.equal(await adapter.recovery.readSnapshot(id),undefined);

  await adapter.live.replaceImages([{dataUrl:'data:image/png;base64,bmV3',meta:{label:'new'},createdAt:'new-time'}]);
  const afterReplace=await adapter.live.readSnapshot();
  assert.equal(afterReplace.imageRows.length,1);
  assert.notEqual(afterReplace.imageRows[0].id,before.imageRows[0].id);
  await adapter.live.restoreImageSnapshot(before.imageRows);
  assert.deepEqual((await adapter.live.readSnapshot()).imageRows,before.imageRows);
  const stableImages=(await adapter.live.readSnapshot()).imageRows;
  await assert.rejects(()=>adapter.live.replaceImages([{dataUrl:'data:image/png;base64,eA==',meta:{notCloneable:()=>{}},createdAt:'bad'}]));
  assert.deepEqual((await adapter.live.readSnapshot()).imageRows,stableImages,'An IndexedDB clone failure must abort the clear-and-replace transaction without losing old images');

  const backup={format:'luna-browser-backup',schemaVersion:1,data:{characterProfile:{name:'restored'},episodes:[{id:9}],images:[{sourceId:3,dataUrl:'data:image/png;base64,aW1n',meta:{label:'incoming'},createdAt:'new'}]}};
  const engine=create(adapter);
  const result=await engine.restore(backup);
  assert.deepEqual(result,{status:'committed'});
  const restored=await adapter.live.readSnapshot();
  assert.equal(restored.profileRaw,JSON.stringify(backup.data.characterProfile));
  assert.equal(restored.episodesRaw,JSON.stringify(backup.data.episodes));
  assert.equal(restored.imageRows.length,1);
  assert.equal(restored.imageRows[0].dataUrl,backup.data.images[0].dataUrl);
  assert.equal(await adapter.recovery.readJournal(),undefined);

  const recoverySnapshot=await adapter.live.readSnapshot();
  const recoveryId=await adapter.recovery.saveSnapshot(recoverySnapshot);
  await adapter.recovery.writeJournal({version:1,state:'applying',snapshotId:recoveryId,createdAt:'simulated-interruption'});
  await adapter.live.replaceImages([{dataUrl:'data:image/png;base64,cGFydGlhbA==',meta:{label:'partial'},createdAt:'partial'}]);
  await adapter.live.writeProfileRaw('{"name":"partial"}');
  await adapter.live.writeEpisodesRaw('[{"id":99}]');
  const recovered=await engine.recover();
  assert.deepEqual(recovered,{status:'ready',action:'rolled-back'});
  assert.deepEqual(await adapter.live.readSnapshot(),recoverySnapshot,'Startup recovery must restore the exact pre-interruption browser snapshot');
  assert.equal(await adapter.recovery.readJournal(),undefined);

  const committedSnapshot=await adapter.live.readSnapshot();
  const committedId=await adapter.recovery.saveSnapshot(committedSnapshot);
  await adapter.recovery.writeJournal({version:1,state:'committed',snapshotId:committedId,createdAt:'simulated-commit'});
  const finalized=await engine.recover();
  assert.deepEqual(finalized,{status:'ready',action:'finalized-committed'});
  assert.deepEqual(await adapter.live.readSnapshot(),committedSnapshot,'Committed recovery cleanup must not roll back committed data');
  assert.equal(await adapter.recovery.readJournal(),undefined);

  const quotaAdapter=adapterApi.create();
  {
    const largeBackup={data:{characterProfile:{name:'LUNA'},episodes:[{id:1}],images:[{dataUrl:'data:image/png;base64,'+'A'.repeat(2*1024*1024),meta:{caption:'شخصیت 🎬'},createdAt:'2026-11-29',sourceId:1}]}};
    const originalStringify=JSON.stringify;
    JSON.stringify=function(value,...args){
      assert.notEqual(value,largeBackup.data,'Quota preflight must not stringify the entire backup data object');
      assert.notEqual(value,largeBackup.data.images,'Quota preflight must not stringify the full image array');
      return originalStringify(value,...args);
    };
    try{
      global.navigator.storage.estimate=async()=>({quota:100000000,usage:1000});
      const size=await quotaAdapter.quota.preflight({snapshot:before,backup:largeBackup});
      assert.ok(size.incomingBytes>=2*1024*1024,'Image data URL bytes must be included in the quota estimate');
      assert.ok(size.requiredBytes>size.incomingBytes,'The estimate must include conservative overhead and safety reserve');
    }finally{JSON.stringify=originalStringify;}
  }
  global.navigator.storage.estimate=async()=>({quota:1000,usage:990});
  await assert.rejects(()=>quotaAdapter.quota.preflight({snapshot:before,backup}),/Insufficient estimated storage headroom/);
  {
    const oldStorage=global.navigator.storage;
    delete global.navigator.storage;
    await assert.rejects(()=>quotaAdapter.quota.preflight({snapshot:before,backup}),/Storage quota estimate is unavailable/);
    global.navigator.storage=oldStorage;
  }
  const noLock=adapterApi.create();
  const oldLocks=global.navigator.locks;delete global.navigator.locks;
  await assert.rejects(()=>noLock.lock.runExclusive(()=>true),/Web Locks/);
  let fallbackWriteRan=false;
  await noLock.withAppWrite(()=>{fallbackWriteRan=true;});
  assert.equal(fallbackWriteRan,true,'Normal app writes remain available when restore is disabled without Web Locks');
  global.navigator.locks=oldLocks;
  console.log('RESTORE_BROWSER_ADAPTER: PASS (durable snapshot/journal, atomic image replace/rollback, engine commit, quota and lock fail-closed)');
})().catch(error=>{console.error('RESTORE_BROWSER_ADAPTER_FAILED:',error);process.exitCode=1;});
