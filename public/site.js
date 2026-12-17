// 日/夜切换（支持 #night 或 ?tone=night 强制预览）+ 夜间风雪粒子
(function () {
  var root = document.documentElement;
  var params = new URLSearchParams(location.search);
  var hashTone = location.hash === '#night' ? 'night' : (location.hash === '#day' ? 'day' : null);
  var queryTone = params.get('tone');
  var saved = localStorage.getItem('topol-tone');

  var initial = hashTone || (queryTone === 'night' || queryTone === 'day' ? queryTone : null) || saved || 'day';
  root.dataset.tone = initial;

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.querySelector('.tone');
    var label = btn ? btn.querySelector('.tone-label') : null;
    var canvas = document.getElementById('snow');
    var ctx = canvas ? canvas.getContext('2d') : null;
    var rafId = null;
    var motes = [];
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function syncButton() {
      if (!btn) return;
      var night = root.dataset.tone === 'night';
      btn.setAttribute('aria-pressed', String(night));
      if (label) label.textContent = night ? '破晓' : '入夜';
    }

    function resizeSnow() {
      if (!canvas) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function initMotes() {
      motes = [];
      var w = window.innerWidth;
      var h = window.innerHeight;
      for (var i = 0; i < 56; i++) {
        motes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.9 + Math.random() * 1.9,
          vy: 0.38 + Math.random() * 0.72,
          vx: -0.28 + Math.random() * 0.56,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.22 + Math.random() * 0.55
        });
      }
    }

    function drawStaticSnow() {
      if (!ctx || !canvas) return;
      resizeSnow();
      initMotes();
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (var i = 0; i < motes.length; i++) {
        var m = motes[i];
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(223, 216, 202, ' + m.alpha.toFixed(2) + ')';
        ctx.fill();
      }
    }

    function tickSnow() {
      if (!ctx || root.dataset.tone !== 'night') {
        rafId = null;
        return;
      }
      var w = window.innerWidth;
      var h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < motes.length; i++) {
        var m = motes[i];
        m.phase += 0.014;
        m.x += m.vx + Math.sin(m.phase) * 0.26;
        m.y += m.vy;
        if (m.y > h + 6) {
          m.y = -6;
          m.x = Math.random() * w;
        }
        if (m.x > w + 6) m.x = -6;
        if (m.x < -6) m.x = w + 6;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(223, 216, 202, ' + m.alpha.toFixed(2) + ')';
        ctx.fill();
      }
      rafId = requestAnimationFrame(tickSnow);
    }

    function syncSnow() {
      if (!canvas || !ctx) return;
      if (root.dataset.tone === 'night') {
        resizeSnow();
        if (!motes.length) initMotes();
        if (reduceMotion) {
          drawStaticSnow();
        } else if (!rafId) {
          rafId = requestAnimationFrame(tickSnow);
        }
      } else {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }

    window.addEventListener('resize', function () {
      if (root.dataset.tone === 'night') {
        resizeSnow();
        initMotes();
        if (reduceMotion) drawStaticSnow();
      }
    });

    if (btn) {
      btn.addEventListener('click', function () {
        root.dataset.tone = root.dataset.tone === 'night' ? 'day' : 'night';
        localStorage.setItem('topol-tone', root.dataset.tone);
        syncButton();
        syncSnow();
      });
    }

    syncButton();
    syncSnow();
  });
})();
