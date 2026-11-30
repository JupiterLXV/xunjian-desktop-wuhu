(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./inspection-core.js'));
  else root.NamingRules=factory(root.InspectionCore);
})(typeof globalThis!=='undefined'?globalThis:this,function(core){
  'use strict';
  const KEY='xunjian_naming_profiles_v1',VERSION=1;
  const names={line:'线路',branch:'主支线',pole:'杆号',component:'部件',description:'缺陷',severity:'等级',original:'原文件名'};
  const aliases=Object.fromEntries(Object.entries(names).flatMap(([k,v])=>[[k,k],[v,k]]));
  const illegal=/[\\/:*?"<>|\x00-\x1f]/;
  const clone=v=>JSON.parse(JSON.stringify(v));
  const field=(depth)=>({source:'directory',depth,value:'',delimiter:'',segment:1,trimPrefix:'',trimSuffix:'',stripRemark:false});
  function presets(){return [
    {id:'legacy',name:'原有规则：线路／主支线／杆号',inputMode:'legacy',fields:{line:field(3),branch:field(2),pole:field(1)},pole:{prefix:'',padding:0},infrared:'trailing',template:'{线路}-{主支线}-{杆号}-{部件}-{缺陷}-{等级}'},
    {id:'line-pole',name:'线路／数字杆号（无主支线）',inputMode:'mapped',fields:{line:field(2),branch:{...field(1),source:'none'},pole:field(1)},pole:{prefix:'',padding:0},infrared:'marker',template:'{线路}-{杆号}-{部件}-{缺陷}-{等级}'}
  ];}
  function tokens(template){
    const result=[];String(template).replace(/\{([^{}]+)\}/g,(_whole,key)=>{if(!aliases[key])throw Error('未知命名字段：{'+key+'}');result.push(aliases[key]);return '';});
    if(/[{}]/.test(String(template).replace(/\{[^{}]+\}/g,'')))throw Error('命名字段的花括号不完整');
    if(!result.length)throw Error('成果格式至少需要一个字段');
    if(illegal.test(String(template).replace(/\{[^{}]+\}/g,'')))throw Error('成果格式不能包含 Windows 文件名禁用字符');
    return result;
  }
  function text(value,label,max=160){if(typeof value!=='string'||value.length>max)throw Error(label+'格式无效');return value;}
  function validateProfile(raw){
    if(!raw||typeof raw!=='object')throw Error('命名方案格式无效');
    const p={id:text(raw.id,'方案标识',80),name:text(raw.name,'方案名称',80).trim(),inputMode:raw.inputMode,fields:{},pole:{},infrared:raw.infrared,template:text(raw.template,'成果格式',240).trim().replace(/\.jpe?g$/i,'')};
    if(!p.id||!p.name||!['legacy','mapped'].includes(p.inputMode)||!['trailing','marker','none'].includes(p.infrared))throw Error('命名方案设置无效');
    for(const key of ['line','branch','pole']){
      const f=raw.fields?.[key];if(!f||!['directory','filename','fixed','none'].includes(f.source)||(key!=='branch'&&f.source==='none'))throw Error(names[key]+'来源无效');
      if(!Number.isInteger(f.depth)||f.depth<1||f.depth>12||!Number.isInteger(f.segment)||f.segment<1||f.segment>50)throw Error('目录层级或分段位置无效');
      p.fields[key]={source:f.source,depth:f.depth,value:text(f.value,'固定内容'),delimiter:text(f.delimiter,'分隔符',20),segment:f.segment,trimPrefix:text(f.trimPrefix,'去除前缀',80),trimSuffix:text(f.trimSuffix,'去除后缀',80),stripRemark:!!f.stripRemark};
      if(f.source==='fixed'&&(!f.value.trim()||illegal.test(f.value)))throw Error(names[key]+'的固定内容无效');
    }
    const pole=raw.pole;if(!pole||!Number.isInteger(pole.padding)||pole.padding<0||pole.padding>8)throw Error('杆号补零位数无效');
    p.pole={prefix:text(pole.prefix,'杆号前缀',20),padding:pole.padding};if(illegal.test(p.pole.prefix))throw Error('杆号前缀含禁用字符');
    const used=tokens(p.template);if(p.inputMode==='mapped'&&p.fields.branch.source==='none'&&used.includes('branch'))throw Error('主支线设为不使用时，请从成果格式中移除 {主支线}');
    return p;
  }
  function validateStore(raw){
    if(!raw||raw.version!==VERSION||!Array.isArray(raw.profiles)||!raw.profiles.length||raw.profiles.length>20)throw Error('命名方案文件无效（最多 20 个方案）');
    const profiles=raw.profiles.map(validateProfile),ids=new Set(profiles.map(p=>p.id));
    if(ids.size!==profiles.length||!ids.has(raw.activeId))throw Error('命名方案标识重复或缺少当前方案');
    return {version:VERSION,activeId:raw.activeId,profiles};
  }
  function defaults(){return {version:VERSION,activeId:'legacy',profiles:presets()};}
  function load(storage){try{const raw=storage.getItem(KEY);return raw?{store:validateStore(JSON.parse(raw)),error:null}:{store:defaults(),error:null};}catch(e){return {store:defaults(),error:'已保留原设置，命名配置无法读取：'+e.message};}}
  function pathParts(filePath,rootPath){
    const split=p=>String(p||'').replace(/\\/g,'/').split('/').filter(Boolean);
    return /^(?:[A-Za-z]:[\\/]|[\\/])/.test(String(filePath||''))?split(filePath):split(rootPath).concat(split(filePath));
  }
  function extract(f,dirs,stem){
    let value=f.source==='directory'?(dirs.at(-f.depth)||''):f.source==='filename'?stem:f.source==='fixed'?f.value:'';
    if(f.delimiter)value=value.split(f.delimiter)[f.segment-1]||'';
    value=value.trim();
    if(f.trimPrefix&&value.startsWith(f.trimPrefix))value=value.slice(f.trimPrefix.length);
    if(f.trimSuffix&&value.endsWith(f.trimSuffix))value=value.slice(0,-f.trimSuffix.length);
    if(f.stripRemark)value=value.replace(/\s*[（(][^（）()]*[）)]\s*$/,'');
    return value.trim();
  }
  function parseLocation(profile,filePath,rootPath){
    let location;
    if(profile.inputMode==='legacy')location=core.parseLocation(filePath,rootPath);
    else{
      const dirs=pathParts(filePath,rootPath),stem=(dirs.pop()||'').replace(/\.[^.]+$/,'');
      location=Object.fromEntries(['line','branch','pole'].map(k=>[k,extract(profile.fields[k],dirs,stem)]));
      location.valid=!!location.line&&!!location.pole;
    }
    let pole=location.pole;
    if(pole){
      if(profile.pole.padding)pole=pole.replace(/^(#?)(\d+)(.*)$/,(_m,hash,num,tail)=>hash+num.padStart(profile.pole.padding,'0')+tail);
      if(profile.pole.prefix&&!pole.startsWith(profile.pole.prefix))pole=profile.pole.prefix+pole;
    }
    return {...location,pole};
  }
  function values(location,rule,original){return {...location,component:rule?.component||'',description:rule?.description||'',severity:rule?.severity||'',original:String(original||'').replace(/\.[^.]+$/,'')};}
  function validFilename(name){
    if(!name||illegal.test(name)||/[. ]$/.test(name)||/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(name)||name.length>240)throw Error('成果文件名无效、过长或包含 Windows 保留名称');
    return name;
  }
  function format(profile,location,rule,original,preview=false){
    const v=values(location,rule,original);
    const name=profile.template.replace(/\{([^{}]+)\}/g,(_match,key)=>{
      const k=aliases[key];if(!k)throw Error('未知命名字段：{'+key+'}');
      const value=v[k];if(typeof value!=='string'||!value){if(preview)return '[待确认'+names[k]+']';throw Error('请确认'+names[k]+'后再保存');}
      if(!preview&&(illegal.test(value)||/[. ]$/.test(value)))throw Error(names[k]+'包含文件名禁用字符或结尾空格、句点');
      return value;
    })+'.jpg';
    return preview?name:validFilename(name);
  }
  function locationComplete(profile,location){return tokens(profile.template).filter(k=>['line','branch','pole'].includes(k)).every(k=>!!location[k]);}
  function isInfrared(profile,name){const stem=String(name||'').replace(/\.[^.]+$/,'');return profile.infrared==='none'?false:profile.infrared==='marker'?stem.match(/(?:^|_)([TV])(?:_|$)/i)?.[1].toUpperCase()==='T':/T$/.test(stem);}
  return {KEY,VERSION,names,clone,presets,defaults,validateProfile,validateStore,load,tokens,pathParts,parseLocation,format,locationComplete,validFilename,isInfrared};
});
