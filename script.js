(function () {
  var strip = document.getElementById('strip');
  var panels = Array.prototype.slice.call(document.querySelectorAll('.panel'));
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-link'));
  var ids = panels.map(function (p) { return p.id; });
  var current = 0;

  // Size the strip from the number of sections, so adding or removing one just works
  var step = 100 / panels.length;
  strip.style.width = (panels.length * 100) + '%';
  panels.forEach(function (p) { p.style.width = step + '%'; });

  // Progress dots
  var progress = document.getElementById('progress');
  ids.forEach(function () { progress.appendChild(document.createElement('span')); });
  var dots = Array.prototype.slice.call(progress.children);

  function isDesktop() {
    return window.matchMedia('(min-width: 861px)').matches;
  }

  function show(index, updateHash) {
    if (index < 0 || index >= panels.length) return;
    current = index;

    if (isDesktop()) {
      strip.style.transform = 'translateX(' + (-index * step) + '%)';
    } else {
      panels[index].scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    navLinks.forEach(function (link, i) {
      link.classList.toggle('active', i === index);
      link.setAttribute('aria-current', i === index ? 'true' : 'false');
    });

    dots.forEach(function (dot, i) { dot.classList.toggle('on', i === index); });

    panels.forEach(function (panel, i) { panel.classList.toggle('is-active', i === index); });

    var indicator = document.getElementById('navIndicator');
    if (indicator && navLinks[index]) {
      indicator.style.transform = 'translateY(' + navLinks[index].offsetTop + 'px)';
      indicator.style.opacity = '1';
    }

    // Keep off-screen panels out of tab order and away from screen readers
    if (isDesktop()) {
      panels.forEach(function (panel, i) {
        var off = i !== index;
        panel.inert = off;
        panel.setAttribute('aria-hidden', off ? 'true' : 'false');
      });
    } else {
      panels.forEach(function (panel) {
        panel.inert = false;
        panel.removeAttribute('aria-hidden');
      });
    }

    // Only change the address bar on the real site. Inside a preview frame a
    // hash change can make the host reload the page, which kills the slide.
    if (updateHash !== false && window.self === window.top) {
      var hash = '#' + ids[index];
      try { if (location.hash !== hash) history.pushState(null, '', hash); } catch (e) {}
    }

    setMenu(false);
  }

  // The browser jumps to #section anchors by scrolling the deck itself, which
  // stacks on top of the slide and leaves the panel misaligned. Keep it at 0.
  var deck = strip.parentElement;
  function pinDeck() { if (deck.scrollLeft || deck.scrollTop) { deck.scrollLeft = 0; deck.scrollTop = 0; } }
  deck.addEventListener('scroll', pinDeck);
  window.addEventListener('load', pinDeck);
  pinDeck();

  function indexFromHash() {
    var id = (location.hash || '').replace('#', '');
    var i = ids.indexOf(id);
    return i === -1 ? 0 : i;
  }

  navLinks.forEach(function (link, i) {
    link.addEventListener('click', function () { show(i); });
  });

  Array.prototype.slice.call(document.querySelectorAll('[data-goto]')).forEach(function (btn) {
    btn.addEventListener('click', function () {
      show(ids.indexOf(btn.getAttribute('data-goto')));
    });
  });

  window.addEventListener('popstate', function () { show(indexFromHash(), false); });

  document.addEventListener('keydown', function (e) {
    if (!isDesktop()) return;
    if (document.body.classList.contains('lb-open')) return;
    if (e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowRight') show(Math.min(current + 1, panels.length - 1));
    if (e.key === 'ArrowLeft') show(Math.max(current - 1, 0));
  });

  // Mobile menu
  var menuToggle = document.getElementById('menuToggle');

  function setMenu(open) {
    document.body.classList.toggle('nav-open', open);
    if (menuToggle) {
      menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
  }

  if (menuToggle) {
    menuToggle.addEventListener('click', function () {
      setMenu(!document.body.classList.contains('nav-open'));
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setMenu(false);
  });

  // Phones fire resize whenever the address bar hides or shows during a scroll,
  // so only realign on desktop or when the layout actually switches
  var wasDesktop = isDesktop();
  window.addEventListener('resize', function () {
    var now = isDesktop();
    if (now || wasDesktop) show(current, false);
    wasDesktop = now;
  });

  // Work cards: reveal the rest of the write-up
  Array.prototype.slice.call(document.querySelectorAll('.read-more')).forEach(function (btn) {
    btn.addEventListener('click', function () {
      var card = btn.closest('.work-card');
      var open = card.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? 'Show less' : 'Read more';
    });
  });

  // Footer year
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Contact form opens the visitor's email app
  var CONTACT_EMAIL = 'wycliffeomonge1@gmail.com';
  var contactForm = document.getElementById('contactForm');
  var formNote = document.getElementById('formNote');

  if (contactForm) {
    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = contactForm.elements.name.value.trim();
      var email = contactForm.elements.email.value.trim();
      var message = contactForm.elements.message.value.trim();
      var subject = 'Portfolio message from ' + name;
      var body = message + '\n\nFrom: ' + name + '\nReply to: ' + email;
      window.location.href = 'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      if (formNote) {
        formNote.textContent = 'Your email app should be opening now. If it does not, write to ' + CONTACT_EMAIL + ' directly.';
      }
    });
  }

  show(indexFromHash(), false);
})();

// Screenshot popup: each card with data-gallery opens its own set
(function () {
  var box = document.getElementById('lightbox');
  if (!box) return;
  var img = box.querySelector('.lb-img');
  var title = box.querySelector('.lb-title');
  var count = box.querySelector('.lb-count');
  var prev = box.querySelector('.lb-prev');
  var next = box.querySelector('.lb-next');
  var list = [], caps = [], base = '', at = 0, opener = null, busy = false;

  function labels() {
    title.textContent = caps[at] ? base + ': ' + caps[at] : base;
    img.alt = title.textContent + ', screenshot ' + (at + 1) + ' of ' + list.length;
    count.textContent = (at + 1) + ' / ' + list.length;
    prev.disabled = at === 0;
    next.disabled = at === list.length - 1;
    if (list[at + 1]) new Image().src = list[at + 1];
  }
  function render() { img.src = list[at]; labels(); }

  // Old image slides out, new one fades and slides in from the side you are heading
  function swap(dir) {
    busy = true;
    var src = list[at];
    var pre = new Image();
    var loaded = false, outDone = false;
    function enter() {
      if (!loaded || !outDone) return;
      img.className = 'lb-img ' + (dir > 0 ? 'in-right' : 'in-left');
      img.src = src;
      labels();
      count.classList.remove('fade');
      void img.offsetWidth;
      img.className = 'lb-img';
      setTimeout(function () { busy = false; }, 350);
    }
    pre.onload = pre.onerror = function () { loaded = true; enter(); };
    pre.src = src;
    count.classList.add('fade');
    img.className = 'lb-img ' + (dir > 0 ? 'out-left' : 'out-right');
    setTimeout(function () { outDone = true; enter(); }, 300);
  }
  function open(btn) {
    list = btn.getAttribute('data-gallery').split(',');
    at = 0; opener = btn;
    base = btn.getAttribute('data-title') || '';
    caps = (btn.getAttribute('data-captions') || '').split('|').filter(Boolean);
    title.textContent = base;
    img.className = 'lb-img';
    render();
    box.hidden = false;
    document.body.classList.add('lb-open');
    void box.offsetWidth;
    box.classList.add('is-on');
    next.focus();
  }
  function close() {
    box.classList.remove('is-on');
    document.body.classList.remove('lb-open');
    setTimeout(function () { box.hidden = true; }, 450);
    if (opener) opener.focus();
  }
  function go(step) {
    var n = at + step;
    if (busy || n < 0 || n >= list.length) return;
    at = n; swap(step);
  }

  document.querySelectorAll('[data-gallery]').forEach(function (btn) {
    btn.addEventListener('click', function () { open(btn); });
  });
  prev.addEventListener('click', function () { go(-1); });
  next.addEventListener('click', function () { go(1); });
  box.querySelector('.lb-close').addEventListener('click', close);
  box.addEventListener('click', function (e) { if (e.target === box) close(); });
  document.addEventListener('keydown', function (e) {
    if (box.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
  });
  var x0 = null;
  box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    x0 = null;
  });
})();
