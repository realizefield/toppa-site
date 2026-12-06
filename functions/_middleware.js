// toppaonline.com(wwwなし)へのアクセスを https://www.toppaonline.com へ301で統一する(SEOの重複防止)
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname === 'toppaonline.com') {
    url.hostname = 'www.toppaonline.com';
    return Response.redirect(url.toString(), 301);
  }
  return context.next();
}
