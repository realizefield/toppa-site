// 看護学校 給付金シミュレーター。金額データは /data/kyufukin.json
(function () {
  var form = document.getElementById('sim'), out = document.getElementById('result');
  if (!form) return;
  var D = null;
  var yen = function (n) { return Math.round(n).toLocaleString('ja-JP') + '円'; };
  var man = function (n) { return (Math.round(n / 1000) / 10).toLocaleString('ja-JP') + '万円'; };
  function val(name) { var e = form.querySelector('input[name="' + name + '"]:checked'); return e ? e.value : ''; }

  function calc() {
    var who = val('who'), tax = val('tax'), school = val('school'), type = val('type'), area = val('area');
    form.querySelectorAll('fieldset[data-for]').forEach(function (f) {
      f.hidden = f.getAttribute('data-for').split(' ').indexOf(who) < 0;
    });
    var S = D.school[school], months = S.months;
    var tIn = document.getElementById('tuition');
    var defT = S.tuition[type];
    document.getElementById('tuition-hint').textContent = '(空欄なら目安の ' + man(defT) + ' で計算)';
    tIn.placeholder = String(defT / 10000);
    var tuition = tIn.value ? Number(tIn.value) * 10000 : defT;

    var rows = [], free = 0, loan = 0, notes = [];
    var taxKey = tax === 'hikazei' ? 'hikazei' : 'kazei';

    if (who === 'oya') {
      var K = D.kunren, m = K.monthly[taxKey], last = Math.min(K.lastYearMonths, months);
      var kunren = m * (months - last) + (m + K.lastYearPlus) * last;
      var shuryo = K.shuryo[taxKey];
      free += kunren + shuryo;
      rows.push(['① ' + K.name, '返済不要', yen(kunren + shuryo),
        '月' + yen(m) + '(最後の' + last + 'か月は月' + yen(m + K.lastYearPlus) + ')× ' + months + 'か月 + 修了支援給付金 ' + yen(shuryo) + '。' + K.memo]);
      if (tax === 'unknown') notes.push('住民税がわからない場合は、課税世帯として少なめに計算しています。非課税世帯なら①は月10万円になります。');
    }
    var Q = D.shugaku, qm = Q.monthly[school][type], q = qm * months;
    loan += q;
    rows.push(['② ' + Q.name, '条件付きで返済免除', yen(q), '月' + yen(qm) + ' × ' + months + 'か月。' + Q.memo]);
    if (who === 'oya') {
      var L = D.kashitsuke;
      loan += L.nyugaku + L.shushoku;
      rows.push(['③ ' + L.name, '条件付きで返済免除', yen(L.nyugaku + L.shushoku), '入学準備金 最大' + man(L.nyugaku) + ' + 就職準備金 最大' + man(L.shushoku) + '。' + L.memo]);
    }
    if (area === 'kengai') notes.push('②は熊本県の金額で計算しています。県外の方はお住まいの都道府県の制度をご確認ください。');
    if (who === 'ko') {
      notes.push('お子様が進学する場合、①③の対象外ですが、世帯の収入によっては「高等教育の修学支援新制度」(授業料の減免と返済不要の奨学金)を使える場合があります。対象の学校かどうかも含めてご相談ください。');
    }
    if (who === 'other') {
      notes.push('ひとり親家庭でない方も、②の修学資金や、日本学生支援機構の奨学金、雇用保険の教育訓練給付などを使える場合があります。');
    }

    var total = free + loan, rest = tuition - total;
    var html = '<div class="card sim-sum">'
      + '<p class="sim-label">受け取れる金額の目安(在学中の合計)</p>'
      + '<p class="sim-total">' + man(total) + '</p>'
      + '<div class="sim-split"><div><span>返済不要</span><b>' + man(free) + '</b></div><div><span>条件付きで返済免除</span><b>' + man(loan) + '</b></div></div>'
      + '<p class="sim-vs">学費の目安 ' + man(tuition) + ' に対して<br>'
      + (rest <= 0 ? '<b class="ok">学費を上回る支援を受けられる可能性があります</b>' : '<b>残りの自己負担は 約' + man(rest) + '</b>')
      + '</p></div>'
      + '<div class="tbl-wrap"><table class="data sim-table"><tr><th>制度</th><th>金額</th></tr>'
      + rows.map(function (r) { return '<tr><td><b>' + r[0] + '</b><br><span class="tag-' + (r[1] === '返済不要' ? 'free' : 'loan') + '">' + r[1] + '</span><br><span class="src">' + r[3] + '</span></td><td class="num">' + r[2] + '</td></tr>'; }).join('')
      + '</table></div>'
      + notes.map(function (n) { return '<p class="sim-notice">' + n + '</p>'; }).join('')
      + '<h3>申請・相談の窓口</h3><ul class="sim-madoguchi">'
      + D.madoguchi[area].map(function (m) { return '<li><b>' + m[0] + '</b><br>' + m[1] + '</li>'; }).join('')
      + '</ul><p><a href="/soudan/" style="font-weight:700">相談窓口の一覧を見る →</a></p>';
    out.innerHTML = html;
  }

  fetch('/data/kyufukin.json').then(function (r) { return r.json(); }).then(function (d) {
    D = d;
    document.getElementById('sim-note').textContent += '(' + d.updated.replace('-', '年') + '月時点の制度で計算。出典:熊本市・熊本県の公式ページ)';
    form.addEventListener('change', calc);
    form.addEventListener('input', calc);
    calc();
  }).catch(function () {
    out.innerHTML = '<p>読み込みに失敗しました。お手数ですが、ページを再読み込みしてください。</p>';
  });
})();
