(function(){
  'use strict';
  const trigger=document.getElementById('downloadFullBackup');
  if(!trigger||!trigger.parentNode)return;
  const panel=document.createElement('section');
  panel.className='backup-restore-preview';
  panel.setAttribute('aria-labelledby','backupRestoreTitle');
  panel.style.cssText='margin:14px 0;padding:14px;border:1px solid rgba(160,130,160,.45);border-radius:14px;background:rgba(120,90,120,.06)';
  const heading=document.createElement('h3');
  heading.id='backupRestoreTitle';
  heading.textContent='بررسی فایل پشتیبان';
  const explanation=document.createElement('p');
  explanation.textContent='فایل JSON پشتیبان را انتخاب کن تا ساختار، تعداد داده‌ها و امضای SHA-256 بررسی شود. این مرحله فقط پیش‌نمایش است و هیچ اطلاعاتی را تغییر نمی‌دهد.';
  const input=document.createElement('input');
  input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label','انتخاب فایل پشتیبان LUNA');
  const status=document.createElement('p');
  status.setAttribute('role','status');status.textContent='هنوز فایلی انتخاب نشده است.';
  const compareButton=document.createElement('button');
  compareButton.type='button';compareButton.disabled=true;compareButton.textContent='مقایسه با اطلاعات فعلی این مرورگر';
  const preview=document.createElement('pre');
  preview.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;margin:8px 0 0';
  const planButton=document.createElement('button');
  planButton.type='button';planButton.disabled=true;planButton.textContent='پیش‌نمایش اثر بازیابی (بدون اجرا)';
  panel.appendChild(heading);panel.appendChild(explanation);panel.appendChild(input);panel.appendChild(status);panel.appendChild(compareButton);panel.appendChild(planButton);panel.appendChild(preview);
  trigger.parentNode.appendChild(panel);

  const PROFILE_FIELDS=['lunaName','lunaLook','lunaPersonality','leoName','leoLook','leoPersonality','style'];
  function canonical(value){
    if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
    if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
    return JSON.stringify(value);
  }
  function validateProfile(profile){
    if(profile===null)return;
    if(!profile||typeof profile!=='object'||Array.isArray(profile))throw new Error('ساختار پروفایل معتبر نیست.');
    const keys=Object.keys(profile);
    if(keys.length!==PROFILE_FIELDS.length||PROFILE_FIELDS.some(k=>!Object.prototype.hasOwnProperty.call(profile,k)))throw new Error('فیلدهای پروفایل با نسخه پشتیبان LUNA سازگار نیست.');
    for(const key of PROFILE_FIELDS)if(typeof profile[key]!=='string')throw new Error('مقدار یکی از فیلدهای پروفایل معتبر نیست: '+key);
  }
  function validateEpisodes(episodes){
    if(!Array.isArray(episodes))throw new Error('فهرست قسمت‌ها آرایه معتبر نیست.');
    for(let i=0;i<episodes.length;i++){
      const ep=episodes[i];
      if(!ep||typeof ep!=='object'||Array.isArray(ep))throw new Error('ساختار قسمت شماره '+(i+1)+' معتبر نیست.');
      const allowed=['id','en','fa','storyEn','storyFa'];
      if(Object.keys(ep).some(k=>!allowed.includes(k))||!['id','en','fa','storyEn','storyFa'].every(k=>Object.prototype.hasOwnProperty.call(ep,k)))throw new Error('فیلدهای قسمت شماره '+(i+1)+' با نسخه پشتیبان سازگار نیست.');
      if(!(typeof ep.id==='string'||typeof ep.id==='number')||typeof ep.en!=='string'||typeof ep.fa!=='string'||!Array.isArray(ep.storyEn)||!ep.storyEn.every(x=>typeof x==='string')||!Array.isArray(ep.storyFa)||!ep.storyFa.every(x=>typeof x==='string'))throw new Error('اطلاعات قسمت شماره '+(i+1)+' ناقص یا نامعتبر است.');
    }
  }
  function validateImages(images){
    if(!Array.isArray(images))throw new Error('کتابخانه تصاویر آرایه معتبر نیست.');
    for(let i=0;i<images.length;i++){
      const img=images[i];
      if(!img||typeof img!=='object'||Array.isArray(img))throw new Error('رکورد تصویر شماره '+(i+1)+' معتبر نیست.');
      const allowed=['dataUrl','meta','createdAt','sourceId'];
      if(Object.keys(img).some(k=>!allowed.includes(k))||typeof img.dataUrl!=='string'||!img.dataUrl.startsWith('data:image/')||!img.meta||typeof img.meta!=='object'||Array.isArray(img.meta)||typeof img.createdAt!=='string')throw new Error('محتوای تصویر شماره '+(i+1)+' ناقص یا نامعتبر است.');
      if(img.sourceId!==undefined&&!(typeof img.sourceId==='string'||typeof img.sourceId==='number'))throw new Error('شناسه منبع تصویر شماره '+(i+1)+' معتبر نیست.');
    }
  }
  function compareSnapshot(backup,current){
    const backupEpisodeIds=backup.data.episodes.map(x=>String(x.id));
    const currentEpisodeIds=current.episodes.map(x=>String(x.id));
    const backupSet=new Set(backupEpisodeIds),currentSet=new Set(currentEpisodeIds);
    const backupImageIds=backup.data.images.map(x=>x.sourceId).filter(x=>x!==undefined).map(String);
    const currentImageIds=new Set(current.imageIds.map(String));
    return {
      currentEpisodes:currentEpisodeIds.length,
      currentImages:current.imageCount,
      currentProfilePresent:current.profile!==null,
      profileDiffers:canonical(backup.data.characterProfile)!==canonical(current.profile),
      episodeIdsInBoth:[...backupSet].filter(x=>currentSet.has(x)),
      episodeIdsOnlyInBackup:[...backupSet].filter(x=>!currentSet.has(x)),
      episodeIdsOnlyInCurrent:[...currentSet].filter(x=>!backupSet.has(x)),
      duplicateCurrentEpisodeIds:[...new Set(currentEpisodeIds.filter((id,i)=>currentEpisodeIds.indexOf(id)!==i))],
      imageSourceIdsInBoth:[...new Set(backupImageIds.filter(id=>currentImageIds.has(id)))],
      backupImagesWithoutSourceId:backup.data.images.filter(x=>x.sourceId===undefined).length
    };
  }
  function readCurrentImages(){
    return new Promise((resolve,reject)=>{
      if(!('indexedDB' in window)){reject(new Error('IndexedDB در این مرورگر در دسترس نیست.'));return;}
      let req,absent=false,settled=false,dbRef=null,txRef=null;
      const imageIds=[];
      const finish=(error,value)=>{if(settled)return;settled=true;if(dbRef)dbRef.close();if(error)reject(error);else resolve(value);};
      try{req=indexedDB.open('luna-image-library',1);}catch(error){finish(error);return;}
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('images')){absent=true;req.transaction.abort();}};
      req.onerror=()=>{if(absent)finish(null,{imageCount:0,imageIds:[]});else finish(req.error||new Error('خواندن کتابخانه تصاویر ناموفق بود.'));};
      req.onblocked=()=>finish(new Error('کتابخانه تصاویر در تب دیگری قفل شده است.'));
      req.onsuccess=()=>{
        const db=req.result;dbRef=db;
        if(settled){db.close();return;}
        if(!db.objectStoreNames.contains('images')){finish(new Error('فروشگاه تصاویر پیدا نشد.'));return;}
        try{
          txRef=db.transaction('images','readonly');
          const store=txRef.objectStore('images');
          const cursorRequest=store.openCursor();
          let count=0;
          cursorRequest.onsuccess=()=>{
            const cursor=cursorRequest.result;
            if(!cursor){finish(null,{imageCount:count,imageIds});return;}
            count++;
            if(cursor.value&&cursor.value.id!==undefined)imageIds.push(cursor.value.id);
            cursor.continue();
          };
          cursorRequest.onerror=()=>finish(cursorRequest.error||new Error('خواندن شناسه تصاویر ناموفق بود.'));
          txRef.onabort=()=>finish(txRef.error||new Error('خواندن تصاویر لغو شد.'));
        }catch(error){finish(error);}
      };
    });
  }
  async function readCurrentState(){
    let profile=null,episodes;
    try{const raw=localStorage.getItem('lunaCharacterProfile');profile=raw===null?null:JSON.parse(raw);}catch(error){throw new Error('پروفایل فعلی قابل خواندن نیست: '+error.message);}
    try{const raw=localStorage.getItem('lunaEpisodes');const parsed=raw===null?null:JSON.parse(raw);episodes=parsed||[1,2,3].map(id=>({id}));}catch(error){throw new Error('فهرست قسمت‌های فعلی قابل خواندن نیست: '+error.message);}
    if(!Array.isArray(episodes))throw new Error('ساختار قسمت‌های فعلی معتبر نیست.');
    const images=await readCurrentImages();
    return {profile,episodes,imageCount:images.imageCount,imageIds:images.imageIds};
  }
  async function inspectBackup(backup){
    if(!backup||typeof backup!=='object'||Array.isArray(backup))throw new Error('ساختار فایل JSON معتبر نیست.');
    if(backup.format!=='luna-browser-backup'||backup.schemaVersion!==1)throw new Error('این فایل، نسخه پشتیبان پشتیبانی‌شده LUNA (نسخه ۱) نیست.');
    if(!backup.data||typeof backup.data!=='object'||Array.isArray(backup.data))throw new Error('بخش داده‌های پشتیبان وجود ندارد.');
    const dataKeys=Object.keys(backup.data);
    if(dataKeys.length!==3||!['characterProfile','episodes','images'].every(k=>dataKeys.includes(k)))throw new Error('ساختار داده‌های پشتیبان ناشناخته است.');
    validateProfile(backup.data.characterProfile);
    validateEpisodes(backup.data.episodes);
    validateImages(backup.data.images);
    if(!backup.integrity||backup.integrity.algorithm!=='SHA-256'||backup.integrity.canonicalization!=='recursive-sorted-object-keys-v1'||typeof backup.integrity.payloadDigest!=='string'||! /^[a-f0-9]{64}$/i.test(backup.integrity.payloadDigest))throw new Error('اطلاعات کنترل سلامت SHA-256 معتبر نیست.');
    if(!window.crypto||!crypto.subtle||!window.TextEncoder)throw new Error('قابلیت SHA-256 در این مرورگر در دسترس نیست.');
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(backup.data))))).map(x=>x.toString(16).padStart(2,'0')).join('');
    if(digest.toLowerCase()!==backup.integrity.payloadDigest.toLowerCase())throw new Error('امضای SHA-256 مطابقت ندارد؛ فایل تغییر کرده یا آسیب دیده است.');
    if(!backup.counts||backup.counts.episodes!==backup.data.episodes.length||backup.counts.images!==backup.data.images.length)throw new Error('تعداد قسمت‌ها یا تصاویر با محتوای فایل مطابقت ندارد.');
    const ids=backup.data.episodes.map(x=>String(x.id));
    const duplicates=ids.filter((id,index)=>ids.indexOf(id)!==index);
    const imageBytes=backup.data.images.reduce((sum,img)=>sum+img.dataUrl.length,0);
    return {episodes:ids.length,images:backup.data.images.length,hasProfile:backup.data.characterProfile!==null,duplicateEpisodeIds:[...new Set(duplicates)],imageBytes,createdAt:typeof backup.createdAt==='string'?backup.createdAt:'نامشخص',source:typeof backup.source?.origin==='string'?backup.source.origin:'نامشخص'};
  }
  function buildReplacePlan(backup,current){
    const episodeIds=backup.data.episodes.map(x=>String(x.id));
    const duplicateEpisodeIds=[...new Set(episodeIds.filter((id,index)=>episodeIds.indexOf(id)!==index))];
    const sourceIds=backup.data.images.filter(x=>x.sourceId!==undefined).map(x=>String(x.sourceId));
    const duplicateImageSourceIds=[...new Set(sourceIds.filter((id,index)=>sourceIds.indexOf(id)!==index))];
    const blockers=[];
    if(duplicateEpisodeIds.length)blockers.push('شناسه قسمت تکراری در فایل: '+duplicateEpisodeIds.join(', '));
    if(duplicateImageSourceIds.length)blockers.push('شناسه مبدأ تصویر تکراری در فایل: '+duplicateImageSourceIds.join(', '));
    return {
      mode:'replace-only',canProceed:blockers.length===0,blockers,
      current:{profilePresent:current.profile!==null,episodes:current.episodes.length,images:current.imageCount},
      incoming:{profilePresent:backup.data.characterProfile!==null,episodes:backup.data.episodes.length,images:backup.data.images.length},
      actions:{profile:backup.data.characterProfile===null?'clear':'replace',episodes:'replace-all',images:'replace-all'},
      imageIdPolicy:'new-auto-increment-keys',
      imagesWithoutSourceId:backup.data.images.filter(x=>x.sourceId===undefined).length,
      requirements:['verified-pre-restore-backup','quota-preflight','single-indexeddb-image-transaction','localstorage-compensation','durable-restore-journal','startup-recovery']
    };
  }
  const api={canonical,inspectBackup,compareSnapshot,readCurrentState,buildReplacePlan};
  window.LunaBackupPreview=api;
  let selectedBackup=null;
  input.addEventListener('change',async()=>{
    selectedBackup=null;compareButton.disabled=true;planButton.disabled=true;preview.textContent='';
    const file=input.files&&input.files[0];
    if(!file){status.textContent='فایلی انتخاب نشده است.';return;}
    if(Number(file.size)>30*1024*1024&&typeof window.confirm==='function'&&!window.confirm('حجم فایل بیش از ۳۰ مگابایت است. خواندن و بررسی آن ممکن است حافظه گوشی را مصرف کند. ادامه می‌دهی؟')){status.textContent='بررسی فایل بزرگ لغو شد؛ هیچ داده‌ای خوانده یا تغییر داده نشد.';return;}
    status.textContent='در حال خواندن و بررسی فایل…';
    try{
      const raw=await file.text();
      const backup=JSON.parse(raw);
      const result=await inspectBackup(backup);
      selectedBackup=backup;compareButton.disabled=false;planButton.disabled=false;
      const lines=[
        'اعتبار فایل: تأیید شد (SHA-256)',
        'تاریخ پشتیبان: '+result.createdAt,
        'مبدأ: '+result.source,
        'پروفایل شخصیت‌ها: '+(result.hasProfile?'وجود دارد':'خالی'),
        'تعداد قسمت‌ها: '+result.episodes,
        'تعداد تصاویر: '+result.images,
        'حجم تقریبی داده تصاویر: '+(result.imageBytes/1024/1024).toFixed(2)+' MB',
        'شناسه‌های تکراری قسمت در خود فایل: '+(result.duplicateEpisodeIds.length?result.duplicateEpisodeIds.join(', '):'ندارد'),
        '',
        'این فقط پیش‌نمایش است؛ هنوز هیچ داده‌ای بازیابی یا جایگزین نشده است.'
      ];
      preview.textContent=lines.join('\n');
      status.textContent='فایل سالم و قابل بررسی است. برای ایمنی، هنوز هیچ تغییری در پروژه انجام نشده.';
    }catch(error){
      status.textContent='بررسی فایل ناموفق بود: '+(error&&error.message?error.message:String(error));
    }
  });
  compareButton.addEventListener('click',async()=>{
    if(!selectedBackup)return;
    compareButton.disabled=true;status.textContent='در حال خواندن فقط-خواندنی اطلاعات فعلی مرورگر…';
    try{
      const current=await readCurrentState();
      const diff=compareSnapshot(selectedBackup,current);
      const lines=[
        'مقایسه فقط-خواندنی با مرورگر فعلی',
        'قسمت‌های فعلی ذخیره‌شده: '+diff.currentEpisodes,
        'تصاویر فعلی: '+diff.currentImages,
        'پروفایل فعلی: '+(diff.currentProfilePresent?'وجود دارد':'خالی'),
        'پروفایل با فایل متفاوت است: '+(diff.profileDiffers?'بله':'خیر'),
        'شناسه قسمت‌های مشترک: '+(diff.episodeIdsInBoth.join(', ')||'ندارد'),
        'شناسه‌های فقط در فایل: '+(diff.episodeIdsOnlyInBackup.join(', ')||'ندارد'),
        'شناسه‌های فقط در مرورگر: '+(diff.episodeIdsOnlyInCurrent.join(', ')||'ندارد'),
        'شناسه‌های تکراری در مرورگر: '+(diff.duplicateCurrentEpisodeIds.join(', ')||'ندارد'),
        'شناسه تصاویر مشترک با فایل: '+diff.imageSourceIdsInBoth.length,
        'تصاویر فایل بدون شناسه مبدأ: '+diff.backupImagesWithoutSourceId,
        '',
        'هیچ داده‌ای تغییر نکرده است؛ این گزارش اجازه یا اجرای بازیابی نیست.'
      ];
      preview.textContent+='\n\n'+lines.join('\n');
      status.textContent='مقایسه انجام شد؛ اطلاعات مرورگر فقط خوانده شد و تغییری نکرد.';
    }catch(error){status.textContent='مقایسه انجام نشد: '+(error&&error.message?error.message:String(error));}
    finally{compareButton.disabled=false;}
  });
  planButton.addEventListener('click',async()=>{
    if(!selectedBackup)return;
    planButton.disabled=true;status.textContent='در حال محاسبه پیش‌نمایش اثر بازیابی…';
    try{
      const current=await readCurrentState();
      const plan=buildReplacePlan(selectedBackup,current);
      const lines=[
        'پیش‌نمایش اثر بازیابی — حالت جایگزینی کامل',
        'پروفایل فعلی: '+(plan.current.profilePresent?'وجود دارد':'خالی')+' ← '+(plan.incoming.profilePresent?'جایگزین می‌شود':'پاک می‌شود'),
        'قسمت‌ها: '+plan.current.episodes+' فعلی ← '+plan.incoming.episodes+' ورودی (جایگزینی کامل)',
        'تصاویر: '+plan.current.images+' فعلی ← '+plan.incoming.images+' ورودی (جایگزینی کامل)',
        'شناسه تصاویر واردشده: کلیدهای جدید خودکار IndexedDB؛ شناسه‌های قدیمی دوباره استفاده نمی‌شوند.',
        'پیش‌نیازهای ایمنی: پشتیبان قبل از بازیابی، بررسی سهمیه، تراکنش اتمی تصاویر، جبران localStorage، دفتر ثبت پایدار و بازیابی پس از راه‌اندازی مجدد.',
        'وضعیت طرح: '+(plan.canProceed?'از نظر شناسه‌های تکراری مانعی شناسایی نشد':'مسدود؛ ابتدا موارد زیر باید اصلاح شوند.'),
        ...(plan.blockers.length?plan.blockers.map(x=>'مانع: '+x):[]),
        'این گزارش فقط محاسبه است؛ هیچ داده‌ای حذف، جایگزین یا بازیابی نشده است.'
      ];
      preview.textContent+='\\n\\n'+lines.join('\\n');
      status.textContent=plan.canProceed?'پیش‌نمایش اثر محاسبه شد؛ این مرحله هیچ تغییری در داده‌ها نمی‌دهد.':'طرح بازیابی به دلیل تعارض شناسه‌ها مسدود شد؛ داده‌ها تغییر نکردند.';
    }catch(error){status.textContent='پیش‌نمایش اثر ناموفق بود: '+(error&&error.message?error.message:String(error));}
    finally{planButton.disabled=false;}
  });
})();