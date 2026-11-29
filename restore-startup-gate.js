(function(root){
  'use strict';
  function createOverlay(doc){
    const overlay=doc.createElement('div');
    overlay.id='luna-restore-startup-overlay';
    overlay.setAttribute('role','alertdialog');
    overlay.setAttribute('aria-modal','true');
    overlay.setAttribute('aria-labelledby','luna-restore-title');
    overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(22,17,27,.94);color:#fff;font:16px/1.6 system-ui,sans-serif;direction:rtl;pointer-events:auto';
    const panel=doc.createElement('section');
    panel.style.cssText='width:min(100%,520px);padding:24px;border:1px solid #806b86;border-radius:18px;background:#2a2230;box-shadow:0 18px 60px rgba(0,0,0,.4)';
    const title=doc.createElement('h2');
    title.id='luna-restore-title';
    title.textContent='بررسی ایمنی اطلاعات LUNA';
    title.style.cssText='margin:0 0 12px;font-size:1.2rem';
    const message=doc.createElement('p');
    message.id='luna-restore-message';
    message.textContent='در حال بررسی گزارش بازیابی و حفاظت از اطلاعات این مرورگر…';
    message.style.cssText='margin:0 0 16px;overflow-wrap:anywhere';
    const retry=doc.createElement('button');
    retry.type='button';
    retry.textContent='تلاش دوباره';
    retry.style.cssText='display:none;border:0;border-radius:10px;padding:10px 16px;background:#d8b7d2;color:#211a28;font:inherit;font-weight:800;cursor:pointer';
    panel.appendChild(title);panel.appendChild(message);panel.appendChild(retry);overlay.appendChild(panel);
    return {overlay,message,retry};
  }
  function domReady(doc){
    if(doc.readyState!=='loading')return Promise.resolve();
    return new Promise(resolve=>doc.addEventListener('DOMContentLoaded',resolve,{once:true}));
  }
  function start(target){
    const win=target||root;
    const doc=win&&win.document;
    if(!win||!doc||!doc.body||!doc.documentElement)return Promise.resolve({status:'skipped'});
    if(doc.getElementById('luna-restore-startup-overlay'))return Promise.resolve({status:'already-running'});
    const body=doc.body;
    body.inert=true;
    body.setAttribute('aria-busy','true');
    const ui=createOverlay(doc);
    doc.documentElement.appendChild(ui.overlay);
    let engine;
    try{
      if(!win.LunaRestoreEngine||!win.LunaRestoreAdapter)throw new Error('اجزای بازیابی بارگذاری نشده‌اند؛ صفحه برای حفاظت از اطلاعات قفل ماند.');
      engine=win.LunaRestoreEngine.create(win.LunaRestoreAdapter.create());
    }catch(error){
      ui.message.textContent=String(error&&error.message||error);
      ui.retry.style.display='inline-block';
      ui.retry.addEventListener('click',()=>win.location.reload());
      return Promise.resolve({status:'blocked',error});
    }
    let running=false;
    async function run(){
      if(running)return;
      running=true;ui.retry.disabled=true;ui.retry.style.display='none';
      ui.message.textContent='در حال بررسی گزارش بازیابی و حفاظت از اطلاعات این مرورگر…';
      try{
        let result;
        const lockApi=win.navigator&&win.navigator.locks;
        if(!lockApi||typeof lockApi.request!=='function'){
          const journal=await win.LunaRestoreAdapter.readStartupJournal();
          if(journal)throw new Error('این مرورگر قفل بین‌زبانه‌ای ندارد و گزارش بازیابی نیمه‌تمام وجود دارد؛ برای جلوگیری از نوشتن هم‌زمان، صفحه مسدود می‌ماند.');
          result={status:'ready',action:'none'};
        }else{
          result=await engine.recover();
        }
        if(!result||result.status!=='ready')throw new Error('وضعیت بازیابی قابل تأیید نیست؛ دسترسی به صفحه مسدود باقی می‌ماند.');
        if(result.action==='rolled-back'){
          ui.message.textContent='یک عملیات نیمه‌تمام شناسایی و اطلاعات قبلی با موفقیت بازگردانی شد. صفحه اکنون برای بارگذاری دوباره آماده می‌شود…';
          await domReady(doc);
          win.location.reload();
          return {status:'reload-required',action:result.action};
        }
        if(result.action!=='none'&&result.action!=='finalized-committed')throw new Error('نتیجه بازیابی ناشناخته است؛ صفحه مسدود باقی می‌ماند.');
        body.inert=false;body.removeAttribute('aria-busy');ui.overlay.remove();
        return result;
      }catch(error){
        ui.message.textContent='برای جلوگیری از آسیب به اطلاعات، صفحه قفل باقی ماند. علت: '+String(error&&error.message||error);
        ui.retry.disabled=false;ui.retry.style.display='inline-block';
        return {status:'blocked',error};
      }finally{running=false;}
    }
    ui.retry.addEventListener('click',run);
    return run();
  }
  const api={start};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root&&root.document&&root.document.body)root.LunaRestoreStartupReady=start(root);
})(typeof window!=='undefined'?window:null);
