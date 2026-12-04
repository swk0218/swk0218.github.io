/* Keep the original hero choreography across the available background renderers. */
(() => {
  const hero = document.querySelector('.hero');
  const slot = document.getElementById('typingText');
  if (!hero || !slot) return;
  const heading = hero.querySelector('.hero-title');
  const content = hero.querySelector('.hero-content');
  const awards = hero.querySelector('.hero-award-stars');
  const navigation = document.querySelector('nav');
  const background = hero.querySelector('.hero-shader-parallax');
  const stars = [...hero.querySelectorAll('.hero-award-stars svg')];
  const words = ['Strategic', 'Refined', 'Iconic', 'Distinct', 'Bold', 'Just Cool'];
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const button = hero.querySelector('.hero-playback');
  const field = hero.querySelector('.hero-shader-gradient');
  const mount = document.getElementById('heroShaderGradient');
  const video = field.querySelector('video');
  let motionEnabled = !preference.matches;
  let videoOnly = preference.matches;
  let shaderRequested = false;
  let shaderCheck, shaderAttempts = 0;
  let videoLoaded = false, videoUnavailable = false, playbackBlocked = false;
  let timer, cleanup, index = 0;
  let current = slot.querySelector('.flip-word');
  let starAnimations = [];
  let layoutFrame;
  let scrollFrame, backgroundVisible = true;

  function backgroundScroll() {
    if (!background) return;
    if (!motionEnabled) {
      background.style.removeProperty('transform');
      background.style.removeProperty('opacity');
      hero.removeAttribute('data-parallax-active');
      return;
    }
    const bounds = hero.getBoundingClientRect();
    const distance = Math.max(0, Math.min(bounds.height, -bounds.top));
    // Complete the dissolve before the hero exits; both values reverse with the scroll.
    const progress = Math.min(1, distance / Math.max(1, bounds.height * .8));
    const eased = 1 - (1 - progress) ** 2;
    const scale = 1 + .7 * eased;
    const dissolve = progress * progress * (3 - 2 * progress);
    background.style.transform = `translate3d(0, ${(distance * .25).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    background.style.opacity = (1 - dissolve).toFixed(4);
    hero.toggleAttribute('data-parallax-active', bounds.bottom > 0 && bounds.top <= 0);
  }
  function queueBackground() {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => { scrollFrame = null; backgroundScroll(); });
  }

  function positionCopy() {
    if (!content || !awards || !navigation) return;
    const haze = getComputedStyle(navigation, '::before');
    const hazeBottom = (parseFloat(haze.top) || 0) + (parseFloat(haze.height) || navigation.offsetHeight);
    // Offset-based coordinates exclude entrance animations and our own translation.
    const awardsTop = content.offsetTop + awards.offsetTop;
    if (matchMedia('(min-width: 1200px)').matches) {
      const rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const baseOffset = Math.min(rootSize, Math.max(rootSize * .55, innerHeight * .014));
      const offset = Math.max(baseOffset, hazeBottom + 20 - awardsTop);
      content.style.setProperty('--hero-copy-desktop-offset', `${offset}px`);
      content.style.removeProperty('--hero-copy-optical-offset');
      return;
    }
    content.style.removeProperty('--hero-copy-desktop-offset');
    if (!matchMedia('(max-width: 768px)').matches) {
      content.style.removeProperty('--hero-copy-optical-offset');
      return;
    }
    const desiredLift = Math.min(35.2, Math.max(19.2, hero.clientHeight * .035));
    const lift = Math.max(0, Math.min(desiredLift, awardsTop - hazeBottom - 16));
    content.style.setProperty('--hero-copy-optical-offset', `${-lift}px`);
  }
  function queueLayout() {
    cancelAnimationFrame(layoutFrame);
    layoutFrame = requestAnimationFrame(() => { positionCopy(); queueBackground(); });
  }

  function makeWord(word, animate) {
    const node = document.createElement('span');
    node.className = 'flip-word';
    node.setAttribute('aria-hidden', 'true');
    if (animate) node.classList.add('is-entering');
    [...word].forEach((char, order) => {
      const letter = document.createElement('span');
      letter.textContent = char === ' ' ? '\u00a0' : char;
      letter.style.setProperty('--letter-index', order);
      node.append(letter);
    });
    return node;
  }

  function awardWave() {
    if (awards) awards.classList.remove('has-initial-wave');
    starAnimations.forEach(animation => animation.cancel());
    starAnimations = [];
    if (!motionEnabled || !stars.length || typeof stars[0].animate !== 'function') return;
    const blur = matchMedia('(max-width: 600px)').matches ? '.45px' : '.65px';
    // A disappearing/reappearing full turn travels across the six fixed centers.
    // Its 1.375s total matches the final staggered letter settling into place.
    starAnimations = stars.map((star, order) => star.animate([
      { transform: 'translateX(-50%) rotate(0deg)', opacity: 1, filter: 'blur(0px)', offset: 0, easing: 'cubic-bezier(.55,0,.8,.4)' },
      { transform: 'translateX(-50%) rotate(160deg)', opacity: 0, filter: `blur(${blur})`, offset: .26 },
      { transform: 'translateX(-50%) rotate(180deg)', opacity: 0, filter: `blur(${blur})`, offset: .34, easing: 'cubic-bezier(.25,.75,.25,1)' },
      { transform: 'translateX(-50%) rotate(360deg)', opacity: 1, filter: 'blur(0px)', offset: 1 }
    ], { duration: 1100, delay: order * 55, easing: 'linear' }));
  }

  function flip() {
    if (!motionEnabled || document.hidden || !backgroundVisible) return;
    clearTimeout(cleanup);
    slot.querySelectorAll('.is-leaving').forEach(node => node.remove());
    const previous = current;
    index = (index + 1) % words.length;
    current = makeWord(words[index], true);
    previous.classList.add('is-leaving');
    slot.append(current);
    cleanup = setTimeout(() => previous.remove(), 440);
    heading.setAttribute('aria-label', `Crafting ${words[index].toLowerCase()} brand visuals`);
    hero.dataset.keyword = words[index];
    queueLayout();
    awardWave();
  }

  function updateButton() {
    button.hidden = !preference.matches && !playbackBlocked;
    const label = motionEnabled ? 'Pause animation' : 'Play animation';
    if (button.textContent !== label) button.textContent = label;
  }

  function syncVideo() {
    if (!motionEnabled || !backgroundVisible || document.hidden || !videoOnly) {
      video.pause();
      return;
    }
    if (videoUnavailable) return;
    if (!videoLoaded) {
      videoLoaded = true;
      for (const source of video.querySelectorAll('source')) source.src = source.dataset.src;
      video.muted = true;
      video.load();
    }
    if (!video.paused) return;
    const attempt = video.play();
    if (attempt) attempt.catch(error => {
      if (error.name === 'NotAllowedError' && motionEnabled && backgroundVisible && !document.hidden) {
        playbackBlocked = true;
        setMotion(false);
      }
    });
  }

  function useVideo() {
    videoOnly = true;
    clearTimeout(shaderCheck);
    shaderCheck = null;
    mount.hidden = true;
    if (field.dataset.renderer === 'webgl') delete field.dataset.renderer;
    syncVideo();
  }

  function supportsShader() {
    // Skip the large 3D bundle on blocked or software-only graphics drivers.
    try {
      const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
      if (!probe) return false;
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return true;
    } catch {
      return false;
    }
  }

  function checkShader() {
    shaderCheck = null;
    if (videoOnly || !motionEnabled || !backgroundVisible || document.hidden) return;
    // Three marks its own canvas once it creates the renderer. Keep the poster
    // until the real scene has drawn, including on slower graphics drivers.
    const canvas = mount.querySelector('canvas[data-engine]');
    const gl = canvas?.getContext('webgl2');
    if (gl && !gl.isContextLost() && gl.getParameter(gl.CURRENT_PROGRAM)) {
      field.dataset.renderer = 'webgl';
      return;
    }
    if (++shaderAttempts >= 40) { useVideo(); return; }
    shaderCheck = setTimeout(checkShader, 150);
  }

  function syncBackground() {
    if (videoOnly) { useVideo(); return; }
    if (!motionEnabled || !backgroundVisible || document.hidden) return;
    if (!shaderRequested) {
      shaderRequested = true;
      if (!supportsShader()) { useVideo(); return; }
      const shader = document.createElement('script');
      shader.src = 'assets/hero-shadergradient.js?v=20260915';
      shader.async = true;
      shader.onerror = useVideo;
      document.body.append(shader);
    }
    if (!shaderCheck && field.dataset.renderer !== 'webgl') checkShader();
  }

  function setMotion(enabled, initial = false) {
    const changed = initial || enabled !== motionEnabled;
    motionEnabled = enabled;
    hero.dataset.motion = enabled ? 'playing' : 'paused';
    updateButton();
    if (!changed) { syncBackground(); return; }
    clearTimeout(timer);
    clearTimeout(cleanup);
    for (const node of slot.querySelectorAll('.is-leaving')) node.remove();
    if (enabled) {
      if (!initial) {
        current.classList.remove('is-initial');
        current.classList.add('is-entering');
        awardWave();
      }
      function tick() { flip(); timer = setTimeout(tick, 2500); }
      timer = setTimeout(tick, initial ? 2850 : 2500);
    } else {
      current.classList.remove('is-entering', 'is-initial');
      awards.classList.remove('has-initial-wave');
      for (const animation of starAnimations) animation.cancel();
      starAnimations = [];
    }
    queueLayout();
    // A direct play click retains the browser's user activation for video.
    if (initial && enabled && !videoOnly) {
      requestAnimationFrame(() => requestAnimationFrame(syncBackground));
    } else {
      syncBackground();
    }
  }

  if (!current) {
    current = makeWord(words[0], false);
    slot.replaceChildren(current);
  }
  slot.classList.add('flip-slot');
  hero.dataset.keyword = words[index];
  video.addEventListener('playing', () => { field.dataset.renderer = 'video'; });
  video.addEventListener('error', () => {
    videoUnavailable = true;
    delete field.dataset.renderer;
  });
  mount.addEventListener('webglcontextcreationerror', useVideo, true);
  mount.addEventListener('webglcontextlost', useVideo, true);
  new MutationObserver(() => {
    if (mount.classList.contains('hero-shader-gradient--failed') && !videoOnly) useVideo();
  }).observe(mount, { attributes: true, attributeFilter: ['class'] });
  button.addEventListener('click', () => setMotion(!motionEnabled));
  preference.addEventListener('change', () => {
    if (preference.matches) videoOnly = true;
    setMotion(!preference.matches);
  });
  document.addEventListener('visibilitychange', syncBackground);
  setMotion(motionEnabled, true);
  if (document.fonts) document.fonts.ready.then(queueLayout);
  window.addEventListener('resize', queueLayout);
  window.addEventListener('load', queueLayout);
  if ('ResizeObserver' in window && navigation) new ResizeObserver(queueLayout).observe(navigation);
  window.addEventListener('scroll', () => { if (backgroundVisible) queueBackground(); }, { passive: true, capture: true });
  if (background && 'IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      backgroundVisible = entries[0].isIntersecting;
      syncBackground();
      queueBackground();
    }, { threshold: 0 }).observe(hero);
  }
})();
