(function(){
  // メニュー（スマホ）
  var b=document.querySelector('.menu-btn'),n=document.getElementById('gnav');
  if(b&&n)b.addEventListener('click',function(){var o=n.classList.toggle('open');b.setAttribute('aria-expanded',o)});
  var here=location.pathname.replace(/\/$/,'')||'/';
  document.querySelectorAll('.gnav a').forEach(function(a){var h=a.getAttribute('href');if(h===here||(h!=='/'&&here.indexOf(h+'/')===0))a.setAttribute('aria-current','page')});
  // スライド
  document.querySelectorAll('.slider').forEach(function(s){
    var ul=s.querySelector('.slides'),dots=s.querySelectorAll('.sl-dots button'),N=dots.length,i=0,t;
    function go(k){i=(k+N)%N;ul.style.transform='translateX('+(-100*i)+'%)';dots.forEach(function(d,j){d.setAttribute('aria-current',j===i)})}
    function auto(){clearInterval(t);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)t=setInterval(function(){go(i+1)},5000)}
    s.querySelector('.sl-prev').onclick=function(){go(i-1);auto()};
    s.querySelector('.sl-next').onclick=function(){go(i+1);auto()};
    dots.forEach(function(d,j){d.onclick=function(){go(j);auto()}});
    var x0=null;ul.addEventListener('touchstart',function(e){x0=e.touches[0].clientX},{passive:true});
    ul.addEventListener('touchend',function(e){if(x0===null)return;var dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40){go(i+(dx<0?1:-1));auto()}x0=null});
    s.addEventListener('mouseenter',function(){clearInterval(t)});s.addEventListener('mouseleave',auto);
    auto();
  });
  // もっと見る
  function wire(wrap){
    var btn=wrap.querySelector('[data-more]');if(!btn)return;
    btn.onclick=function(){var step=+btn.dataset.more,k=0;
      wrap.querySelectorAll('li[hidden]:not(.out)').forEach(function(li){if(k<step){li.hidden=false;k++}});
      if(!wrap.querySelector('li[hidden]:not(.out)'))btn.parentNode.hidden=true;};
  }
  document.querySelectorAll('.list-wrap').forEach(wire);
  // 合格体験記 しぼりこみ
  var gl=document.querySelector('.glist.filtered');
  if(gl){
    var wrap=gl.parentNode,cnt=document.querySelector('.count'),f='',y='',step=12;
    var q=new URLSearchParams(location.search).get('b');if(q)f=q;
    function apply(){var shown=0,total=0;
      gl.querySelectorAll('li').forEach(function(li){var ok=(!f||li.dataset.dept===f)&&(!y||li.dataset.year===y);
        li.classList.toggle('out',!ok);if(ok){total++;li.hidden=shown>=step;shown++}else li.hidden=true});
      var mb=wrap.querySelector('.more');if(mb)mb.hidden=total<=step;
      if(cnt)cnt.textContent=total+'件';
      document.querySelectorAll('.chip[data-f]').forEach(function(c){c.classList.toggle('on',c.dataset.f===f)});
      document.querySelectorAll('.chip[data-y]').forEach(function(c){c.classList.toggle('on',c.dataset.y===y)});}
    document.querySelectorAll('.chip[data-f]').forEach(function(c){c.onclick=function(){f=c.dataset.f;apply()}});
    document.querySelectorAll('.chip[data-y]').forEach(function(c){c.onclick=function(){y=c.dataset.y;apply()}});
    apply();
  }
  // よくある質問を開閉式に（本文はHTMLにそのまま残し、表示だけ切り替え）
  document.querySelectorAll('.page-qa .sec, #qa ~ *, .qa-zone').forEach(function(){});
  var qs=document.querySelectorAll('.page-qa p');
  qs.forEach(function(p){
    if(p.textContent.trim()!=='Q'||!p.isConnected)return;
    var row=p.closest('.row'),start=row||p,q=row?row.querySelector('.col:last-child'):p.nextElementSibling;
    if(!q)return;
    var a=start.nextElementSibling;
    if(!a||a.textContent.trim()!=='A')return;
    var ans=[],el=a.nextElementSibling;
    while(el&&!(el.textContent.trim()==='Q'||(el.classList.contains('row')&&el.querySelector('.col')&&el.querySelector('.col').textContent.trim()==='Q'))&&!/^H[12]$/.test(el.tagName)&&!(el.tagName==='P'&&el.nextElementSibling&&el.nextElementSibling.classList&&el.nextElementSibling.classList.contains('row')&&ans.length)){ans.push(el);el=el.nextElementSibling;if(ans.length>8)break}
    var d=document.createElement('details');d.className='qa-item';
    var s=document.createElement('summary');s.innerHTML=(row?q.innerHTML:q.outerHTML);d.appendChild(s);
    var box=document.createElement('div');ans.forEach(function(x){box.appendChild(x)});d.appendChild(box);
    start.parentNode.insertBefore(d,start);
    start.remove();if(!row)q.remove();a.remove();
  });
})();
