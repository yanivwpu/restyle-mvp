import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {STANDARD_AGREEMENT_TEMPLATE,STANDARD_AGREEMENT_VERSION,STANDARD_COMMISSION_SCHEME,renderStandardMerchantAgreement,merchantTierForSalePriceCents} from '../merchant-standard-agreement.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('standard boutique agreement is personalized, versioned and different from physical-consignment pilot',()=>{
 const merchant={business:'The Garden Boutique',contact:'Pat Owner',email:'pat@example.org',phone:'9541234567',
  ship_street:'345 Longleaf Avenue',city:'Orlando',state:'FL',postal_code:'32806'};
 const first=renderStandardMerchantAgreement(merchant,'2026-11-30');
 const second=renderStandardMerchantAgreement({...merchant,business:'Second Store',contact:'Different Owner',ship_street:'789 Other Road'},'2026-11-30');
 assert.match(first,/The Garden Boutique/);assert.match(first,/Pat Owner/);
 assert.match(first,/345 Longleaf Avenue, Orlando, FL 32806, United States/);
 assert.match(first,/pat@example.org/);assert.match(first,/9541234567/);
 assert.match(first,/2026-11-30/);
 assert.match(first,/60% of Net Sale Proceeds/);
 assert.match(first,/70% of Net Sale Proceeds/);
 assert.match(first,/80% of Net Sale Proceeds/);
 assert.match(first,/90 days/);
 assert.match(first,/30 calendar days after confirmed delivery/);
 assert.match(first,/merchant partnership/i);
 assert.match(first,/ship directly to the buyer/i);
 assert.match(first,/signature: Provided separately/);
 assert.doesNotMatch(first,/DO NOT SHIP ANY PHYSICAL ITEMS/);
 assert.equal(first.includes('{{'),false,'all merchant placeholders must resolve');
 assert.doesNotMatch(second,/The Garden Boutique|345 Longleaf Avenue|Pat Owner/);
 assert.notEqual(first,second);
 assert.match(STANDARD_AGREEMENT_VERSION,/merchant-boutique/);
 assert.equal(STANDARD_COMMISSION_SCHEME,'STANDARD_TIERED_V1');
 assert.ok(STANDARD_AGREEMENT_TEMPLATE.length>350);
 assert.throws(()=>renderStandardMerchantAgreement({...merchant,ship_street:''}),/complete merchant/);
});

test('tier thresholds match published 60, 70, 80 percent standards',()=>{
 for(const [price,tier] of [[0,null],[9999,null],[10000,60],[49999,60],[50000,70],[99999,70],[100000,80],[500000,80]]){
  assert.equal(merchantTierForSalePriceCents(price),tier,'tier at '+price);
 }
 assert.equal(merchantTierForSalePriceCents(-1),null);
 assert.equal(merchantTierForSalePriceCents(50000.5),null);
});

test('merchant staff dashboard does not ask for commission, freeform terms or repeat signatures',()=>{
 const admin=read('public/assets/merchant-admin.js'),app=read('public/assets/merchant-app.js');
 assert.equal(admin.includes('SHUKCHIC commission (%)'),false);
 assert.equal(admin.includes("document.createElement('textarea')"),false);
 assert.match(admin,/Approve & notify merchant in app/);
 assert.match(admin,/agreement-preview/);
 assert.ok(admin.includes('standard-agreement/activate'));
 assert.match(admin,/Read the standard agreement and payout schedule/);
 assert.ok(app.includes("data.commissionScheme==='STANDARD_TIERED_V1'"));
 assert.match(app,/Not payable earnings/);
});
