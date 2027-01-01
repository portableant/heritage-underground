import { useState, useRef, useCallback, useEffect } from 'react';

const MIN_ZOOM = 0.4;
const MAX_ZOOM = 8.0;
const DRAG_THRESHOLD_PX = 5;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Computes exact SVG-units-per-CSS-pixel mapping for preserveAspectRatio="xMidYMid meet"
 * so cursor-anchored zoom, dragging, and 2-finger pinch stay pixel-accurate even if the
 * viewport aspect ratio temporarily differs from viewBox aspect ratio.
 */
function getViewportMapping(rect, vb) {
  const scaleX = rect.width / vb.w;
  const scaleY = rect.height / vb.h;
  const scale = Math.min(scaleX, scaleY) || 1;
  const renderedW = vb.w * scale;
  const renderedH = vb.h * scale;
  const offsetX = rect.left + (rect.width - renderedW) / 2;
  const offsetY = rect.top + (rect.height - renderedH) / 2;

  return {
    scale,
    offsetX,
    offsetY,
    clientToSvg(clientX, clientY) {
      return {
        x: vb.x + (clientX - offsetX) / scale,
        y: vb.y + (clientY - offsetY) / scale,
      };
    },
  };
}

/**
 * Smooth SVG viewBox pan & zoom hook supporting:
 * - Mouse drag panning (works cleanly even when starting over stations/labels)
 * - Cursor-anchored mouse wheel & Firefox line-mode wheel zooming
 * - Trackpad 2-finger pinch-to-zoom (ctrlKey wheel + Safari GestureEvent)
 * - Touch 1-finger pan & 2-finger pinch-zoom with seamless finger transitions
 * - Smooth rAF-animated fitToBounds, zoomToPoint, zoomIn, zoomOut
 */
export function usePanZoom({
  contentWidth,
  contentHeight,
  initialBounds,
  leftInset = 0,
  rightInset = 0,
}) {
  const containerRef = useRef(null);
  const [containerEl, setContainerEl] = useState(null);
  const rafRef = useRef(null);
  const insetsRef = useRef({ left: leftInset, right: rightInset });
  insetsRef.current = { left: leftInset, right: rightInset };

  const setContainerRef = useCallback((node) => {
    containerRef.current = node;
    setContainerEl(node);
  }, []);

  const [viewBox, setViewBox] = useState(() => ({
    x: 0,
    y: 0,
    w: contentWidth,
    h: contentHeight,
  }));
  const viewBoxRef = useRef(viewBox);
  viewBoxRef.current = viewBox;

  const [isDragging, setIsDragging] = useState(false);

  const interactionRef = useRef({
    pointers: new Map(),
    capturedIds: new Set(),
    isPanning: false,
    hasMoved: false,
    suppressNextClick: false,
    startClientX: 0,
    startClientY: 0,
    startVb: null,
    pinchStartDist: 0,
    pinchStartVb: null,
    pinchMidSvg: null,
    gesturePrevScale: 1,
  });

  const cancelAnimation = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const animateViewBoxTo = useCallback(
    (target, duration = 340) => {
      cancelAnimation();
      const start = { ...viewBoxRef.current };
      const startTime = performance.now();

      const step = (now) => {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 3);
        const next = {
          x: start.x + (target.x - start.x) * ease,
          y: start.y + (target.y - start.y) * ease,
          w: start.w + (target.w - start.w) * ease,
          h: start.h + (target.h - start.h) * ease,
        };
        setViewBox(next);
        if (t < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = null;
        }
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [cancelAnimation]
  );

  const getAspectRatio = useCallback(() => {
    const el = containerRef.current;
    if (!el || el.clientWidth === 0 || el.clientHeight === 0) {
      return contentWidth / contentHeight;
    }
    return el.clientWidth / el.clientHeight;
  }, [contentWidth, contentHeight]);

  const computeFitBox = useCallback(
    (bounds) => {
      const b = bounds || { minX: 0, minY: 0, maxX: contentWidth, maxY: contentHeight };
      const bw = Math.max(240, b.maxX - b.minX);
      const bh = Math.max(200, b.maxY - b.minY);
      const cx = (b.minX + b.maxX) / 2;
      const cy = (b.minY + b.maxY) / 2;

      const el = containerRef.current;
      const viewW = el?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
      const viewH = el?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 800);
      const aspect = viewW / viewH;

      const leftPx = viewW >= 1024 ? insetsRef.current.left : 0;
      const rightPx = viewW >= 1024 ? insetsRef.current.right : 0;
      const availW = Math.max(320, viewW - leftPx - rightPx);
      const availFractionX = availW / viewW;

      const padFactor = 1.1;
      const neededWForBounds = (bw * padFactor) / availFractionX;
      const neededHForBounds = bh * padFactor;

      let targetW = neededWForBounds;
      let targetH = neededHForBounds;

      if (targetW / targetH > aspect) {
        targetH = targetW / aspect;
      } else {
        targetW = targetH * aspect;
      }

      const visualCenterRelX = (leftPx + availW / 2) / viewW;
      const shiftX = (0.5 - visualCenterRelX) * targetW;

      return {
        x: cx - targetW / 2 + shiftX,
        y: cy - targetH / 2,
        w: targetW,
        h: targetH,
      };
    },
    [contentWidth, contentHeight]
  );

  const fitToBounds = useCallback(
    (bounds = initialBounds, animate = true) => {
      const target = computeFitBox(bounds);
      if (animate) {
        animateViewBoxTo(target, 380);
      } else {
        cancelAnimation();
        setViewBox(target);
      }
    },
    [initialBounds, computeFitBox, animateViewBoxTo, cancelAnimation]
  );

  // Fit on initial mount
  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      fitToBounds(initialBounds, false);
    }
  }, [initialBounds, fitToBounds]);

  // Keep viewBox aspect ratio aligned with the mounted container element and window resizes
  useEffect(() => {
    const syncAspect = () => {
      const el = containerRef.current;
      if (!el || el.clientWidth === 0 || el.clientHeight === 0) return;
      const aspect = el.clientWidth / el.clientHeight;
      setViewBox((prev) => {
        if (Math.abs(prev.w / prev.h - aspect) < 0.001) return prev;
        const cx = prev.x + prev.w / 2;
        const cy = prev.y + prev.h / 2;
        const newW = prev.h * aspect;
        return { x: cx - newW / 2, y: cy - prev.h / 2, w: newW, h: prev.h };
      });
    };

    if (containerEl) syncAspect();
    window.addEventListener('resize', syncAspect);
    return () => window.removeEventListener('resize', syncAspect);
  }, [containerEl]);

  const zoomAtClientPoint = useCallback(
    (scaleFactor, clientX, clientY, animate = false) => {
      const el = containerRef.current;
      if (!el || !Number.isFinite(scaleFactor) || scaleFactor <= 0) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const vb = viewBoxRef.current;
      const currentZoom = contentHeight / vb.h;
      const clampedZoom = clamp(currentZoom * scaleFactor, MIN_ZOOM, MAX_ZOOM);
      const actualFactor = clampedZoom / currentZoom;
      if (Math.abs(actualFactor - 1) < 1e-5) return;

      const mapping = getViewportMapping(rect, vb);
      const anchor = mapping.clientToSvg(clientX, clientY);

      const newH = vb.h / actualFactor;
      const newW = newH * (rect.width / rect.height);
      const relX = (clientX - rect.left) / rect.width;
      const relY = (clientY - rect.top) / rect.height;

      const target = {
        x: anchor.x - relX * newW,
        y: anchor.y - relY * newH,
        w: newW,
        h: newH,
      };

      if (animate) {
        animateViewBoxTo(target, 220);
      } else {
        cancelAnimation();
        setViewBox(target);
      }
    },
    [contentHeight, animateViewBoxTo, cancelAnimation]
  );

  const zoomIn = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    zoomAtClientPoint(1.35, rect.left + rect.width / 2, rect.top + rect.height / 2, true);
  }, [zoomAtClientPoint]);

  const zoomOut = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    zoomAtClientPoint(1 / 1.35, rect.left + rect.width / 2, rect.top + rect.height / 2, true);
  }, [zoomAtClientPoint]);

  const panToPoint = useCallback(
    (svgX, svgY) => {
      cancelAnimation();
      setViewBox((prev) => ({
        ...prev,
        x: svgX - prev.w / 2,
        y: svgY - prev.h / 2,
      }));
    },
    [cancelAnimation]
  );

  const zoomToPoint = useCallback(
    (svgX, svgY, targetZoom = 2.15) => {
      const aspect = getAspectRatio();
      const clampedZoom = clamp(targetZoom, MIN_ZOOM, MAX_ZOOM);
      const newH = contentHeight / clampedZoom;
      const newW = newH * aspect;
      animateViewBoxTo({ x: svgX - newW / 2, y: svgY - newH / 2, w: newW, h: newH }, 420);
    },
    [contentHeight, getAspectRatio, animateViewBoxTo]
  );

  // Attach non-passive wheel & Safari GestureEvent listeners whenever the canvas element mounts/remounts
  useEffect(() => {
    if (!containerEl) return undefined;

    const handleWheel = (e) => {
      e.preventDefault();

      // Normalize deltaMode across mouse wheels (pixels vs Firefox lines vs pages)
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 32;
      else if (e.deltaMode === 2) dy *= 400;
      if (dy === 0) return;

      // Trackpad pinch gestures set ctrlKey=true with smaller deltaY increments
      const sensitivity = e.ctrlKey ? 0.012 : 0.0022;
      const exponent = clamp(-dy * sensitivity, -0.4, 0.4);
      const factor = Math.exp(exponent);
      zoomAtClientPoint(factor, e.clientX, e.clientY, false);
    };

    // macOS / iPadOS Safari native trackpad & touchscreen pinch gestures
    const handleGestureStart = (e) => {
      e.preventDefault();
      cancelAnimation();
      interactionRef.current.gesturePrevScale = e.scale || 1;
    };

    const handleGestureChange = (e) => {
      e.preventDefault();
      // On iOS/iPadOS touchscreens, 2-finger Pointer Events already handle pinch-zoom;
      // only apply GestureEvent zoom for trackpad pinches (no active multi-touch pointers).
      if (interactionRef.current.pointers.size >= 2) return;
      const scale = e.scale || 1;
      const prev = interactionRef.current.gesturePrevScale || 1;
      const stepFactor = clamp(scale / prev, 0.5, 2.0);
      interactionRef.current.gesturePrevScale = scale;

      const rect = containerEl.getBoundingClientRect();
      const cx = typeof e.clientX === 'number' && e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
      const cy = typeof e.clientY === 'number' && e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
      zoomAtClientPoint(stepFactor, cx, cy, false);
    };

    const handleGestureEnd = (e) => {
      e.preventDefault();
      interactionRef.current.gesturePrevScale = 1;
    };

    containerEl.addEventListener('wheel', handleWheel, { passive: false });
    containerEl.addEventListener('gesturestart', handleGestureStart, { passive: false });
    containerEl.addEventListener('gesturechange', handleGestureChange, { passive: false });
    containerEl.addEventListener('gestureend', handleGestureEnd, { passive: false });

    return () => {
      containerEl.removeEventListener('wheel', handleWheel);
      containerEl.removeEventListener('gesturestart', handleGestureStart);
      containerEl.removeEventListener('gesturechange', handleGestureChange);
      containerEl.removeEventListener('gestureend', handleGestureEnd);
    };
  }, [containerEl, zoomAtClientPoint, cancelAnimation]);

  const capturePointerSafe = (el, pointerId) => {
    const state = interactionRef.current;
    if (!el?.setPointerCapture || state.capturedIds.has(pointerId)) return;
    try {
      el.setPointerCapture(pointerId);
      state.capturedIds.add(pointerId);
    } catch {
      // Ignore synthetic/detached pointer capture errors
    }
  };

  const releasePointerSafe = (el, pointerId) => {
    const state = interactionRef.current;
    if (!state.capturedIds.has(pointerId)) return;
    state.capturedIds.delete(pointerId);
    try {
      if (el?.hasPointerCapture?.(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore release errors
    }
  };

  const beginPinch = (el) => {
    const state = interactionRef.current;
    const pts = Array.from(state.pointers.values());
    if (pts.length < 2) return;

    state.isPanning = false;
    state.hasMoved = true;
    state.suppressNextClick = true;
    setIsDragging(true);

    // Capture all active touch pointers so pinch stays smooth even if fingers leave bounds
    state.pointers.forEach((_, pid) => capturePointerSafe(el, pid));

    state.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
    state.pinchStartVb = { ...viewBoxRef.current };

    if (el) {
      const rect = el.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const mapping = getViewportMapping(rect, state.pinchStartVb);
      const midSvg = mapping.clientToSvg(midX, midY);
      state.pinchMidSvg = { svgX: midSvg.x, svgY: midSvg.y };
    }
  };

  const handlePointerDown = useCallback(
    (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const state = interactionRef.current;
      // Clear any stale mouse pointer entries if a prior pointerup happened outside the window
      if (e.pointerType === 'mouse') {
        state.pointers.forEach((pt, pid) => {
          if (pt.type === 'mouse') {
            releasePointerSafe(e.currentTarget, pid);
            state.pointers.delete(pid);
          }
        });
      }

      state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      cancelAnimation();

      if (state.pointers.size === 1) {
        state.isPanning = true;
        state.hasMoved = false;
        state.suppressNextClick = false;
        state.startClientX = e.clientX;
        state.startClientY = e.clientY;
        state.startVb = { ...viewBoxRef.current };
        setIsDragging(false);
      } else if (state.pointers.size === 2) {
        beginPinch(e.currentTarget);
      }
    },
    [cancelAnimation]
  );

  const handlePointerMove = useCallback(
    (e) => {
      const state = interactionRef.current;
      if (!state.pointers.has(e.pointerId)) return;

      // If mouse button was released outside window without capture, end pan cleanly
      if (e.pointerType === 'mouse' && e.buttons === 0) {
        state.pointers.delete(e.pointerId);
        releasePointerSafe(e.currentTarget, e.pointerId);
        state.isPanning = false;
        state.startVb = null;
        setIsDragging(false);
        return;
      }

      state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });

      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      if (state.pointers.size === 1 && state.isPanning && state.startVb) {
        const dx = e.clientX - state.startClientX;
        const dy = e.clientY - state.startClientY;

        if (!state.hasMoved) {
          if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
          state.hasMoved = true;
          state.suppressNextClick = true;
          setIsDragging(true);
          capturePointerSafe(e.currentTarget, e.pointerId);
        }

        const mapping = getViewportMapping(rect, state.startVb);
        setViewBox({
          x: state.startVb.x - dx / mapping.scale,
          y: state.startVb.y - dy / mapping.scale,
          w: state.startVb.w,
          h: state.startVb.h,
        });
      } else if (state.pointers.size >= 2 && state.pinchStartVb && state.pinchMidSvg) {
        const pts = Array.from(state.pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        const ratio = dist / state.pinchStartDist;

        const baseZoom = contentHeight / state.pinchStartVb.h;
        const clampedZoom = clamp(baseZoom * ratio, MIN_ZOOM, MAX_ZOOM);
        const actualFactor = clampedZoom / baseZoom;

        const newH = state.pinchStartVb.h / actualFactor;
        const newW = newH * (rect.width / rect.height);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const relX = (midX - rect.left) / rect.width;
        const relY = (midY - rect.top) / rect.height;

        setViewBox({
          x: state.pinchMidSvg.svgX - relX * newW,
          y: state.pinchMidSvg.svgY - relY * newH,
          w: newW,
          h: newH,
        });
      }
    },
    [contentHeight]
  );

  const handlePointerUp = useCallback((e) => {
    const state = interactionRef.current;
    if (!state.pointers.has(e.pointerId)) return;

    state.pointers.delete(e.pointerId);
    releasePointerSafe(e.currentTarget, e.pointerId);

    if (state.pointers.size === 0) {
      state.isPanning = false;
      state.startVb = null;
      state.pinchStartVb = null;
      state.pinchMidSvg = null;
      requestAnimationFrame(() => {
        setIsDragging(false);
        state.suppressNextClick = false;
      });
    } else if (state.pointers.size === 1) {
      const remaining = Array.from(state.pointers.values())[0];
      state.isPanning = true;
      state.hasMoved = true;
      state.suppressNextClick = true;
      state.startClientX = remaining.x;
      state.startClientY = remaining.y;
      state.startVb = { ...viewBoxRef.current };
      state.pinchStartVb = null;
      state.pinchMidSvg = null;
    } else if (state.pointers.size === 2) {
      beginPinch(e.currentTarget);
    }
  }, []);

  // Suppress stray click events fired right after a drag or pinch gesture
  const handleClickCapture = useCallback((e) => {
    if (interactionRef.current.suppressNextClick) {
      e.stopPropagation();
      e.preventDefault();
      interactionRef.current.suppressNextClick = false;
    }
  }, []);

  const zoomPercent = Math.round((contentHeight / viewBox.h) * 100);

  return {
    containerRef,
    setContainerRef,
    viewBox,
    viewBoxString: `${viewBox.x.toFixed(2)} ${viewBox.y.toFixed(2)} ${viewBox.w.toFixed(2)} ${viewBox.h.toFixed(2)}`,
    zoomPercent,
    isDragging,
    zoomIn,
    zoomOut,
    panToPoint,
    zoomToPoint,
    fitToBounds,
    bind: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerUp,
      onLostPointerCapture: handlePointerUp,
      onClickCapture: handleClickCapture,
    },
  };
}
