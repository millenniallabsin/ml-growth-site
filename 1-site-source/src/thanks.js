/* Thank-you page: personalise, and count the lead once.
 * generate_lead fires only when this browser has just sent the form (sessionStorage), and only once,
 * so refreshing this page or opening it directly never adds a conversion. */
(function () {
  var lead = null;
  try { lead = JSON.parse(sessionStorage.getItem('yield_lead') || 'null'); } catch (e) {}
  if (!lead || !lead.id) return;
  var hello = document.querySelector('[data-ty-hello]'), leadEl = document.querySelector('[data-ty-lead]');
  if (lead.first && hello) hello.textContent = 'Got it, ' + lead.first + '.';
  if (lead.brand && leadEl) leadEl.textContent = 'We have your answers for ' + lead.brand + '. Here’s what happens next.';
  if (lead.counted) return;
  var p = { lead_id: lead.id, form: 'growth_audit', budget_band: lead.band, budget_band_id: lead.bandId, help_needed: lead.help };
  if (lead.value != null) { p.value = lead.value; p.currency = lead.currency; }
  p.user_data = { email: lead.email, phone_number: lead.phone };   // for Google Ads enhanced conversions; GTM hashes it
  if (window.yieldTrack) window.yieldTrack('generate_lead', p);
  lead.counted = true;
  try { sessionStorage.setItem('yield_lead', JSON.stringify(lead)); } catch (e) {}
})();
