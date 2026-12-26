// Supabase project settings. Both values are public by design; the rules in schema.sql protect the data.
// Never put the secret / service_role key here. Left empty, the app runs as a demo that saves on the device only.
window.AGENDA_CONFIG = { url: 'https://lluecttfxwrrfojonxpn.supabase.co', key: 'sb_publishable_qfeF-Gft0gbEqpjvfaTVFQ_uhEXPMfZ',
  // Membership. months: 0 = one payment, no end date. support: WhatsApp number, digits only with country code.
  // email: true once the notify-member function is deployed.
  // Until cliq is filled in, the join window says that joining opens soon.
  join: { price: '10 دنانير', period: 'مرة واحدة', months: 0, cliq: 'AJENDA2027', support: '', email: false } };
