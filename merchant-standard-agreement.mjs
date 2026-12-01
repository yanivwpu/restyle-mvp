/**
 * Standard boutique merchant terms - master DRAFT awaiting one-time legal approval in Admin.
 * This is NOT the physical consignment pilot agreement.
 * Changing this template invalidates the approval hash, requiring fresh review.
 */
export const STANDARD_AGREEMENT_VERSION='merchant-boutique-v1';
export const STANDARD_COMMISSION_SCHEME='STANDARD_TIERED_V1';
export const STANDARD_AGREEMENT_TEMPLATE=`SHUKCHIC BOUTIQUE MERCHANT PARTNERSHIP AGREEMENT
Standard version: ${STANDARD_AGREEMENT_VERSION}
Prepared on: {{DATE}}

PARTIES
SHUKCHIC ("SHUKCHIC"), marketplace sales coordinator and seller-account operator
Merchant business: {{BUSINESS}}
Merchant representative: {{CONTACT}}
Merchant email: {{EMAIL}}
Merchant phone: {{PHONE}}
Registered ship-from address: {{STREET}}, {{CITY}}, {{STATE}} {{POSTAL}}, United States

1. Business relationship and inventory. Merchant represents that it owns or has lawful authority to sell each submitted item; controls physical possession of merchandise at its registered location; and supplies truthful descriptions, condition disclosures, authenticity information and inventory availability. Merchandise remains with Merchant until Merchant fulfills an approved buyer order. The parties are independent businesses; no employment, franchise or exclusive agency is created.

2. Listing and buyer communications. Merchant authorizes SHUKCHIC to review uploaded photographs and item details and, after individual SHUKCHIC staff review and explicit publication approval, advertise accepted merchandise through SHUKCHIC's designated eBay seller account. SHUKCHIC handles marketplace listing activity, buyer-facing communications and the seller-of-record obligations of that account. SHUKCHIC is independent of eBay and is not endorsed by eBay. Submitting a product does not guarantee acceptance, publication, sale or a particular listing price.

3. Standard payout tiers. The applicable tier is determined separately for each item by its completed final selling price, excluding separately collected sales tax:
Final selling price $100–$499: Merchant keeps 60% of Net Sale Proceeds; SHUKCHIC keeps 40%.
Final selling price $500–$999: Merchant keeps 70% of Net Sale Proceeds; SHUKCHIC keeps 30%.
Final selling price $1,000 or more: Merchant keeps 80% of Net Sale Proceeds; SHUKCHIC keeps 20%.
Items sold below $100 are outside the standard tiers and require separate written authorization before sale. No fixed commission percentage replaces this tier schedule.

4. Net Sale Proceeds. Net Sale Proceeds means funds actually collected and retained for the completed item sale, excluding collected sales tax, less actual applicable eBay/marketplace and payment processing fees, shipping and insurance costs not separately paid by the buyer, and documented transaction-specific expenses disclosed to Merchant. No undisclosed general overhead or labor fee is deducted. Refunds, returns, chargebacks, corrections and disputes adjust or reverse proceeds without double deduction. SHUKCHIC will provide a settlement summary when verified figures become available; estimates displayed in the merchant app are not final payable balances.

5. Merchant shipping and fulfillment. Merchant must keep submitted items available, package accepted sales securely, and ship directly to the buyer within the handling time communicated for that listing. Where SHUKCHIC provides an eBay shipping label or QR code, Merchant must use the supplied instructions and record the carrier handoff. Merchant must promptly report damaged, missing, unavailable or inaccurately described goods. Merchant bears responsibility for losses arising from its inventory condition, packing failures, late shipping or other failure to perform its agreed fulfillment obligations, subject to applicable law and any documented allocation of costs.

6. Returns and disputes. SHUKCHIC coordinates marketplace buyer communications, returns, refunds and disputes as seller of record. Merchant must cooperate with requests for information, returns, inspection and corrective action. Verified transaction-specific return, refund, shipping, claim or dispute adjustments attributable to an item may reduce its net proceeds as described in Section 4. Neither party assumes responsibility for losses caused by the other party's negligence or misconduct beyond applicable law and this agreement. An unsettled or refunded sale has no final distributable proceeds until reconciled.

7. Settlement timing. Payment of verified Merchant earnings for a completed item sale will be scheduled no earlier than 30 calendar days after confirmed delivery to the buyer, and only once sale funds have cleared and applicable returns, fraud claims, chargebacks and platform disputes have been resolved. Open claims may delay payment. This timing is not a guarantee of payment on day 30; SHUKCHIC will report the status when settlement information is available.

8. Duration and withdrawal. The initial merchant partnership and accepted inventory listing commitment runs for at least 90 days from the first live listing of each accepted item, unless both parties agree otherwise in writing. A change, cancellation or withdrawal affecting an active listing or outstanding buyer order requires coordination with SHUKCHIC. On termination, completed orders, returns, payment reconciliation, data obligations and other accrued responsibilities survive until resolved. Merchant continues to hold unsold inventory unless otherwise arranged in writing.

9. Records, privacy and electronic signature. Both parties may retain the application, item photographs, communications, shipping and tracking records, financial adjustments, the agreement version/hash and the Merchant's signed acceptance for business, legal and compliance purposes. Merchant will protect buyer and order information and use it only for authorized fulfillment. Merchant consents to reviewing and signing this agreement electronically by affirmatively checking acceptance and entering their legal name. No signature is applied automatically.

10. Legal conditions. Applicable consumer-protection, marketplace, tax, e-signature and other mandatory legal obligations continue to apply. If a provision conflicts with mandatory law, that law controls. This agreement governs only the boutique merchant model in which Merchant holds goods and ships sold items directly; it is not the SHUKCHIC inbound physical-consignment pilot agreement.

Merchant representative: {{CONTACT}}
Merchant business: {{BUSINESS}}
Electronic signature: Provided separately by Merchant after reading these terms.`;

const clean=(value,max=254)=>String(value??'').trim().replace(/[\r\n\t]+/g,' ').replace(/\s+/g,' ').slice(0,max);
export function renderStandardMerchantAgreement(application, date=new Date().toISOString().slice(0,10)){
 const parts={
  DATE:clean(date,30),BUSINESS:clean(application.business,120),
  CONTACT:clean(application.contact,100),EMAIL:clean(application.email,254),
  PHONE:clean(application.phone||'Not provided',40),STREET:clean(application.ship_street,180),
  CITY:clean(application.city,100),STATE:clean(application.state,50),POSTAL:clean(application.postal_code,18)
 };
 if(!parts.BUSINESS||!parts.CONTACT||!parts.EMAIL||!parts.STREET||!parts.CITY||!parts.STATE||!parts.POSTAL)
  throw new Error('A complete merchant business profile and ship-from address are required for agreement generation.');
 return STANDARD_AGREEMENT_TEMPLATE.replace(/\{\{([A-Z]+)\}\}/g,(whole,key)=>parts[key]??whole);
}
export function merchantTierForSalePriceCents(cents){
 if(!Number.isSafeInteger(cents)||cents<10000)return null;
 return cents<50000?60:cents<100000?70:80;
}
