(function(root){
  'use strict';
  function canonical(value){
    if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
    if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
    return JSON.stringify(value);
  }
  function equal(a,b){return canonical(a)===canonical(b);}
  function imageContent(rows){return (rows||[]).map(row=>({dataUrl:row.dataUrl,meta:row.meta,createdAt:row.createdAt}));}
  function required(adapter,path){
    let value=adapter;
    for(const part of path.split('.'))value=value&&value[part];
    if(typeof value!=='function')throw new Error('Restore adapter method missing: '+path);
  }
  function assertNoDuplicateIds(backup){
    if(!backup||!backup.data||!Array.isArray(backup.data.episodes)||!Array.isArray(backup.data.images))throw new Error('Validated backup data is missing.');
    const episodeIds=backup.data.episodes.map(row=>String(row.id));
    if(new Set(episodeIds).size!==episodeIds.length)throw new Error('Duplicate episode IDs block restore.');
    const imageIds=backup.data.images.filter(row=>row.sourceId!==undefined).map(row=>String(row.sourceId));
    if(new Set(imageIds).size!==imageIds.length)throw new Error('Duplicate image source IDs block restore.');
  }
  function create(adapter){
    ['lock.runExclusive','validateBackup','quota.preflight','live.readSnapshot','live.replaceImages','live.restoreImageSnapshot','live.writeProfileRaw','live.writeEpisodesRaw','live.readSnapshot','recovery.saveSnapshot','recovery.readSnapshot','recovery.writeJournal','recovery.readJournal','recovery.cleanup'].forEach(path=>required(adapter,path));
    async function rollback(snapshot,journal){
      try{
        journal.state='rolling-back';
        try{await adapter.recovery.writeJournal(journal);}catch(_){}
        await adapter.live.restoreImageSnapshot(snapshot.imageRows);
        await adapter.live.writeProfileRaw(snapshot.profileRaw);
        await adapter.live.writeEpisodesRaw(snapshot.episodesRaw);
        const actual=await adapter.live.readSnapshot();
        if(!equal(actual,snapshot))throw new Error('Rollback verification failed; current data does not match recovery snapshot.');
        await adapter.recovery.cleanup(journal.snapshotId);
        return true;
      }catch(error){
        journal.state='recovery-required';
        journal.lastError=String(error&&error.message||error).slice(0,500);
        try{await adapter.recovery.writeJournal(journal);}catch(_){}
        return false;
      }
    }
    async function recoverUnlocked(){
      const journal=await adapter.recovery.readJournal();
      if(!journal)return {status:'ready',action:'none'};
      if(!journal||journal.version!==1||typeof journal.snapshotId!=='string')throw new Error('Unknown or malformed recovery journal; writes are blocked.');
      if(journal.state==='committed'){
        await adapter.recovery.cleanup(journal.snapshotId);
        return {status:'ready',action:'finalized-committed'};
      }
      if(!['prepared','applying','rolling-back','recovery-required'].includes(journal.state))throw new Error('Unknown recovery journal state; writes are blocked.');
      const snapshot=await adapter.recovery.readSnapshot(journal.snapshotId);
      if(!snapshot)throw new Error('Recovery snapshot is missing; writes are blocked.');
      const restored=await rollback(snapshot,journal);
      if(!restored)throw new Error('Automatic recovery could not be verified. The journal was retained and writes must remain blocked.');
      return {status:'ready',action:'rolled-back'};
    }
    async function restoreUnlocked(backup){
      const pendingJournal=await adapter.recovery.readJournal();
      if(pendingJournal)throw new Error('A recovery journal already exists; run startup recovery before another restore.');
      await adapter.validateBackup(backup);
      assertNoDuplicateIds(backup);
      const snapshot=await adapter.live.readSnapshot();
      await adapter.quota.preflight({snapshot,backup});
      let snapshotId=null,journal=null,journalWritten=false;
      try{
        snapshotId=await adapter.recovery.saveSnapshot(snapshot);
        if(typeof snapshotId!=='string'||!snapshotId)throw new Error('Recovery snapshot did not return a durable identifier.');
        const stored=await adapter.recovery.readSnapshot(snapshotId);
        if(!stored||!equal(stored,snapshot))throw new Error('Pre-restore snapshot read-back verification failed.');
        journal={version:1,state:'prepared',snapshotId,createdAt:new Date().toISOString()};
        await adapter.recovery.writeJournal(journal);journalWritten=true;
        journal.state='applying';
        await adapter.recovery.writeJournal(journal);
        const newImages=backup.data.images.map(row=>({dataUrl:row.dataUrl,meta:row.meta,createdAt:row.createdAt}));
        await adapter.live.replaceImages(newImages);
        await adapter.live.writeProfileRaw(backup.data.characterProfile===null?null:JSON.stringify(backup.data.characterProfile));
        await adapter.live.writeEpisodesRaw(JSON.stringify(backup.data.episodes));
        const expected={
          profileRaw:backup.data.characterProfile===null?null:JSON.stringify(backup.data.characterProfile),
          episodesRaw:JSON.stringify(backup.data.episodes),
          imageRows:newImages
        };
        const actual=await adapter.live.readSnapshot();
        if(actual.profileRaw!==expected.profileRaw||actual.episodesRaw!==expected.episodesRaw||!equal(imageContent(actual.imageRows),expected.imageRows))throw new Error('Post-restore verification failed; rollback will be attempted.');
        journal.state='committed';
        await adapter.recovery.writeJournal(journal);
        try{await adapter.recovery.cleanup(snapshotId);}catch(cleanupError){
          return {status:'committed-cleanup-pending',message:String(cleanupError&&cleanupError.message||cleanupError)};
        }
        return {status:'committed'};
      }catch(error){
        if(journalWritten){
          const rolledBack=await rollback(snapshot,journal);
          if(!rolledBack)throw new Error('Restore failed and automatic rollback could not be verified. Recovery journal retained. Cause: '+String(error&&error.message||error));
          const failure=new Error('Restore failed; previous data was restored and verified. Cause: '+String(error&&error.message||error));
          failure.rolledBack=true;
          throw failure;
        }
        if(snapshotId){try{await adapter.recovery.cleanup(snapshotId);}catch(_){}}
        throw error;
      }
    }
    return {restore:backup=>adapter.lock.runExclusive(()=>restoreUnlocked(backup)),recover:()=>adapter.lock.runExclusive(()=>recoverUnlocked())};
  }
  const api={canonical,create,assertNoDuplicateIds};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root)root.LunaRestoreEngine=api;
})(typeof window!=='undefined'?window:null);
