(()=>{'use strict';
const $=id=>document.getElementById(id),panel=$('merchantPartnersPanel'),items=$('merchantPartnerList');
const api=async(url,options)=>{const response=await fetch(url,{credentials:'same-origin',...options});const result=await response.json();if(!response.ok)throw Error(result.error||'Request failed.');return result;};
const append=(parent,tag,value,cls)=>{const element=document.createElement(tag);element.textContent=value||'';if(cls)element.className=cls;parent.append(element);return element;};
async function load(){
 if($('dashboard').hidden)return;
 items.textContent='Loading merchant applications…';
 try{
  const data=await api('/api/admin/partners');items.replaceChildren();
  $('merchantApplicationCount').textContent='('+data.applications.filter(x=>x.status==='APPLIED').length+')';
  const master=data.standardAgreement;
  const masterCard=append(items,'section','','merchant-admin-card merchant-standard-contract');
  append(masterCard,'strong','Standard Boutique Partnership Agreement · '+master.version);
  append(masterCard,'p',master.approved?'Approved master template · new app merchants receive prefilled agreements automatically.':'One-time setup: review and approve this standard master template before sending it for signature.');
  const masterDetails=append(masterCard,'details','','merchant-admin-approval');
  append(masterDetails,'summary','Read the standard agreement and payout schedule');
  const masterText=append(masterDetails,'pre',master.text,'merchant-standard-text');
  masterText.setAttribute('aria-label','Standard merchant agreement template, with placeholders');
  if(!master.approved){
   append(masterCard,'p','This is a separate boutique agreement draft, NOT the old physical-consignment pilot. Do not activate until its legal and operational terms have been reviewed and approved.','merchant-admin-status');
   const confirmation=append(masterCard,'label','','merchant-admin-check');
   const checked=document.createElement('input');checked.type='checkbox';
   confirmation.append(checked,document.createTextNode(' I confirm this exact standard master agreement was legally reviewed and approved for use.'));
   const activate=append(masterCard,'button','Activate standard agreement (once)','small-button');activate.type='button';
   const activationStatus=append(masterCard,'p','','merchant-admin-status');
   activate.addEventListener('click',async()=>{
    if(!checked.checked){activationStatus.textContent='Confirm legal review of the master agreement first.';return;}
    activate.disabled=true;activationStatus.textContent='Activating reviewed master agreement…';
    try{await api('/api/admin/partners/standard-agreement/activate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reviewedTerms:true,templateHash:master.templateHash})});await load();}
    catch(err){activationStatus.textContent=err.message;activate.disabled=false;}
   });
  }
  if(!data.applications.length)append(items,'p','No merchant stores registered yet. Share the Get Merchant App link to start onboarding.');
  for(const entry of data.applications){
   const card=append(items,'div','','merchant-admin-card');
   append(card,'strong',entry.business+' · '+entry.status);
   append(card,'p',entry.contact+' · '+entry.email+' · '+entry.city+', '+entry.state+' '+entry.postal_code);
   if(entry.ship_street)append(card,'p','Registered ship-from address: '+entry.ship_street+' · Confirm this address before approval.');
   if(entry.in_app_onboarding)append(card,'p','Registered through the merchant app · status visible on their phone.');
   if(entry.description)append(card,'p',entry.description);
   if(entry.status==='ACTIVE'){
    const account=data.merchants.find(x=>x.application_id===entry.id);
    const region=append(card,'div','','merchant-admin-location');
    if(account?.ebay_location_key){append(region,'p','eBay shipping location verified: '+account.ebay_location_key);}
    else if(account){
     append(region,'p',account.ship_street?'Ready to register boutique shipping location with eBay.':'The merchant must complete Store settings on their mobile account first.');
     const button=append(region,'button','Verify shipping location in eBay','small-button');button.type='button';button.disabled=!account.ship_street;
     const result=append(region,'p','','merchant-admin-status');
     button.addEventListener('click',async()=>{button.disabled=true;result.textContent='Verifying merchant shipping location with eBay…';
      try{const response=await api('/api/admin/partners/'+encodeURIComponent(account.id)+'/location',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
       result.textContent='Verified eBay ship-from: '+response.locationKey+'. Merchant listings can use this location.';
      }catch(err){result.textContent=err.message;}finally{button.disabled=false;}
     });
    }
    continue;
   }
   if(entry.status==='INVITED'){
    append(card,'p','Approved · awaiting merchant electronic signature in the app. The approved agreement was saved for this merchant.');
    continue;
   }
   if(!entry.in_app_onboarding){
    append(card,'p','Legacy website application: this application does not contain a verified full ship-from address and needs separate handling. New merchants should register inside the installed app.','merchant-admin-status');
    continue;
   }
   const wrapper=append(card,'details','','merchant-admin-approval');
   append(wrapper,'summary','Review & approve store');
   append(wrapper,'p','Standard payout schedule: $100–$499 → merchant 60%, SHUKCHIC 40%; $500–$999 → 70% / 30%; $1,000+ → 80% / 20%. Percentages apply to net sale proceeds.');
   const preview=append(wrapper,'details','','merchant-admin-approval');
   append(preview,'summary','Preview automatically prefilled agreement');
   const terms=append(preview,'pre','Open to load the merchant-specific agreement.','merchant-standard-text');
   preview.addEventListener('toggle',async()=>{
    if(!preview.open)return;
    terms.textContent='Preparing agreement preview…';
    try{const info=await api('/api/admin/partners/'+encodeURIComponent(entry.id)+'/agreement-preview');terms.textContent=info.agreementText;}
    catch(err){terms.textContent='Could not prepare agreement: '+err.message;}
   });
   const button=append(wrapper,'button','Approve & notify merchant in app','small-button');button.type='button';button.disabled=!master.approved||!entry.ship_street;
   if(!master.approved)append(wrapper,'p','Activate the approved master agreement above once. Then you can approve merchants without entering any contract or percentage.','merchant-admin-status');
   if(!entry.ship_street)append(wrapper,'p','Missing ship-from street. Merchant must complete business address before approval.','merchant-admin-status');
   const result=append(wrapper,'p','','merchant-admin-status');
   button.addEventListener('click',async()=>{
    button.disabled=true;result.textContent='Creating personalized agreement and notifying merchant…';
    try{
     const response=await api('/api/admin/partners/'+encodeURIComponent(entry.id)+'/invite',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
     result.textContent=response.emailSent?'Approved. Agreement ready in merchant app and email sent.':'Approved. Agreement ready for signature in the merchant app; email delivery unavailable.';
     await load();
    }catch(err){result.textContent=err.message;button.disabled=false;}
   });
  }
 }catch(err){items.textContent='Could not load partners: '+err.message;}
}
panel?.addEventListener('toggle',()=>{if(panel.open)load();});
$('merchantRefreshApplications')?.addEventListener('click',load);
$('merchantAssignShippingForm')?.addEventListener('submit',async event=>{
 event.preventDefault();const form=event.currentTarget,output=$('merchantAssignShippingStatus'),button=form.querySelector('button[type=submit]'),file=form.elements.label.files[0];
 if(!file)return;button.disabled=true;output.textContent='Checking the eBay order…';
 try{if(file.size>5*1024*1024)throw Error('Label must be under 5MB.');
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Cannot read label.'));reader.readAsDataURL(file);});
  await api('/api/admin/merchant-orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({submissionId:form.elements.submissionId.value,orderId:form.elements.orderId.value,carrier:form.elements.carrier.value,label:{data}})});
  form.reset();output.textContent='Paid eBay order verified. Label now available in the matching merchant account.';
 }catch(err){output.textContent=err.message;}finally{button.disabled=false;}
});
})();