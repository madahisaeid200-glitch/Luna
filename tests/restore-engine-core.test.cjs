'use strict';
const assert=require('node:assert/strict');
const {create}=require('../restore-engine-core.js');

function clone(value){return value===undefined?undefined:JSON.parse(JSON.stringify(value));}
function makeAdapter(options={}){
  let live=clone(options.initial||{
    profileRaw:'{"lunaName":"Old"}',
    episodesRaw:'[{"id":1}]',
    imageRows:[{id:4,dataUrl:'data:image/png;base64,b2xk',meta:{kind:'old'},createdAt:'old-date'}]
  });
  const snapshots=new Map();
  let journal=null,nextImageId=100,saveCount=0,liveWriteCount=0,episodeWrites=0;
  const adapter={
    lock:{runExclusive:async task=>task()},
    validateBackup:async backup=>{if(!backup||!backup.data)throw new Error('invalid backup');},
    quota:{preflight:async()=>{if(options.quotaFail)throw new Error('quota preflight failed');}},
    live:{
      readSnapshot:async()=>clone(live),
      replaceImages:async rows=>{
        live.imageRows=rows.map(row=>({...clone(row),id:nextImageId++}));
        liveWriteCount++;
      },
      restoreImageSnapshot:async rows=>{
        if(options.rollbackImageFail)throw new Error('rollback image failure');
        live.imageRows=clone(rows);liveWriteCount++;
      },
      writeProfileRaw:async raw=>{live.profileRaw=raw;liveWriteCount++;},
      writeEpisodesRaw:async raw=>{
        episodeWrites++;
        if(options.failEpisodeOnce&&episodeWrites===1)throw new Error('injected localStorage write failure');
        live.episodesRaw=raw;liveWriteCount++;
      }
    },
    recovery:{
      saveSnapshot:async snapshot=>{const id='snap-'+(++saveCount);snapshots.set(id,clone(snapshot));return id;},
      readSnapshot:async id=>{
        const value=snapshots.get(id);
        if(options.corruptSnapshotReadback&&saveCount===1)return {...clone(value),profileRaw:'corrupted'};
        return clone(value);
      },
      writeJournal:async value=>{journal=clone(value);},
      readJournal:async()=>clone(journal),
      cleanup:async id=>{snapshots.delete(id);journal=null;}
    },
    inspect:()=>({live:clone(live),journal:clone(journal),snapshots:clone([...snapshots.entries()]),liveWriteCount})
  };
  return adapter;
}
const backup={
  data:{
    characterProfile:{lunaName:'New'},
    episodes:[{id:7,en:'New',fa:'جدید',storyEn:['x'],storyFa:['ی']}],
    images:[{sourceId:4,dataUrl:'data:image/png;base64,bmV3',meta:{kind:'new'},createdAt:'new-date'}]
  }
};

(async()=>{
  {
    const adapter=makeAdapter();
    const result=await create(adapter).restore(backup);
    assert.equal(result.status,'committed');
    const state=adapter.inspect();
    assert.equal(state.live.profileRaw,JSON.stringify(backup.data.characterProfile));
    assert.equal(state.live.episodesRaw,JSON.stringify(backup.data.episodes));
    assert.deepEqual(state.live.imageRows.map(x=>({dataUrl:x.dataUrl,meta:x.meta,createdAt:x.createdAt})),backup.data.images.map(({sourceId,...x})=>x));
    assert.equal(state.journal,null);
    assert.equal(state.snapshots.length,0);
  }
  {
    const adapter=makeAdapter({failEpisodeOnce:true});
    await assert.rejects(()=>create(adapter).restore(backup),error=>error.rolledBack===true&&/previous data was restored/.test(error.message));
    const state=adapter.inspect();
    assert.equal(state.live.profileRaw,'{"lunaName":"Old"}');
    assert.equal(state.live.episodesRaw,'[{"id":1}]');
    assert.deepEqual(state.live.imageRows,[{id:4,dataUrl:'data:image/png;base64,b2xk',meta:{kind:'old'},createdAt:'old-date'}]);
    assert.equal(state.journal,null);
    assert.equal(state.snapshots.length,0);
  }
  {
    const adapter=makeAdapter({rollbackImageFail:true,failEpisodeOnce:true});
    await assert.rejects(()=>create(adapter).restore(backup),/rollback could not be verified/);
    assert.equal(adapter.inspect().journal.state,'recovery-required');
    assert.equal(adapter.inspect().snapshots.length,1);
  }
  {
    const adapter=makeAdapter({corruptSnapshotReadback:true});
    await assert.rejects(()=>create(adapter).restore(backup),/snapshot read-back verification failed/);
    assert.equal(adapter.inspect().liveWriteCount,0,'Live storage must not be touched before snapshot read-back verification');
    assert.equal(adapter.inspect().journal,null);
  }
  {
    const adapter=makeAdapter();
    const duplicateEpisodeBackup=clone(backup);
    duplicateEpisodeBackup.data.episodes.push(clone(duplicateEpisodeBackup.data.episodes[0]));
    await assert.rejects(()=>create(adapter).restore(duplicateEpisodeBackup),/Duplicate episode IDs/);
    const duplicateImageBackup=clone(backup);
    duplicateImageBackup.data.images.push(clone(duplicateImageBackup.data.images[0]));
    await assert.rejects(()=>create(adapter).restore(duplicateImageBackup),/Duplicate image source IDs/);
    assert.equal(adapter.inspect().liveWriteCount,0);
    assert.equal(adapter.inspect().snapshots.length,0);
  }
  {
    const adapter=makeAdapter();
    await adapter.recovery.saveSnapshot(adapter.inspect().live);
    await adapter.recovery.writeJournal({version:1,state:'recovery-required',snapshotId:'snap-1'});
    await assert.rejects(()=>create(adapter).restore(backup),/recovery journal already exists/);
    assert.equal(adapter.inspect().liveWriteCount,0,'A new restore must not start while a recovery journal is pending');
  }
  {
    const adapter=makeAdapter({quotaFail:true});
    await assert.rejects(()=>create(adapter).restore(backup),/quota preflight failed/);
    assert.equal(adapter.inspect().liveWriteCount,0);
    assert.equal(adapter.inspect().snapshots.length,0);
  }
  {
    const adapter=makeAdapter();
    const original=adapter.inspect().live;
    adapter.inspect;
    const snapshotId='crash-snapshot';
    const state=adapter.inspect();
    const internals=adapter;
    // Seed a durable interrupted journal using the adapter's public storage contract.
    await internals.recovery.saveSnapshot(original);
    const savedId='snap-1';
    await internals.recovery.writeJournal({version:1,state:'applying',snapshotId:savedId,createdAt:'test'});
    await internals.live.replaceImages([{dataUrl:'data:image/png;base64,dHJhcA==',meta:{},createdAt:'trap'}]);
    await internals.live.writeProfileRaw('{"lunaName":"partial"}');
    const result=await create(internals).recover();
    assert.deepEqual(result,{status:'ready',action:'rolled-back'});
    assert.equal(internals.inspect().journal,null);
    assert.equal(internals.inspect().live.profileRaw,original.profileRaw);
    assert.equal(internals.inspect().live.episodesRaw,original.episodesRaw);
  }
  {
    const adapter=makeAdapter();
    await adapter.recovery.saveSnapshot(adapter.inspect().live);
    await adapter.recovery.writeJournal({version:1,state:'committed',snapshotId:'snap-1',createdAt:'test'});
    const result=await create(adapter).recover();
    assert.deepEqual(result,{status:'ready',action:'finalized-committed'});
    assert.equal(adapter.inspect().journal,null);
    assert.equal(adapter.inspect().snapshots.length,0);
  }
  console.log('RESTORE_ENGINE_CORE: PASS (commit, rollback, recovery-required retention, snapshot verification, quota preflight, startup recovery)');
})().catch(error=>{console.error('RESTORE_ENGINE_CORE_FAILED:',error);process.exitCode=1;});
