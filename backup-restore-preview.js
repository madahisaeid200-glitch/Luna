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
  const preview=document.createElement('pre');
  preview.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;margin:8px 0 0';
  panel.appendChild(heading);panel.appendChild(explanation);panel.appendChild(input);panel.appendChild(status);panel.appendChild(preview);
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
  const api={canonical,inspectBackup};
  window.LunaBackupPreview=api;
  input.addEventListener('change',async()=>{
    preview.textContent='';
    const file=input.files&&input.files[0];
    if(!file){status.textContent='فایلی انتخاب نشده است.';return;}
    status.textContent='در حال خواندن و بررسی فایل…';
    try{
      const raw=await file.text();
      const backup=JSON.parse(raw);
      const result=await inspectBackup(backup);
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
})();