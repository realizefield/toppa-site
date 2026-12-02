// お問い合わせフォームの送信先(Cloudflare Pages Functions)。
// Cloudflare の環境変数に次を設定してください:
//   RESEND_API_KEY … Resend(https://resend.com 無料枠あり)のAPIキー
//   CONTACT_TO     … 受け取るメールアドレス
//   CONTACT_FROM   … 送信元(Resendで認証したドメインのアドレス。例: form@toppaonline.com)
export async function onRequestPost({ request, env }) {
  const f = await request.formData();
  if (f.get('website')) return Response.redirect(new URL('/thanks/', request.url), 303); // ボット対策(見えない項目)
  const name = (f.get('name') || '').toString().slice(0, 100);
  const email = (f.get('email') || '').toString().slice(0, 200);
  if (!name || !/^[^@\s]+@[^@\s]+$/.test(email)) return new Response('お名前とメールアドレスを入力してください。', { status: 400 });
  const body = [
    `お名前: ${name}`, `メール: ${email}`, `電話: ${f.get('tel') || ''}`,
    `ご希望: ${f.get('request') || ''}`, `気になるコース: ${f.getAll('course').join('、')}`,
    '', (f.get('message') || '').toString().slice(0, 5000),
  ].join('\n');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.CONTACT_FROM, to: env.CONTACT_TO, reply_to: email, subject: `【Toppa HP】${f.get('request') || 'お問い合わせ'}(${name}様)`, text: body }),
  });
  if (!r.ok) return new Response('送信できませんでした。お手数ですがお電話(096-382-6761)かLINEでご連絡ください。', { status: 502 });
  return Response.redirect(new URL('/thanks/', request.url), 303);
}
