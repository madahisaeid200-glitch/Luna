'use strict';
const assert=require('node:assert/strict');
const gate=require('../restore-startup-gate.js');

class Element{
  constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.listeners={};this.style={};this.disabled=false;this.parentNode=null;this.textContent='';}
  setAttribute(k,v){this.attributes[k]=String(v);}
  removeAttribute(k){delete this.attributes[k];}
  appendChild(child){child.parentNode=this;this.children.push(child);return child;}
  addEventListener(type,fn){this.listeners[type]=fn;}
  remove(){if(!this.parentNode)return;const p=this.parentNode;p.children=p.children.filter(x=>x!==this);this.parentNode=null;}
}
function fixture(recover,options={}){
  const body=new Element('body'),html=new Element('html');
  const doc={body,documentElement:html,readyState:'complete',createElement:tag=>new Element(tag),getElementById(id){
    const walk=node=>{if(node.id===id)return node;for(const child of node.children){const found=walk(child);if(found)return found;}return null;};
    return walk(html);
  }};
  let reloads=0,calls=0;
  const win={document:doc,location:{reload(){reloads++;}},navigator:options.noLocks?{}:{locks:{request(_name,_opts,callback){return callback();}}},LunaRestoreAdapter:{create(){return {}},async readStartupJournal(){return options.journal||null;}},LunaRestoreEngine:{create(){return {async recover(){calls++;return recover(calls);}}}}};
  return {win,body,html,get reloads(){return reloads;},get calls(){return calls;}};
}
const fs=require('node:fs');
for(const page of ['index.html','producer.html']){
  const html=fs.readFileSync(require('node:path').join(__dirname,'..',page),'utf8');
  const bodyStart=html.indexOf('<body>');
  const engineTag=html.indexOf('<script src="restore-engine-core.js"></script>',bodyStart);
  const adapterTag=html.indexOf('<script src="restore-browser-adapter.js"></script>',bodyStart);
  const gateTag=html.indexOf('<script src="restore-startup-gate.js"></script>',bodyStart);
  const firstInline=html.indexOf('<script>',gateTag+1);
  const inlineScripts=[...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)].map(match=>match[1]);
  assert.ok(bodyStart>=0&&engineTag>bodyStart&&adapterTag>engineTag&&gateTag>adapterTag&&firstInline>gateTag,page+' must load recovery scripts before app code');
  assert.equal(inlineScripts.length,page==='producer.html'?2:1,page+' must keep app initialization in ordered gated scripts');
  inlineScripts.forEach((appScript,index)=>{
    assert.match(appScript,/await window\.LunaRestoreStartupReady/,page+' script '+(index+1)+' must await recovery before executing');
    assert.match(appScript,/status !== 'ready'/,page+' script '+(index+1)+' must fail closed when startup recovery is not ready');
  });
}
const producerSource=fs.readFileSync(require('node:path').join(__dirname,'..','producer.html'),'utf8');
const dashboardSource=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
assert.match(producerSource,/withAppWrite\(\(\)=>localStorage\.setItem\('lunaCharacterProfile'/,'Character profile saves must acquire the shared restore lock');
assert.match(producerSource,/withAppWrite\(\(\)=>localStorage\.removeItem\('lunaCharacterProfile'/,'Character profile resets must acquire the shared restore lock');
assert.match(producerSource,/withAppWrite\(\(\)=>\{let arr;[\s\S]*?localStorage\.setItem\('lunaEpisodes'/,'Producer episode saves must acquire the shared restore lock');
assert.match(producerSource,/withAppWrite\(async\(\)=>\{const db=await openLunaImageDb\(\)/,'Image-library writes must acquire the shared restore lock');
assert.match(dashboardSource,/withAppWrite\(\(\)=>\{let current;[\s\S]*?localStorage\.setItem\('lunaEpisodes'/,'Dashboard episode saves must acquire the shared restore lock');
assert.match(dashboardSource,/withAppWrite\(\(\)=>localStorage\.removeItem\('lunaEpisodes'/,'Dashboard episode resets must acquire the shared restore lock');
(async()=>{
  {
    const f=fixture(()=>({status:'ready',action:'none'}));
    const result=await gate.start(f.win);
    assert.deepEqual(result,{status:'ready',action:'none'});
    assert.equal(f.body.inert,false);
    assert.equal(f.body.attributes['aria-busy'],undefined);
    assert.equal(f.html.children.length,0);
  }
  {
    const f=fixture(()=>({status:'ready',action:'finalized-committed'}));
    const result=await gate.start(f.win);
    assert.equal(result.action,'finalized-committed');
    assert.equal(f.body.inert,false);
  }
  {
    const f=fixture(()=>({status:'ready',action:'rolled-back'}));
    const result=await gate.start(f.win);
    assert.equal(result.status,'reload-required');
    assert.equal(f.reloads,1);
    assert.equal(f.body.inert,true,'The page must remain inert until it reloads after rollback');
    assert.equal(f.html.children.length,1);
  }
  {
    const f=fixture((n)=>n===1?Promise.reject(new Error('journal unavailable')):({status:'ready',action:'none'}));
    const result=await gate.start(f.win);
    assert.equal(result.status,'blocked');
    assert.equal(f.body.inert,true);
    const overlay=f.html.children[0];
    const retry=overlay.children[0].children[2];
    assert.equal(retry.style.display,'inline-block');
    await retry.listeners.click();
    await new Promise(resolve=>setTimeout(resolve,0));
    assert.equal(f.calls,2);
    assert.equal(f.body.inert,false,'Successful retry must release the page');
  }
  {
    const f=fixture(()=>({status:'ready',action:'none'}),{noLocks:true});
    const result=await gate.start(f.win);
    assert.deepEqual(result,{status:'ready',action:'none'});
    assert.equal(f.calls,0,'Clean startup without Web Locks must not attempt an unlocked recovery');
    assert.equal(f.body.inert,false);
  }
  {
    const f=fixture(()=>({status:'ready',action:'none'}),{noLocks:true,journal:{state:'applying',snapshotId:'1'}});
    const result=await gate.start(f.win);
    assert.equal(result.status,'blocked','Pending journal without Web Locks must remain fail-closed');
    assert.equal(f.body.inert,true);
  }
  console.log('RESTORE_STARTUP_GATE: PASS (ready, committed, rollback/reload, fail-closed and retry)');
})().catch(error=>{console.error('RESTORE_STARTUP_GATE_FAILED:',error);process.exitCode=1;});
