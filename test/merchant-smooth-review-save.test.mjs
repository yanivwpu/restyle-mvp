import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=fs.readFileSync(path.join(root,'public/assets/admin.js'),'utf8');
const helpers=source.slice(source.indexOf('function updateSubmissionStats()'),source.indexOf('async function refresh()'));
const handler=source.slice(source.indexOf("$('#editForm').addEventListener('submit'"),source.indexOf("\n $('#retryEmail')?.addEventListener"));
assert.ok(helpers.length>50&&handler.length>50,'must extract actual production code');
const attach=new Function('$','document','items','selected','label','drawList','api','id','x',helpers+'\n'+handler);

function setup({bin=false,fail=false}={}){
 const id='RS-123456789A';
 const originalGallery={photos:[{src:'item-photo'}]};
 const mainPanel={photoGallery:originalGallery};
 // Replacing the entire detail-panel markup destroys the photo gallery; fail if save does that.
 Object.defineProperty(mainPanel,'innerHTML',{set(){throw Error('Unexpected full detail re-render on Save');}});
 const headBadge={className:'badge-status',textContent:'Submitted'};
 const rowBadge={className:'badge-status',textContent:'Submitted'};
 const sidebarRow={dataset:{submissionId:id},querySelector(sel){return sel==='.badge-status'?rowBadge:null}};
 const count={textContent:''},stats={innerHTML:''};
 const button={disabled:false,textContent:'Save Changes'};
 const error={hidden:true,textContent:''},notice={textContent:''};
 const form={elements:{
  status:{value:'REJECTED'},adminNotes:{value:'Review test'},
  tracking:{value:''},sku:{value:'TEST-001'},
  receivedVerified:{checked:false},estimateDollars:{value:''},
  ...(bin?{binLocation:{value:'B-2'}}:{})
 },querySelector(s){return s==='button[type="submit"]'?button:null},
 addEventListener(type,callback){if(type==='submit')this.submit=callback;}};
 const elements={
  '#editForm':form,'#editError':error,'#saveNotice':notice,
  '#detailPanel':mainPanel,'#detailPanel .detail-head > .badge-status':headBadge,
  '#detailPanel .detail-history':null,
  '#itemList':{querySelectorAll(){return [sidebarRow];}},
  '#filter':{value:''},'#count':count,'#stats':stats
 };
 const $=selector=>elements[selector]??null;
 const items=[{id,status:'SUBMITTED'}],x={status:'SUBMITTED'};
 const calls=[],document={contains(value){return value===form}};
 const api=async(uri,options)=>{calls.push({uri,options});if(fail)throw Error('Network unavailable');return {ok:true};};
 attach($,document,items,id,value=>value==='REJECTED'?'Rejected':value,()=>{throw Error('Unnecessary sidebar redraw');},api,id,x);
 return {id,mainPanel,originalGallery,form,button,error,notice,headBadge,rowBadge,count,stats,items,calls,x};
}

test('Save Changes updates badges and counts without replacing gallery, scroll or review inputs',async()=>{
 const ui=setup();
 const formBefore=ui.form,galleryBefore=ui.mainPanel.photoGallery;
 await ui.form.submit({preventDefault(){},currentTarget:ui.form});
 assert.strictEqual(ui.form,formBefore);
 assert.strictEqual(ui.mainPanel.photoGallery,galleryBefore);
 assert.equal(ui.button.disabled,false);
 assert.equal(ui.button.textContent,'Save Changes');
 assert.equal(ui.items[0].status,'REJECTED');
 assert.equal(ui.headBadge.textContent,'Rejected');
 assert.equal(ui.rowBadge.textContent,'Rejected');
 assert.match(ui.notice.textContent,/Changes saved. Item status: Rejected/);
 assert.equal(ui.error.hidden,true);
 assert.equal(ui.calls.length,1);
 assert.equal(JSON.parse(ui.calls[0].options.body).binLocation,undefined);
 assert.equal(ui.count.textContent,'(1)');
 assert.match(ui.stats.innerHTML,/Total submissions/);
});
test('The optional warehouse bin remains part of staff-owned review payload',async()=>{
 const ui=setup({bin:true});
 await ui.form.submit({preventDefault(){},currentTarget:ui.form});
 assert.equal(JSON.parse(ui.calls[0].options.body).binLocation,'B-2');
});
test('Network errors keep the photo gallery and input data, with a visible error message',async()=>{
 const ui=setup({fail:true});
 await ui.form.submit({preventDefault(){},currentTarget:ui.form});
 assert.equal(ui.items[0].status,'SUBMITTED');
 assert.equal(ui.form.elements.status.value,'REJECTED');
 assert.equal(ui.error.hidden,false);
 assert.match(ui.error.textContent,/Network unavailable/);
 assert.equal(ui.button.disabled,false);
 assert.strictEqual(ui.mainPanel.photoGallery,ui.originalGallery);
});
