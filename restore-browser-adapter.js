(function(root){
  'use strict';
  const RECOVERY_DB='luna-restore-recovery';
  const IMAGE_DB='luna-image-library';
  const IMAGE_STORE='images';
  const JOURNAL_KEY='active';
  const PROFILE_KEY='lunaCharacterProfile';
  const EPISODES_KEY='lunaEpisodes';

  function requestResult(request){
    return new Promise((resolve,reject)=>{
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error('IndexedDB request failed.'));
    });
  }
  function transactionDone(tx){
    return new Promise((resolve,reject)=>{
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error||new Error('IndexedDB transaction aborted.'));
      tx.onerror=()=>reject(tx.error||new Error('IndexedDB transaction failed.'));
    });
  }
  function openImageDb(){
    return new Promise((resolve,reject)=>{
      let request;
      try{request=indexedDB.open(IMAGE_DB,1);}catch(error){reject(error);return;}
      request.onupgradeneeded=()=>{
        const db=request.result;
        if(!db.objectStoreNames.contains(IMAGE_STORE))db.createObjectStore(IMAGE_STORE,{keyPath:'id',autoIncrement:true});
      };
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error('Could not open image library.'));
      request.onblocked=()=>reject(new Error('Image library is blocked by another tab.'));
    });
  }
  function openRecoveryDb(){
    return new Promise((resolve,reject)=>{
      let request;
      try{request=indexedDB.open(RECOVERY_DB,1);}catch(error){reject(error);return;}
      request.onupgradeneeded=()=>{
        const db=request.result;
        if(!db.objectStoreNames.contains('snapshots'))db.createObjectStore('snapshots',{autoIncrement:true});
        if(!db.objectStoreNames.contains('journal'))db.createObjectStore('journal',{keyPath:'key'});
      };
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error('Could not open recovery database.'));
      request.onblocked=()=>reject(new Error('Recovery database upgrade is blocked by another tab.'));
    });
  }
  async function withStore(db,storeName,mode,work){
    const tx=db.transaction(storeName,mode);
    const done=transactionDone(tx);
    let result;
    try{result=await work(tx.objectStore(storeName),tx);await done;return result;}
    catch(error){try{tx.abort();}catch(_){}try{await done;}catch(_){}throw error;}
  }
  function clone(value){
    if(typeof root.structuredClone==='function')return root.structuredClone(value);
    if(value===null||typeof value!=='object')return value;
    if(Array.isArray(value))return value.map(clone);
    const copy={};Object.keys(value).forEach(key=>{copy[key]=clone(value[key]);});return copy;
  }
  function makeLock(){
    return {runExclusive(callback){
      const lockApi=root.navigator&&root.navigator.locks;
      if(!lockApi||typeof lockApi.request!=='function')return Promise.reject(new Error('This browser does not support Web Locks; restore and recovery are disabled to prevent concurrent writes.'));
      return lockApi.request('luna-restore-operation-v1',{mode:'exclusive'},callback);
    }};
  }
  function create(){
    if(!root||!root.indexedDB||!root.localStorage)throw new Error('Browser storage is unavailable.');
    const lock=makeLock();
    async function withAppWrite(callback){
      if(typeof callback!=='function')throw new TypeError('A managed-write callback is required.');
      const lockApi=root.navigator&&root.navigator.locks;
      // Without Web Locks, restore/recovery is disabled; normal app writes remain available.
      if(!lockApi||typeof lockApi.request!=='function')return callback();
      return lockApi.request('luna-restore-operation-v1',{mode:'exclusive'},callback);
    }
    const live={
      async readSnapshot(){
        const profileRaw=localStorage.getItem(PROFILE_KEY);
        const episodesRaw=localStorage.getItem(EPISODES_KEY);
        const db=await openImageDb();
        try{
          const imageRows=await withStore(db,IMAGE_STORE,'readonly',store=>new Promise((resolve,reject)=>{
            const rows=[];const request=store.openCursor();
            request.onerror=()=>reject(request.error||new Error('Image cursor failed.'));
            request.onsuccess=()=>{const cursor=request.result;if(!cursor){resolve(rows);return;}rows.push(clone(cursor.value));cursor.continue();};
          }));
          return {profileRaw,episodesRaw,imageRows};
        }finally{db.close();}
      },
      async replaceImages(rows){
        const db=await openImageDb();
        try{return await withStore(db,IMAGE_STORE,'readwrite',store=>{
          store.clear();
          rows.forEach(row=>store.add({dataUrl:row.dataUrl,meta:clone(row.meta),createdAt:row.createdAt}));
        });}finally{db.close();}
      },
      async restoreImageSnapshot(rows){
        const db=await openImageDb();
        try{return await withStore(db,IMAGE_STORE,'readwrite',store=>{
          store.clear();
          rows.forEach(row=>store.put(clone(row)));
        });}finally{db.close();}
      },
      async writeProfileRaw(value){if(value===null)localStorage.removeItem(PROFILE_KEY);else localStorage.setItem(PROFILE_KEY,value);},
      async writeEpisodesRaw(value){if(value===null)localStorage.removeItem(EPISODES_KEY);else localStorage.setItem(EPISODES_KEY,value);}
    };
    const recovery={
      async saveSnapshot(snapshot){
        const db=await openRecoveryDb();
        try{return String(await withStore(db,'snapshots','readwrite',store=>requestResult(store.add(clone(snapshot)))));}
        finally{db.close();}
      },
      async readSnapshot(id){
        const db=await openRecoveryDb();
        try{return await withStore(db,'snapshots','readonly',store=>requestResult(store.get(Number(id))));}
        finally{db.close();}
      },
      async writeJournal(journal){
        const db=await openRecoveryDb();
        try{return await withStore(db,'journal','readwrite',store=>requestResult(store.put({key:JOURNAL_KEY,...clone(journal)})));}
        finally{db.close();}
      },
      async readJournal(){
        const db=await openRecoveryDb();
        try{return await withStore(db,'journal','readonly',store=>requestResult(store.get(JOURNAL_KEY)));}
        finally{db.close();}
      },
      async cleanup(snapshotId){
        const db=await openRecoveryDb();
        try{
          const tx=db.transaction(['snapshots','journal'],'readwrite');
          const done=transactionDone(tx);
          const snapshots=tx.objectStore('snapshots'),journalStore=tx.objectStore('journal');
          snapshots.delete(Number(snapshotId));
          const get=journalStore.get(JOURNAL_KEY);
          get.onsuccess=()=>{if(get.result&&String(get.result.snapshotId)===String(snapshotId))journalStore.delete(JOURNAL_KEY);};
          get.onerror=()=>{try{tx.abort();}catch(_){}};
          await done;
        }finally{db.close();}
      }
    };
    function utf8Bytes(value){
      const textValue=String(value==null?'':value);
      let bytes=0;
      for(let i=0;i<textValue.length;i++){
        const code=textValue.charCodeAt(i);
        if(code<0x80)bytes++;
        else if(code<0x800)bytes+=2;
        else if(code>=0xD800&&code<=0xDBFF&&i+1<textValue.length){
          const next=textValue.charCodeAt(i+1);
          if(next>=0xDC00&&next<=0xDFFF){bytes+=4;i++;}
          else bytes+=3;
        }else bytes+=3;
      }
      return bytes;
    }
    function jsonBytes(value){
      const encoded=JSON.stringify(value);
      return encoded===undefined?0:utf8Bytes(encoded);
    }
    function imageRowsBytes(rows,includeSourceId){
      return (rows||[]).reduce((total,row)=>{
        if(!row||typeof row!=='object')throw new Error('Image record is invalid during quota preflight.');
        return total+utf8Bytes(row.dataUrl||'')+jsonBytes(row.meta)+utf8Bytes(row.createdAt||'')+
          (includeSourceId?jsonBytes(row.sourceId):jsonBytes(row.id))+96;
      },0);
    }
    function snapshotBytes(snapshot){
      return utf8Bytes(snapshot.profileRaw||'')+utf8Bytes(snapshot.episodesRaw||'')+imageRowsBytes(snapshot.imageRows,false)+512;
    }
    function backupBytes(backup){
      const data=backup.data;
      return jsonBytes(data.characterProfile)+jsonBytes(data.episodes)+imageRowsBytes(data.images,true)+512;
    }
    const quota={
      async preflight({snapshot,backup}){
        const storageApi=root.navigator&&root.navigator.storage;
        if(!storageApi||typeof storageApi.estimate!=='function')throw new Error('Storage quota estimate is unavailable; restore is blocked before any write.');
        const estimate=await storageApi.estimate();
        if(!Number.isFinite(estimate.quota)||!Number.isFinite(estimate.usage))throw new Error('Browser returned no reliable storage quota; restore is blocked.');
        // Count image data URLs without JSON.stringify/UTF-8 allocating a second copy of the full image library.
        const snapshotSize=snapshotBytes(snapshot);
        const incomingSize=backupBytes(backup);
        const reserve=Math.ceil((snapshotSize+incomingSize)*1.35)+1024*1024;
        const free=Math.max(0,estimate.quota-estimate.usage);
        if(free<reserve)throw new Error('Insufficient estimated storage headroom. Required reserve: '+reserve+' bytes; available: '+free+' bytes.');
        return {requiredBytes:reserve,availableBytes:free,snapshotBytes:snapshotSize,incomingBytes:incomingSize};
      }
    };
    async function validateBackup(backup){
      if(!root.LunaBackupPreview||typeof root.LunaBackupPreview.inspectBackup!=='function')throw new Error('Backup validator is unavailable; restore is blocked.');
      await root.LunaBackupPreview.inspectBackup(backup);
    }
    return {lock,live,recovery,quota,validateBackup,withAppWrite,readStartupJournal:recovery.readJournal};
  }
  const api={create,openRecoveryDb,openImageDb};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root)root.LunaRestoreAdapter=api;
})(typeof window!=='undefined'?window:null);
