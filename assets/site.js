// Toppa サイト共通スクリプト(スライド・スクロール表示)。依存ライブラリなし。
document.documentElement.classList.add('js');
(function(){
  var root=document.querySelector('[data-slider]'); if(!root) return;
  var slides=[].slice.call(root.querySelectorAll('.slide'));
  var dots=root.querySelector('.sl-dots'); var i=0, timer=null;
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  slides.forEach(function(_,n){var b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-label',(n+1)+'枚目');b.addEventListener('click',function(){go(n);restart();});dots.appendChild(b);});
  function go(n){i=(n+slides.length)%slides.length;slides.forEach(function(s,k){var on=k===i;s.classList.toggle('is-active',on);s.setAttribute('aria-hidden',on?'false':'true');s.querySelectorAll('a').forEach(function(a){a.tabIndex=on?0:-1;});});[].forEach.call(dots.children,function(d,k){d.setAttribute('aria-selected',k===i?'true':'false');});}
  function start(){if(!reduce) timer=setInterval(function(){go(i+1);},6000);}
  function restart(){clearInterval(timer);start();}
  root.querySelector('.sl-prev').addEventListener('click',function(){go(i-1);restart();});
  root.querySelector('.sl-next').addEventListener('click',function(){go(i+1);restart();});
  root.addEventListener('mouseenter',function(){clearInterval(timer);});
  root.addEventListener('mouseleave',restart);
  root.addEventListener('focusin',function(){clearInterval(timer);});
  var x0=null; root.addEventListener('touchstart',function(e){x0=e.touches[0].clientX;},{passive:true});
  root.addEventListener('touchend',function(e){if(x0===null)return;var dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40){go(dx<0?i+1:i-1);restart();}x0=null;});
  go(0); start();
})();
(function(){
  var els=document.querySelectorAll('[data-reveal]');
  if(!('IntersectionObserver' in window)){[].forEach.call(els,function(e){e.classList.add('is-in');});return;}
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('is-in');io.unobserve(e.target);}});},{rootMargin:'0px 0px -10% 0px'});
  [].forEach.call(els,function(e){io.observe(e);});
})();
