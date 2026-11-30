(function(){
  'use strict';
  const N=window.NamingRules,api=window.XunjianDesktop.naming,$=id=>document.getElementById(id);
  let draft=api.get(),editing=draft.activeId;
  const section=document.createElement('section');section.className='settings-section settings-wide naming-settings';section.id='namingSettings';
  section.innerHTML=`<h3>目录与成果命名</h3>
    <p class="settings-help">换地区时选择或另存命名方案，无需修改程序。设置仅用于之后的识别和保存，不重命名已有成果。</p>
    <div class="naming-row"><label for="namingProfile">命名方案</label><select id="namingProfile"></select><button class="btn" type="button" id="namingClone">另存新方案</button><button class="btn" type="button" id="namingDelete">删除方案</button></div>
    <div class="naming-row"><label for="namingName">方案名称</label><input id="namingName" maxlength="80"><label for="namingInputMode">识别方式</label><select id="namingInputMode"><option value="legacy">旧版三级目录校验</option><option value="mapped">按下方字段读取</option></select></div>
    <p class="settings-help">层级从照片所在文件夹向上计数：第 1 层是照片文件夹，第 2 层是它的父文件夹。也可从原文件名分段读取或填写固定内容。</p>
    <div id="namingFields" class="naming-fields"></div>
    <div class="naming-row"><label for="namingPolePrefix">杆号前缀</label><input id="namingPolePrefix" maxlength="20" placeholder="不添加"><label for="namingPolePadding">杆号补零</label><select id="namingPolePadding"><option value="0">保留原样</option>${[1,2,3,4,5,6,7,8].map(n=>`<option value="${n}">${n} 位</option>`).join('')}</select></div>
    <div class="naming-row"><label for="namingInfrared">红外图识别</label><select id="namingInfrared"><option value="trailing">旧版：文件名末尾 T</option><option value="marker">相机标记：_T 或 _T_附加字符</option><option value="none">不按名称区分</option></select></div>
    <p class="settings-help">与原有“跳过红外”开关配合；可见光照片 _V_ 后有附加字符也可使用。加号杆号按文字保留，补零不会删除 +1、+2。</p>
    <label class="naming-label" for="namingTemplate">成果文件名格式（自动添加 .jpg）</label><input id="namingTemplate" maxlength="240" class="naming-template" spellcheck="false">
    <div id="namingTokens" class="naming-tokens" aria-label="插入命名字段"></div>
    <details class="naming-preview-settings"><summary>预览与测试路径</summary>
      <label class="naming-label" for="namingSample">照片完整路径（可粘贴 Windows 或 NAS 路径）</label><textarea id="namingSample" rows="2" spellcheck="false"></textarea>
      <button id="namingCurrent" type="button" class="btn">使用当前图片</button>
    </details>
    <div id="namingPreview" class="naming-preview" aria-live="polite"></div>
    <p id="namingManual" class="settings-help"></p>
    <p class="settings-help">三份成果保持同名，原图按源照片字节复制。当前图片手动填写的位置优先；需要新规则时，可在图片的位置信息中点“重新读取目录”。</p>
    <div class="naming-row naming-actions"><button id="namingApply" class="btn primary" type="button">保存并应用方案</button><button id="namingExport" class="btn" type="button">导出命名方案</button><button id="namingImport" class="btn" type="button">导入命名方案</button><input type="file" id="namingImportFile" accept=".json,application/json" hidden></div>
    <p id="namingStatus" class="settings-help" role="status"></p>`;
  $('settingsPanel').querySelector('.settings-grid').prepend(section);
  for(const key of ['line','branch','pole']){
    const row=document.createElement('div');row.className='naming-field';
    row.innerHTML=`<div class="naming-row"><label for="naming-${key}-source">${N.names[key]}来源</label><select id="naming-${key}-source"><option value="directory">目录</option><option value="filename">原文件名（不含扩展名）</option><option value="fixed">固定内容</option>${key==='branch'?'<option value="none">不使用主支线</option>':''}</select><label for="naming-${key}-depth">向上第几层</label><input id="naming-${key}-depth" type="number" min="1" max="12"><input id="naming-${key}-value" maxlength="160" placeholder="固定内容" aria-label="${N.names[key]}固定内容"></div>
      <details><summary>分段与文字处理</summary><div class="naming-extraction"><label>按分隔符拆分<input id="naming-${key}-delimiter" maxlength="20" placeholder="空白表示不拆分"></label><label>取第几段<input id="naming-${key}-segment" type="number" min="1" max="50"></label><label>去除开头文字<input id="naming-${key}-trimPrefix" maxlength="80"></label><label>去除结尾文字<input id="naming-${key}-trimSuffix" maxlength="80"></label><label class="naming-check"><input id="naming-${key}-stripRemark" type="checkbox">去除末尾括号备注</label></div></details>`;
    $('namingFields').append(row);
  }
  for(const name of Object.values(N.names)){
    const button=document.createElement('button');button.type='button';button.className='btn';button.textContent='{'+name+'}';
    button.addEventListener('click',()=>{const el=$('namingTemplate'),start=el.selectionStart,end=el.selectionEnd;el.setRangeText(button.textContent,start,end,'end');el.focus();preview();});$('namingTokens').append(button);
  }
  function status(message,error=false){$('namingStatus').textContent=message;$('namingStatus').classList.toggle('naming-error',error);}
  function profile(){return draft.profiles.find(p=>p.id===editing);}
  function read(){
    const p=N.clone(profile());p.name=$('namingName').value;p.inputMode=$('namingInputMode').value;p.template=$('namingTemplate').value;p.infrared=$('namingInfrared').value;
    p.pole={prefix:$('namingPolePrefix').value,padding:Number($('namingPolePadding').value)};
    for(const key of ['line','branch','pole']){const f=p.fields[key];for(const attr of ['source','depth','value','delimiter','segment','trimPrefix','trimSuffix','stripRemark']){const el=$('naming-'+key+'-'+attr);f[attr]=attr==='stripRemark'?el.checked:['depth','segment'].includes(attr)?Number(el.value):el.value;}}
    return p;
  }
  function capture(){draft.profiles=draft.profiles.map(p=>p.id===editing?read():p);}
  function render(){
    const p=profile();$('namingProfile').replaceChildren();
    for(const item of draft.profiles){const option=document.createElement('option');option.value=item.id;option.textContent=item.name+(item.id===api.get().activeId?'（当前使用）':'');$('namingProfile').append(option);}
    $('namingProfile').value=editing;$('namingName').value=p.name;$('namingInputMode').value=p.inputMode;$('namingTemplate').value=p.template;$('namingInfrared').value=p.infrared;$('namingPolePrefix').value=p.pole.prefix;$('namingPolePadding').value=String(p.pole.padding);
    for(const key of ['line','branch','pole'])for(const [attr,value]of Object.entries(p.fields[key])){const el=$('naming-'+key+'-'+attr);if(attr==='stripRemark')el.checked=value;else el.value=value;}
    $('namingDelete').disabled=draft.profiles.length===1;preview();
  }
  function controls(){for(const key of ['line','branch','pole']){const source=$('naming-'+key+'-source').value;$('naming-'+key+'-depth').disabled=source!=='directory';$('naming-'+key+'-value').disabled=source!=='fixed';}}
  function sample(){const s=api.sample();$('namingSample').value=N.pathParts(s.path,s.root).join('/');preview();}
  function preview(){
    controls();const target=$('namingPreview');target.replaceChildren();
    try{
      const p=N.validateProfile(read()),input=$('namingSample').value.trim(),location=N.parseLocation(p,input,''),s=api.sample(),rule=s.rule||{component:'绝缘子',description:'破损',severity:'一般'},name=N.format(p,location,rule,input.split(/[\\/]/).pop());
      const fields=document.createElement('p');fields.textContent='线路：'+(location.line||'未识别')+'　主支线：'+(location.branch||'不使用／未识别')+'　杆号：'+(location.pole||'未识别');target.append(fields);
      const note=document.createElement('p');note.textContent=s.rule?'采用当前选中的缺陷规则':'预览示例标签：绝缘子／破损／一般（保存时使用实际选中的标签）';target.append(note);
      for(const dir of ['大图','小图','原图']){const row=document.createElement('div');row.textContent=dir+' / '+name;target.append(row);}target.classList.remove('naming-error');
    }catch(e){target.textContent='预览：'+e.message;target.classList.add('naming-error');}
    $('namingManual').textContent=api.sample().location?'当前图片有手动位置，实际保存沿用该位置；以上为路径解析预览。':'';
  }
  section.addEventListener('input',event=>{
    if(event.target.closest('#namingFields'))$('namingInputMode').value='mapped';
    if(event.target.id!=='namingImportFile'){status('修改尚未应用；确认预览后点击“保存并应用方案”。');preview();}
  });
  $('namingProfile').addEventListener('change',()=>{capture();editing=$('namingProfile').value;render();status('已切换编辑方案，点击“保存并应用方案”后生效。');});
  $('namingClone').addEventListener('click',()=>{
    if(draft.profiles.length>=20){status('最多保存 20 个方案，请先删除不再使用的方案。',true);return;}
    capture();const p=N.clone(profile());p.id='custom-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);p.name=p.name.slice(0,72)+' 副本';draft.profiles.push(p);editing=p.id;render();$('namingName').focus();$('namingName').select();status('新方案待保存，可先修改名称和格式。');
  });
  $('namingDelete').addEventListener('click',()=>{if(draft.profiles.length<2)return;draft.profiles=draft.profiles.filter(p=>p.id!==editing);editing=draft.profiles[0].id;draft.activeId=editing;render();status('删除待保存；点击“保存并应用方案”后生效。');});
  $('namingCurrent').addEventListener('click',sample);
  $('namingApply').addEventListener('click',async()=>{
    const button=$('namingApply');button.disabled=true;
    try{capture();draft.activeId=editing;const next=N.validateStore(draft);draft=await api.apply(next);editing=draft.activeId;render();status('已保存并应用：'+profile().name+'。重新启动后继续使用此方案。');}
    catch(e){status('未应用：'+e.message,true);}finally{button.disabled=false;}
  });
  $('namingExport').addEventListener('click',()=>{
    try{capture();const data=N.validateStore({...draft,activeId:editing}),blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='巡检命名方案.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status('已导出全部命名方案。缺陷标签模板仍在原有“规则与模板”中单独管理。');}catch(e){status('无法导出：'+e.message,true);}
  });
  $('namingImport').addEventListener('click',()=>$('namingImportFile').click());
  $('namingImportFile').addEventListener('change',async event=>{
    try{const file=event.target.files[0];if(!file)return;if(file.size>1024*1024)throw Error('命名方案文件不能超过 1 MB');const next=N.validateStore(JSON.parse(await file.text()));draft=next;editing=draft.activeId;render();status('已读取方案文件，检查预览后点击“保存并应用方案”。');}catch(e){status('导入失败，当前方案保持不变：'+e.message,true);}finally{event.target.value='';}
  });
  render();sample();
})();
