// 江原予備校 各フォームの送信先(Cloudflare Pages Functions)。
// Cloudflare の環境変数に次を設定すると、送信内容がメールで届きます:
//   RESEND_API_KEY … Resend(https://resend.com)のAPIキー
//   CONTACT_TO     … 受け取るメールアドレス
//   CONTACT_FROM   … 送信元(Resendで認証したドメインのアドレス。例: form@kogenyobikou.jp)
const THANKS = { contact: '/thanks_contact', demand: '/thanks_contact', begin_contact: '/thanks_contact', kounin_form: '/thanks_contact', nucontact: '/thanks_nucontact', fscontact: '/thanks_fscontact', event: '/thanks_event' };
const TITLES = { contact: 'お問い合わせ', demand: '資料請求', begin_contact: '通信講座へのお問い合わせ', kounin_form: '高認説明会のお申し込み', nucontact: '看護・国試学習塾へのお問い合わせ', fscontact: '学習型フリースクールへのご相談', event: '講習のお申し込み' };
export async function onRequestPost({ request, env }) {
  const f = await request.formData();
  const form = (f.get('_form') || 'contact').toString();
  const thanks = new URL(THANKS[form] || '/thanks_contact', request.url);
  if (f.get('website')) return Response.redirect(thanks, 303); // ボット対策(見えない項目)
  const email = (f.get('メール') || '').toString().slice(0, 200);
  if (!/^[^@\s]+@[^@\s]+$/.test(email)) return new Response('メールアドレスを正しく入力してください。', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const lines = [];
  const seen = new Set();
  for (const [k] of f.entries()) {
    if (k.startsWith('_') || k === 'website' || seen.has(k)) continue;
    seen.add(k);
    lines.push(`■${k}\n${f.getAll(k).map(String).join('、').slice(0, 5000)}\n`);
  }
  const name = (f.get('名前') || f.get('対象の方のお名前') || f.get('生徒氏名名前') || '').toString().slice(0, 100);
  if (!env.RESEND_API_KEY || !env.CONTACT_TO || !env.CONTACT_FROM) {
    return new Response('ただいまフォームの準備中です。お手数ですがお電話(096-382-6761)でご連絡ください。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.CONTACT_FROM, to: env.CONTACT_TO, reply_to: email, subject: `【江原予備校HP】${TITLES[form] || 'お問い合わせ'}(${name}様)`, text: lines.join('\n') }),
  });
  if (!r.ok) return new Response('送信できませんでした。お手数ですがお電話(096-382-6761)でご連絡ください。', { status: 502, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return Response.redirect(thanks, 303);
}
