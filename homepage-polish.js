(function () {
  'use strict';

  // Homepage redesign motion: GSAP ScrollTrigger reveals on NATIVE scrolling.
  // NOTE: Lenis was removed — its virtual smoothing fought this heavy page
  // (auto-playing carousels, large images, logo marquee) and made scrolling
  // burst forward then crawl. Native scroll + ScrollTrigger is smoother here.
  // If the GSAP CDN fails or reduced-motion is preferred, content stays visible
  // (IntersectionObserver fallback, then plain CSS states).
  var revealed = new WeakSet();
  var fallbackObserver = null;
  var timer = null;
  var heroIntroDone = false;

  function isHomeRoute() {
    if (typeof window.__isISLECHomeRoute === 'function') return window.__isISLECHomeRoute();
    var hash = window.location.hash;
    return hash === '' || hash === '#' || hash === '#/';
  }

  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function hasGSAP() {
    return !prefersReducedMotion() && !!window.gsap && !!window.ScrollTrigger;
  }

  function fixFooterYear() {
    var el = document.querySelector('.footer-copyright .copyright p');
    if (!el || el.dataset.uiuxYearFixed) return;
    var year = new Date().getFullYear();
    var updated = el.textContent.replace(/Copyrights?\s+\d{4}/i, 'Copyrights ' + year);
    if (updated !== el.textContent) {
      el.textContent = updated;
      el.dataset.uiuxYearFixed = 'true';
    }
  }

  function ensureGSAP() {
    if (!hasGSAP()) return false;
    window.gsap.registerPlugin(window.ScrollTrigger);
    window.ScrollTrigger.config({ ignoreMobileResize: true });
    return true;
  }

  function animateWithGSAP(els) {
    // Opacity + small transform only (cheap/composited, no layout jank)
    window.gsap.set(els, { y: 20, autoAlpha: 0 });
    window.ScrollTrigger.batch(els, {
      start: 'top 92%',
      once: true,
      onEnter: function (batch) {
        window.gsap.to(batch, {
          y: 0, autoAlpha: 1, duration: 0.7, ease: 'power2.out',
          stagger: 0.06, overwrite: true, clearProps: 'transform'
        });
      }
    });
  }

  function animateWithObserver(els) {
    if (!fallbackObserver) {
      fallbackObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            fallbackObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
    }
    els.forEach(function (el) { fallbackObserver.observe(el); });
  }

  function collectRevealTargets() {
    if (prefersReducedMotion()) return false;
    var targets = Array.prototype.slice.call(document.querySelectorAll(
      'section.nur .site-heading, section.nur section, .single_choose, section.brand, ' +
      '.site-heading.text-center.pt-90, .about_area_2, .why_choose_area .site-heading'
    )).filter(function (el) {
      if (revealed.has(el)) return false;
      revealed.add(el);
      return true;
    });
    if (!targets.length) return false;
    targets.forEach(function (el) { el.classList.add('uiux-reveal'); });
    if (ensureGSAP()) {
      animateWithGSAP(targets);
    } else if ('IntersectionObserver' in window) {
      animateWithObserver(targets);
    } else {
      targets.forEach(function (el) { el.classList.add('is-visible'); });
    }
    return true;
  }

  function heroIntro() {
    if (heroIntroDone || !hasGSAP()) return;
    var hero = document.querySelector('.main-carousel');
    if (!hero) return;
    heroIntroDone = true;
    window.gsap.from(hero, { y: 16, autoAlpha: 0, duration: 0.8, ease: 'power2.out', delay: 0.05, clearProps: 'transform' });
  }

  function apply(fromHashChange) {
    fixFooterYear(); // footer year on every page (navbar/footer design is site-wide)
    if (!isHomeRoute()) {
      document.documentElement.classList.remove('uiux-home-polish');
      return;
    }
    document.documentElement.classList.add('uiux-home-polish');
    if (fromHashChange) window.scrollTo(0, 0);
    var added = collectRevealTargets();
    heroIntro();
    // Refresh ONLY when new targets appeared — refreshing on every DOM
    // mutation (carousel/marquee churn) made native scrolling feel stuck.
    if (added && hasGSAP()) window.ScrollTrigger.refresh();
  }

  function scheduleApply() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { apply(false); }, 400);
  }

  // "Free to be!" play button is <a href="#play"> — with hash routing that
  // changes the route to /play, which unmounts/hides the homepage slider.
  // Prevent the hash navigation (in capture phase, without stopping the
  // click) so the video modal still opens but the route stays home.
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a.video_play, a[href="#play"]');
    if (link) event.preventDefault();
  }, true);

  apply(false);
  document.addEventListener('DOMContentLoaded', function () { apply(false); });
  window.addEventListener('hashchange', function () {
    if (window.location.hash === '#play') {
      // Defensive: never let the play anchor change the route.
      window.history.replaceState(null, '', '#/');
      return;
    }
    apply(true);
  });
  window.addEventListener('load', function () {
    if (hasGSAP()) window.ScrollTrigger.refresh();
  });

  // React renders asynchronously — watch #root briefly, then disconnect.
  // Ignoring carousel/marquee churn avoids constant refreshes while scrolling.
  var root = document.getElementById('root');
  if (root && 'MutationObserver' in window) {
    var rootObserver = new MutationObserver(function (mutations) {
      var relevant = mutations.some(function (m) {
        var el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        return el && !el.closest('.mar, .carousel');
      });
      if (relevant) scheduleApply();
    });
    rootObserver.observe(root, { childList: true, subtree: true });
    setTimeout(function () { rootObserver.disconnect(); }, 8000);
  }
})();
