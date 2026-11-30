const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{execFile}=require('node:child_process'),{promisify}=require('node:util'),{_electron}=require('@playwright/test');
(async()=>{
 if(process.platform!=='win32')throw Error('Windows is required');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'xj-rename-upgrade-')),install=path.join(dir,'program'),run=promisify(execFile);
 const oldInstaller=path.resolve('upgrade-baseline/Xunjian-Wuhu-Setup-50.4.6-x64.exe'),nextInstaller=path.resolve('dist/Xunjian-Setup-'+require('../package.json').version+'-x64.exe');
 await run(oldInstaller,['/S','/CURRENTUSER','/D='+install],{timeout:120000});
 let app=await _electron.launch({executablePath:path.join(install,'巡检缺陷工具-芜湖.exe'),timeout:60000}),profile;
 const template=require('../tests/fixtures/imported-template-147.json');
 try{const page=await app.firstWindow();await page.waitForFunction(()=>!!window.XunjianDesktop);profile=await app.evaluate(({app})=>app.getPath('userData'));await fs.writeFile(path.join(profile,'rename-50.5.0-proof.json'),JSON.stringify({saved:'unchanged'}));await page.evaluate(t=>{localStorage.setItem('xunjian_rename_profile_proof','old-profile-50.4.6');localStorage.setItem('xunjian_defect_dict_wuhu_v1',JSON.stringify(t.defectDict));localStorage.setItem('xunjian_hidden_defects_wuhu_v1',JSON.stringify([]));localStorage.setItem('xunjian_critical_defects_wuhu_v1',JSON.stringify(t.criticalDefects));},template);await page.evaluate(()=>XunjianDesktop.prepareClose());}
 finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await app.close().catch(()=>{});}
 await run(nextInstaller,['/S','/CURRENTUSER','/D='+install],{timeout:120000});
 app=await _electron.launch({executablePath:path.join(install,'巡检缺陷工具.exe'),timeout:60000});
 try{
  const page=await app.firstWindow();await page.waitForFunction(()=>!!window.XunjianDesktop&&!!document.getElementById('namingApply'));
  assert.equal(await app.evaluate(({app})=>app.getName()),'巡检缺陷工具');assert.equal(await page.title(),'巡检缺陷工具');
  assert.equal(await fs.realpath(await app.evaluate(({app})=>app.getPath('userData'))),await fs.realpath(profile));
  assert.equal(await page.evaluate(()=>localStorage.getItem('xunjian_rename_profile_proof')),'old-profile-50.4.6');assert.deepEqual(JSON.parse(await fs.readFile(path.join(profile,'rename-50.5.0-proof.json'),'utf8')),{saved:'unchanged'});
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('xunjian_defect_dict_v2'))),template.defectDict);
  assert.equal(await page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('xunjian_defect_dict_v2'))).flat().length),147);
  assert.equal(await page.evaluate(()=>XunjianDesktop.naming.get().activeId),'legacy');
  assert.equal(await page.locator('#desktopExportReport,#btnPrev,#btnNext,#btnMoreTools,#btnFocus48').count(),0);
  console.log('Installed 50.4.6 -> 50.5.0: same default profile, retained localStorage/files, migrated all 147 custom labels, legacy naming default, generic application/window name verified');
 }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await app.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1});
