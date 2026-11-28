const gallery = document.querySelector<HTMLElement>('[data-robot-gallery]');

if (gallery) {
  const viewport = gallery.querySelector<HTMLElement>('#robot-gallery-viewport')!;
  const track = gallery.querySelector<HTMLElement>('[data-gallery-track]')!;
  const originals = gallery.querySelector<HTMLUListElement>('[data-gallery-originals]')!;
  const photos = [...originals.querySelectorAll<HTMLAnchorElement>('[data-photo-id]')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const modulo = (value: number, size: number) => ((value % size) + size) % size;
  let selected = 0;
  let manualScrolling = false;
  let scrollTimer = 0;
  let hovered = false;
  let interacting = false;
  let departing = false;
  let restoring = false;
  let pointerStart: { id: number; x: number; y: number } | null = null;
  let visible = false;
  let frame = 0;
  let lastTime = 0;
  let translation = 0;
  let scrollPosition = viewport.scrollLeft;
  let period = 0;
  let origin = 0;
  let viewportWidth = 0;
  let maxScroll = 0;
  let offsets: number[] = [];
  let widths: number[] = [];
  let looping = false;
  let returnPhotoId: string | undefined;
  type Position = { scrollY: number; phase: number; photoId?: string };
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  let savedPosition: Position | undefined;
  const saved = history.state?.homepageRobots;
  if (saved && Number.isFinite(saved.scrollY) && Number.isFinite(saved.phase)
    && (saved.photoId === undefined || typeof saved.photoId === 'string')) savedPosition = saved;

  const setSelected = (index: number) => {
    selected = index;
    const photoId = photos[index]?.dataset.photoId;
    if (photoId) gallery.dataset.photoId = photoId;
    else delete gallery.dataset.photoId;
  };
  const setScroll = (left: number) => {
    scrollPosition = Math.max(0, Math.min(left, maxScroll));
    viewport.scrollLeft = scrollPosition;
  };
  const writeTransform = () => {
    track.style.transform = translation ? `translate3d(${translation}px, 0, 0)` : '';
  };
  const materialize = () => {
    const left = viewport.scrollLeft - translation;
    translation = 0;
    writeTransform();
    setScroll(left);
  };
  const updateSelection = () => {
    if (!photos.length || !period) return;
    const phase = looping ? modulo(scrollPosition - translation - origin, period) : scrollPosition;
    const distance = (index: number) => {
      const difference = Math.abs(phase - offsets[index]);
      return looping ? Math.min(difference, period - difference) : difference;
    };
    let closest = selected;
    photos.forEach((_, index) => {
      if (distance(index) < distance(closest)) closest = index;
    });
    if (closest !== selected) setSelected(closest);
  };
  const keyboardFocused = () => document.activeElement instanceof Element
    && gallery.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
  const canRun = () => looping && !hovered && !keyboardFocused() && !interacting && !manualScrolling
    && !departing && !restoring && visible && !document.hidden && !reducedMotion.matches;
  const animate = (time: number) => {
    frame = 0;
    if (!canRun()) return;
    const elapsed = lastTime ? Math.min(time - lastTime, 50) : 0;
    lastTime = time;
    // Whole repeated sequences make the phase change invisible at the seam.
    translation -= elapsed * 0.027; // 27 CSS pixels per second.
    if (translation <= -period) translation += period;
    writeTransform();
    updateSelection();
    frame = requestAnimationFrame(animate);
  };
  const updateMotion = () => {
    track.style.willChange = canRun() ? 'transform' : '';
    if (canRun()) {
      if (!frame) {
        translation = -modulo(viewport.scrollLeft - translation - origin, period);
        setScroll(origin);
        writeTransform();
        lastTime = 0;
        frame = requestAnimationFrame(animate);
      }
    } else if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
  const rebuild = () => {
    const bounds = originals.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(track).columnGap);
    const nextPeriod = bounds.width + gap;
    const nextWidth = viewport.clientWidth;
    const nextLooping = !reducedMotion.matches && photos.length > 1 && bounds.width > 0;
    if (period === nextPeriod && viewportWidth === nextWidth && looping === nextLooping) return;
    const phase = period ? modulo(scrollPosition - translation - origin, period) / period : 0;
    const photoBounds = photos.map(photo => photo.closest('li')!.getBoundingClientRect());
    offsets = photoBounds.map(photo => photo.left - bounds.left);
    widths = photoBounds.map(photo => photo.width);
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    translation = 0;
    writeTransform();
    track.querySelectorAll('[data-gallery-copy]').forEach(copy => copy.remove());
    period = nextPeriod;
    viewportWidth = nextWidth;
    looping = nextLooping;
    // Keep canonical links in the middle, with enough copies to fill either side.
    const sideCopies = looping ? Math.ceil(viewportWidth / period) + 1 : 0;
    for (let index = -sideCopies; index <= sideCopies; index++) {
      if (index === 0) continue;
      const copy = originals.cloneNode(true) as HTMLUListElement;
      copy.removeAttribute('data-gallery-originals');
      copy.dataset.galleryCopy = String(index);
      copy.setAttribute('aria-hidden', 'true');
      copy.querySelectorAll<HTMLAnchorElement>('a[data-photo-id]').forEach(link => {
        link.tabIndex = -1;
        link.dataset.galleryPhotoId = link.dataset.photoId;
        delete link.dataset.photoId;
      });
      copy.querySelectorAll('img').forEach(image => image.alt = '');
      if (index < 0) track.insertBefore(copy, originals);
      else track.append(copy);
    }
    origin = sideCopies * period;
    maxScroll = Math.max(0, (sideCopies * 2 + 1) * period - gap - viewportWidth);
    setScroll(origin + phase * period);
    updateSelection();
    updateMotion();
  };
  const pauseForManualInput = () => {
    manualScrolling = true;
    updateMotion();
    materialize();
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => {
      manualScrolling = false;
      updateMotion();
    }, 200);
  };
  const select = (index: number, focusPhoto = false) => {
    if (!photos.length) return;
    pauseForManualInput();
    setSelected(modulo(index, photos.length));
    setScroll(origin + offsets[selected]);
    if (focusPhoto) photos[selected].focus({ preventScroll: true });
  };

  gallery.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    hovered = true;
    updateMotion();
  });
  gallery.addEventListener('pointerleave', () => {
    hovered = false;
    updateMotion();
  });
  viewport.addEventListener('pointerdown', (event) => {
    pointerStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
    interacting = true;
    updateMotion();
    materialize();
  }, { passive: true });
  viewport.addEventListener('pointermove', (event) => {
    if (pointerStart?.id !== event.pointerId) return;
    const horizontal = Math.abs(event.clientX - pointerStart.x);
    const vertical = Math.abs(event.clientY - pointerStart.y);
    if (horizontal > 8 && horizontal > vertical) pauseForManualInput();
  }, { passive: true });
  const releasePointer = (event: PointerEvent) => {
    if (pointerStart?.id !== event.pointerId) return;
    pointerStart = null;
    interacting = false;
    updateMotion();
  };
  window.addEventListener('pointerup', releasePointer, { passive: true });
  window.addEventListener('pointercancel', releasePointer, { passive: true });
  viewport.addEventListener('wheel', (event) => {
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || (event.shiftKey && event.deltaY !== 0)) {
      pauseForManualInput();
    }
  }, { passive: true });
  // Mouse clicks on a visual copy must not focus an aria-hidden duplicate.
  viewport.addEventListener('mousedown', (event) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (event.target instanceof Element && event.target.closest('[data-gallery-copy]')) event.preventDefault();
  });
  gallery.addEventListener('focusin', (event) => {
    updateMotion();
    const index = photos.indexOf(event.target as HTMLAnchorElement);
    if (index < 0) return;
    materialize();
    const start = origin + offsets[index];
    if (start + widths[index] <= scrollPosition || start >= scrollPosition + viewportWidth) setScroll(start);
    setSelected(index);
  });
  gallery.addEventListener('focusout', () => {
    // Focus moves after focusout; check the new active element before resuming.
    queueMicrotask(updateMotion);
  });
  viewport.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const focused = photos.indexOf(document.activeElement as HTMLAnchorElement);
    const current = focused < 0 ? selected : focused;
    const targets: Record<string, number> = {
      ArrowLeft: current - 1,
      ArrowRight: current + 1,
      Home: 0,
      End: photos.length - 1,
    };
    if (!(event.key in targets)) return;
    event.preventDefault();
    select(targets[event.key], true);
  });
  viewport.addEventListener('scroll', () => {
    const left = viewport.scrollLeft;
    // Scripted moves update scrollPosition first; a new horizontal offset is manual browsing.
    if (Math.abs(left - scrollPosition) > 1) {
      pauseForManualInput();
    }
    scrollPosition = viewport.scrollLeft;
    updateSelection();
  }, { passive: true });
  document.addEventListener('visibilitychange', updateMotion);
  reducedMotion.addEventListener('change', rebuild);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateMotion();
  }).observe(viewport);
  new ResizeObserver(rebuild).observe(viewport);

  const savePosition = () => {
    const active = document.activeElement;
    savedPosition = {
      scrollY: window.scrollY,
      phase: period ? (viewport.scrollLeft - translation - origin) / period : 0,
      photoId: returnPhotoId ?? (active instanceof HTMLAnchorElement && gallery.contains(active)
        ? active.dataset.photoId : undefined),
    };
    try {
      // Save to this history entry so refreshes and unrelated visits cannot consume an old return flag.
      history.replaceState({ ...history.state, homepageRobots: savedPosition }, '');
    } catch {
      // Native history and the in-memory snapshot still work if history writes are blocked.
    }
  };
  const remember = (link: HTMLAnchorElement) => {
    materialize();
    const copyIndex = Number(link.closest<HTMLElement>('[data-gallery-copy]')?.dataset.galleryCopy ?? 0);
    // Shift by whole periods so the canonical trigger occupies the clicked copy's position.
    setScroll(scrollPosition - copyIndex * period);
    returnPhotoId = link.dataset.photoId ?? link.dataset.galleryPhotoId;
    savePosition();
  };
  viewport.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0
      || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element
      ? event.target.closest<HTMLAnchorElement>('a[data-photo-id], a[data-gallery-photo-id]') : null;
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    remember(link);
  });

  setSelected(0);
  rebuild();

  window.addEventListener('pagehide', () => {
    if (returnPhotoId) savePosition();
    departing = true;
    updateMotion();
  });
  window.addEventListener('pageshow', (event) => {
    departing = false;
    interacting = false;
    pointerStart = null;
    hovered = window.matchMedia('(hover: hover)').matches && gallery.matches(':hover');
    manualScrolling = false;
    window.clearTimeout(scrollTimer);
    const position = savedPosition;
    if (position?.photoId && (event.persisted || navigation?.type === 'back_forward')) {
      restoring = true;
      updateMotion();
      // Run after the browser's own history scroll restoration.
      requestAnimationFrame(() => {
        rebuild();
        translation = 0;
        writeTransform();
        setScroll(origin + position.phase * period);
        photos.find(link => link.dataset.photoId === position.photoId)?.focus({ preventScroll: true });
        window.scrollTo({ top: position.scrollY, behavior: 'instant' });
        updateSelection();
        returnPhotoId = undefined;
        savedPosition = undefined;
        if (history.state?.homepageRobots) {
          const { homepageRobots, ...otherState } = history.state;
          try {
            history.replaceState(otherState, '');
          } catch {
            // Position has already been restored in this document.
          }
        }
        restoring = false;
        updateMotion();
      });
    } else updateMotion();
  });
}

export {};
