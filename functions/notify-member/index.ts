// Supabase Edge Function: emails a lawyer after an admin activated or declined the request.
// Secrets (set in Supabase, never in this repo): BREVO_API_KEY, MAIL_FROM. Only an admin can trigger it.
import { createClient } from 'npm:@supabase/supabase-js@2';

const APP = 'https://dinasouros.github.io/court-agenda/';
const cors = { 'Access-Control-Allow-Origin': new URL(APP).origin, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: m, error } = await caller.rpc('membership');
    if (error || !m?.admin) return reply(403, { error: 'not_admin' });
    const { user } = await req.json();
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: member } = await admin.from('members').select('user_id').eq('user_id', user).maybeSingle();
    const { data: refused } = await admin.from('join_requests').select('user_id').eq('user_id', user).eq('declined', true).maybeSingle();
    if (!member && !refused) return reply(400, { error: 'not_resolved' });
    const [subject, text] = member
      ? ['تم تفعيل حسابك في أجندة القضايا', 'تم استلام المبلغ وتفعيل حسابك. يمكنك الآن إضافة القضايا والجلسات ومشاركتها مع زملائك.']
      : ['بخصوص طلب العضوية في أجندة القضايا', 'تعذّر العثور على حوالة بالاسم المُدخل. يُرجى التحقق من الاسم وإعادة إرسال الطلب من الأجندة، ويمكنك إرفاق صورة إثبات التحويل.'];
    const { data: u } = await admin.auth.admin.getUserById(user);
    if (!u?.user?.email) return reply(400, { error: 'no_email' });
    const sent = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': Deno.env.get('BREVO_API_KEY')!, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: { name: 'أجندة القضايا', email: Deno.env.get('MAIL_FROM')! },
        to: [{ email: u.user.email }],
        subject,
        htmlContent: `<div dir="rtl" style="font:16px/1.8 Tahoma,Arial,sans-serif;color:#12304a"><p>تحية طيبة،</p><p>${text}</p><p><a href="${APP}" style="color:#0b629c;font-weight:bold">الانتقال إلى الأجندة</a></p></div>`,
      }),
    });
    return sent.ok ? reply(200, { sent: true }) : reply(502, { error: 'mail_failed' });
  } catch {
    return reply(500, { error: 'failed' });
  }
});
