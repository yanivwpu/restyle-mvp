import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('app-first merchant registration, pending approval, in-app signing and protected inventory', {timeout:30000},async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'shukchic-app-onboarding-'));
 const child=spawn(process.execPath,['server.mjs'],{cwd:root,env:{...process.env,PORT:'0',DATA_DIR:temp,NODE_ENV:'test',ADMIN_PASSWORD:'merchant-test-admin-password',SESSION_SECRET:'x'.repeat(40),RESEND_API_KEY:'',EMAIL_FROM:'',ADMIN_NOTIFY_EMAIL:'',PUBLIC_BASE_URL:'http://localhost'},stdio:['ignore','pipe','pipe']});
 let stderr='';
 child.stderr.on('data',d=>stderr+=d.toString());
 try{
  const port=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Startup timeout '+stderr.slice(0,500))),9000);child.once('exit',code=>{clearTimeout(timer);reject(Error('Exit '+code+': '+stderr.slice(0,500)));});child.stdout.on('data',data=>{const m=data.toString().match(/SHUKCHIC MVP listening on (\d+)/);if(m){clearTimeout(timer);resolve(Number(m[1]));}});});
  const base='http://127.0.0.1:'+port;
  const req=(method,p,data,cookie='')=>fetch(base+p,{method,headers:{...(data?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},...(data?{body:JSON.stringify(data)}:{})});
  const post=(p,data,cookie='')=>req('POST',p,data,cookie),get=(p,cookie='')=>req('GET',p,null,cookie);
  const homepage=await (await get('/')).text();
  const partners=await (await get('/partners')).text();
  const merchant=await (await get('/merchant?start=1')).text();
  const worker=await get('/merchant-sw.js'),manifest=await get('/merchant/manifest.webmanifest');
  assert.match(homepage,/Get the Merchant App/);
  assert.match(partners,/Install Merchant App/);
  assert.doesNotMatch(partners,/id="partnerApplyForm"/);
  assert.match(merchant,/id="merchantRegisterForm"/);
  assert.match(merchant,/id="merchantPendingAgreementForm"/);
  assert.equal(worker.status,200);assert.match(await worker.text(),/do not cache authenticated/);
  assert.equal((await manifest.json()).start_url,'/merchant?start=1');
  for(const pixels of [192,512]){
   const icon=await get('/assets/merchant-icon-'+pixels+'.png');
   assert.equal(icon.status,200,'PWA app icon must be publicly served');
   assert.ok((icon.headers.get('content-type')||'').includes('image/png'));
   const bytes=Buffer.from(await icon.arrayBuffer());
   assert.equal(bytes.readUInt32BE(16),pixels);
   assert.equal(bytes.readUInt32BE(20),pixels);
  }
  assert.doesNotThrow(()=>new Function(read('public/assets/merchant-app.js')));
  const signup={business:'App Boutique',contact:'Boutique Owner',email:'appboutique@example.org',phone:'9540001111',
   street:'123 Boutique Ave',city:'Orlando',state:'FL',postalCode:'32801',description:'Designer vintage apparel',
   password:'a-test-app-password-12',confirmBusinessInventory:true};
  const registered=await post('/api/merchant/register',signup);
  assert.equal(registered.status,201,await registered.text().catch(()=>'')); 
  const pendingCookie=(registered.headers.get('set-cookie')||'').split(';')[0];
  assert.ok(pendingCookie.startsWith('shukchic_applicant='));
  const pending=(await (await get('/api/merchant/session',pendingCookie)).json()).onboarding;
  assert.equal(pending.status,'APPLIED');assert.equal(pending.agreementText,undefined);
  assert.equal((await get('/api/merchant/items',pendingCookie)).status,401);
  assert.equal((await post('/api/merchant/onboarding/activate',{signature:'Boutique Owner',accept:true,confirmBusinessInventory:true},pendingCookie)).status,403);
  assert.equal((await post('/api/merchant/register',signup)).status,409);
  const invalid=(await post('/api/merchant/login',{email:signup.email,password:'wrong-password'}));assert.equal(invalid.status,401);
  const pendingLogin=await post('/api/merchant/login',{email:signup.email,password:signup.password});
  assert.equal(pendingLogin.status,200);
  const renewedCookie=(pendingLogin.headers.get('set-cookie')||'').split(';')[0];
  assert.equal((await (await get('/api/merchant/session',renewedCookie)).json()).onboarding.status,'APPLIED');
  const admin=await post('/api/admin/login',{password:'merchant-test-admin-password'});
  const staffCookie=(admin.headers.get('set-cookie')||'').split(';')[0];assert.equal(admin.status,200);
  const adminData=(await (await get('/api/admin/partners',staffCookie)).json());
  const application=adminData.applications.find(a=>a.email===signup.email);
  assert.equal(application.ship_street,'123 Boutique Ave');
  assert.equal(adminData.standardAgreement.approved,false,'one-time template approval starts off');
  assert.equal((await get('/api/admin/partners/'+application.id+'/agreement-preview')).status,401);
  const preview=(await (await get('/api/admin/partners/'+application.id+'/agreement-preview',staffCookie)).json());
  assert.match(preview.agreementText,/App Boutique/);
  assert.match(preview.agreementText,/Boutique Owner/);
  assert.match(preview.agreementText,/123 Boutique Ave, Orlando, FL 32801/);
  assert.match(preview.agreementText,/appboutique@example.org/);
  assert.match(preview.agreementText,/60%/);
  assert.match(preview.agreementText,/70%/);
  assert.match(preview.agreementText,/80%/);
  assert.doesNotMatch(preview.agreementText,/\\{\\{[A-Z]+\\}\\}/);
  assert.equal((await post('/api/admin/partners/'+application.id+'/invite',{},staffCookie)).status,409,'No merchant agreement can be sent before one-time legal approval');
  assert.equal((await post('/api/admin/partners/standard-agreement/activate',{templateHash:adminData.standardAgreement.templateHash,reviewedTerms:false},staffCookie)).status,400);
  assert.equal((await post('/api/admin/partners/standard-agreement/activate',{templateHash:'fake',reviewedTerms:true},staffCookie)).status,400);
  assert.equal((await post('/api/admin/partners/standard-agreement/activate',{templateHash:adminData.standardAgreement.templateHash,reviewedTerms:true})).status,401);
  assert.equal((await post('/api/admin/partners/standard-agreement/activate',{templateHash:adminData.standardAgreement.templateHash,reviewedTerms:true},staffCookie)).status,200);
  const activated=(await (await get('/api/admin/partners',staffCookie)).json()).standardAgreement;
  assert.equal(activated.approved,true);
  assert.equal((await post('/api/admin/partners/'+application.id+'/invite',{commissionPercent:25,agreementText:'custom'},staffCookie)).status,400,'App-registered agreements cannot be overridden by manual terms');
  const approve=await post('/api/admin/partners/'+application.id+'/invite',{},staffCookie);
  assert.equal(approve.status,200);
  const approval=await approve.json();
  assert.equal(approval.inAppOnboarding,true);
  assert.equal(approval.commissionScheme,'STANDARD_TIERED_V1');
  assert.match(approval.agreementHash,/^[a-f0-9]{64}$/);
  assert.equal(approval.inviteUrl,undefined,'App-first merchants should not be sent back through invitation links');
  const reviewed=(await (await get('/api/merchant/session',pendingCookie)).json()).onboarding;
  assert.equal(reviewed.status,'INVITED');assert.equal(reviewed.readyToSign,true);
  assert.equal(reviewed.commissionScheme,'STANDARD_TIERED_V1');
  assert.equal(reviewed.agreementText,preview.agreementText);
  assert.match(reviewed.agreementText,/123 Boutique Ave/);
  assert.equal((await get('/api/merchant/items',pendingCookie)).status,401);
  const signed=await post('/api/merchant/onboarding/activate',{signature:'Boutique Owner',accept:true,confirmBusinessInventory:true},pendingCookie);
  assert.equal(signed.status,200);
  const liveCookie=(signed.headers.get('set-cookie')||'').split(';')[0];
  assert.ok(liveCookie.startsWith('shukchic_merchant='));
  const live=(await (await get('/api/merchant/session',liveCookie)).json());
  assert.equal(live.authenticated,true);assert.equal(live.merchant.business,'App Boutique');
  assert.equal(live.merchant.storeReady,true);
  assert.equal(live.merchant.commissionScheme,'STANDARD_TIERED_V1');
  const signedAgreement=(await (await get('/api/merchant/agreement',liveCookie)).json()).agreement;
  assert.equal(signedAgreement.agreement_sha,approval.agreementHash);
  assert.match(signedAgreement.agreement_text,/123 Boutique Ave/);
  assert.equal(signedAgreement.signature,'Boutique Owner');
  const merchantItems=(await (await get('/api/merchant/items',liveCookie)).json());
  assert.equal(merchantItems.commissionScheme,'STANDARD_TIERED_V1');
  assert.equal((await post('/api/merchant/onboarding/activate',{signature:'Again',accept:true,confirmBusinessInventory:true},pendingCookie)).status,403);
  const item={brand:'Vintage Designer',category:'Jewelry',condition:'Excellent',stockConfirmed:true,photos:[{data:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO++p6cAAAAASUVORK5CYII='}]};
  const listing=await post('/api/merchant/items',item,liveCookie);assert.equal(listing.status,201);
  const submitted=(await listing.json()).id;
  assert.match(submitted,/^RS-[A-F0-9]{10}$/);
  // Merchant-held inventory has no warehouse bin control. Saving a review must work without it.
  const reviewResponse=await post('/api/admin/submissions/'+submitted+'/update',{
   status:'REJECTED',adminNotes:'Test item: please upload a valid product name.',
   tracking:'',sku:'MERCHANT-001',receivedVerified:false,estimateDollars:''
  },staffCookie);
  assert.equal(reviewResponse.status,200,await reviewResponse.text().catch(()=>''));
  const detail=(await (await get('/api/admin/submissions/'+submitted,staffCookie)).json()).item;
  assert.equal(detail.status,'REJECTED');
  assert.equal(detail.admin_notes,'Test item: please upload a valid product name.');
  assert.equal(detail.intake_source,'MERCHANT');
  assert.equal(detail.bin_location,'','Warehouse bin must remain optional for merchant-held items.');
  const visible=(await (await get('/api/merchant/items',liveCookie)).json()).items;
  assert.equal(visible.find(x=>x.id===submitted)?.status,'REJECTED','Merchant sees updated item status.');
  assert.equal((await get('/api/admin/partners',liveCookie)).status,401);
  const relog=await post('/api/merchant/login',{email:signup.email,password:signup.password});assert.equal(relog.status,200);
  assert.ok((relog.headers.get('set-cookie')||'').startsWith('shukchic_merchant='));
 }finally{child.kill('SIGTERM');fs.rmSync(temp,{recursive:true,force:true});}
});

test('merchant public entry points and browser scripts parse',()=>{
 assert.match(read('public/index.html'),/href="\/merchant\?start=1"/);
 assert.match(read('public/partners.html'),/href="\/merchant\?start=1"/);
 assert.doesNotThrow(()=>new Function(read('public/assets/merchant-app.js')));
 assert.doesNotThrow(()=>new Function(read('public/merchant-sw.js')));
});
