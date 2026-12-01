import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('merchant item Save Changes supports review forms with no warehouse-bin field',()=>{
 const script=read('public/assets/admin.js');
 const html=read('public/admin.html');
 const save=script.slice(script.indexOf("$('#editForm').addEventListener('submit'"),script.indexOf("$('#retryEmail')?.addEventListener"));
 assert.ok(save);
 assert.match(script,/merchantOwned\?'':/);
 assert.match(save,/if\(fields\.binLocation\)payload\.binLocation=fields\.binLocation\.value/);
 assert.doesNotMatch(save,/f\.elements\.binLocation\.value/);
 assert.match(save,/await api\(/);
 assert.match(save,/button\.disabled=true/);
 assert.match(save,/Could not save changes:/);
 assert.match(save,/Changes saved\. Item status:/);
 assert.doesNotMatch(save,/await refresh\(\)/);
 assert.match(save,/reflectSavedReview\(id,payload.status,previousStatus\)/);
 assert.match(script,/Internal notes \(staff only\)/);
 assert.match(html,/admin\.js\?v=20261201-merchant-review-save/);
 assert.doesNotThrow(()=>new Function(script));
});

test('internal merchant review notes are not misrepresented as an automatic merchant message',()=>{
 const server=read('server.mjs'),portal=read('merchant-portal.mjs');
 assert.match(server,/!\['STAFF_OWNED','MERCHANT'\]\.includes\(old\.intake_source\)&&status!==old\.status&&\['NEEDS_INFO','REJECTED'\]/);
 assert.match(portal,/SELECT s\.id,s\.brand,s\.category,s\.condition,s\.description,s\.sku,s\.status/);
});
