import { useState, useRef, useCallback, useEffect } from 'react';

const MIN_ZOOM = 0.45;
const MAX_ZOOM = 5.5;

/**
 * Smooth SVG viewBox pan & zoom hook supporting:
 * - Mouse drag panning
 * - Cursor-anchored wheel zooming
 * - Touch 1-finger pan & 2-finger pinch-zoom
 * - Smooth rAF-animated fitToBounds, zoomToPoint, zoomIn, zoomOut, resetView
 */
export function usePanZoom({
  contentWidth,
  contentHeight,
  initialBounds,
  leftInset = 0,
  rightInset = 0,
}) {
  const containerRef = useRef(null);
  const rafRef = useRef(null);
  const insetsRef = useRef({ left: leftInset, right: rightInset });
  insetsRef.current = { left: leftInset, right: rightInset };

  // Viewport transform in SVG coordinate space: viewBox = (vb.x, vb.y, vb.w, vb.h)
  const [viewBox, setViewBox] = useState(() => ({
    x: 0,
    y: 0,
    w: contentWidth,
    h: contentHeight,
  }));
  const viewBoxRef = useRef(viewBox);
  viewBoxRef.current = viewBox;

  const [isDragging, setIsDragging] = useState(false);

  // Pointer/touch state stored in ref to avoid re-renders during drag
  const interactionRef = useRef({
    pointers: new Map(),
    isPanning: false,
    startClientX: 0,
    startClientY: 0,
    startVb: null,
    pinchStartDist: 0,
    pinchStartVb: null,
    pinchMidSvg: null,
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
        // Cubic ease-out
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
      const viewW = el?.clientWidth || 1280;
      const viewH = el?.clientHeight || 800;
      const aspect = viewW / viewH;

      // Account for open desktop FilterRail / StationDrawer so England sits dead-center in visible canvas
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

      // Shift viewBox center so the network center aligns with the center of the unobstructed area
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

  // Fit on initial mount and window resize
  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      fitToBounds(initialBounds, false);
    }
  }, [initialBounds, fitToBounds]);

  useEffect(() => {
    const handleResize = () => {
      const el = containerRef.current;
      if (!el || el.clientWidth === 0 || el.clientHeight === 0) return;
      const aspect = el.clientWidth / el.clientHeight;
      setViewBox((prev) => {
        const cx = prev.x + prev.w / 2;
        const cy = prev.y + prev.h / 2;
        const newW = prev.h * aspect;
        return {
          x: cx - newW / 2,
          y: cy - prev.h / 2,
          w: newW,
          h: prev.h,
        };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const zoomAtClientPoint = useCallback(
    (scaleFactor, clientX, clientY, animate = false) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const relX = (clientX - rect.left) / rect.width;
      const relY = (clientY - rect.top) / rect.height;

      const vb = viewBoxRef.current;
      const baseH = contentHeight;
      const currentZoom = baseH / vb.h;
      const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, currentZoom * scaleFactor));
      const actualFactor = clampedZoom / currentZoom;

      const newW = vb.w / actualFactor;
      const newH = vb.h / actualFactor;
      const svgAnchorX = vb.x + relX * vb.w;
      const svgAnchorY = vb.y + relY * vb.h;

      const target = {
        x: svgAnchorX - relX * newW,
        y: svgAnchorY - relY * newH,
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
    zoomAtClientPoint(1.32, rect.left + rect.width / 2, rect.top + rect.height / 2, true);
  }, [zoomAtClientPoint]);

  const zoomOut = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    zoomAtClientPoint(1 / 1.32, rect.left + rect.width / 2, rect.top + rect.height / 2, true);
  }, [zoomAtClientPoint]);

  const zoomToPoint = useCallback(
    (svgX, svgY, targetZoom = 2.15) => {
      const aspect = getAspectRatio();
      const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
      const newH = contentHeight / clampedZoom;
      const newW = newH * aspect;
      animateViewBoxTo(
        {
          x: svgX - newW / 2,
          y: svgY - newH / 2,
          w: newW,
          h: newH,
        },
        420
      );
    },
    [contentHeight, getAspectRatio, animateViewBoxTo]
  );

  // Non-passive wheel listener so preventDefault works cleanly across browsers
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const handleWheel = (e) => {
      e.preventDefault();
      // Smooth proportional zoom speed for trackpads and mouse wheels
      const delta = -e.deltaY;
      const factor = Math.exp(delta * 0.0018);
      zoomAtClientPoint(factor, e.clientX, e.clientY, false);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [zoomAtClientPoint]);

  const handlePointerDown = useCallback(
    (e) => {
      // Only primary button for mouse
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      // Ignore if clicking directly on an interactive station button/link that stops propagation
      const state = interactionRef.current;
      state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (e.currentTarget.setPointerCapture) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture failures on synthetic events
        }
      }

      cancelAnimation();

      if (state.pointers.size === 1) {
        state.isPanning = true;
        state.startClientX = e.clientX;
        state.startClientY = e.clientY;
        state.startVb = { ...viewBoxRef.current };
        setIsDragging(false);
      } else if (state.pointers.size === 2) {
        state.isPanning = false;
        const pts = Array.from(state.pointers.values());
        state.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        state.pinchStartVb = { ...viewBoxRef.current };
        const el = containerRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          const midX = (pts[0].x + pts[1].x) / 2;
          const midY = (pts[0].y + pts[1].y) / 2;
          const relX = (midX - rect.left) / rect.width;
          const relY = (midY - rect.top) / rect.height;
          state.pinchMidSvg = {
            relX,
            relY,
            svgX: state.pinchStartVb.x + relX * state.pinchStartVb.w,
            svgY: state.pinchStartVb.y + relY * state.pinchStartVb.h,
          };
        }
      }
    },
    [cancelAnimation]
  );

  const handlePointerMove = useCallback(
    (e) => {
      const state = interactionRef.current;
      if (!state.pointers.has(e.pointerId)) return;
      state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();

      if (state.pointers.size === 1 && state.isPanning && state.startVb) {
        const dx = e.clientX - state.startClientX;
        const dy = e.clientY - state.startClientY;
        if (Math.hypot(dx, dy) > 4) {
          setIsDragging(true);
        }
        const scaleX = state.startVb.w / rect.width;
        const scaleY = state.startVb.h / rect.height;
        setViewBox({
          x: state.startVb.x - dx * scaleX,
          y: state.startVb.y - dy * scaleY,
          w: state.startVb.w,
          h: state.startVb.h,
        });
      } else if (state.pointers.size === 2 && state.pinchStartVb && state.pinchMidSvg) {
        const pts = Array.from(state.pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        const ratio = dist / state.pinchStartDist;

        const baseZoom = contentHeight / state.pinchStartVb.h;
        const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, baseZoom * ratio));
        const actualFactor = clampedZoom / baseZoom;

        const newW = state.pinchStartVb.w / actualFactor;
        const newH = state.pinchStartVb.h / actualFactor;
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
    state.pointers.delete(e.pointerId);
    if (state.pointers.size === 0) {
      state.isPanning = false;
      state.startVb = null;
      state.pinchStartVb = null;
      // Delay clearing isDragging slightly so click handlers can inspect it
      requestAnimationFrame(() => setIsDragging(false));
    } else if (state.pointers.size === 1) {
      const remaining = Array.from(state.pointers.values())[0];
      state.isPanning = true;
      state.startClientX = remaining.x;
      state.startClientY = remaining.y;
      state.startVb = { ...viewBoxRef.current };
    }
  }, []);

  const zoomPercent = Math.round((contentHeight / viewBox.h) * 100);

  return {
    containerRef,
    viewBox,
    viewBoxString: `${viewBox.x.toFixed(2)} ${viewBox.y.toFixed(2)} ${viewBox.w.toFixed(2)} ${viewBox.h.toFixed(2)}`,
    zoomPercent,
    isDragging,
    zoomIn,
    zoomOut,
    zoomToPoint,
    fitToBounds,
    bind: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerUp,
    },
  };
}
