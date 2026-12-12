import React, { useState, useRef, useEffect, useCallback } from 'react';
import { cn } from "@/lib/utils";

interface FloatingAIBubbleProps {
  children: React.ReactNode;
  storageKey?: string;
  onClick?: () => void;
}

interface Coordinates {
  x: number;
  y: number;
}

const DEFAULT_STORAGE_KEY = 'workhub_ai_widget_coords';
const MARGIN = 12; // Margin from viewport edges (px)
const WIDGET_SIZE = 58; // Standard widget diameter for boundary clamping
const DRAG_THRESHOLD = 10; // Pixels of movement required before initiating a drag

export function FloatingAIBubble({ 
  children, 
  storageKey = DEFAULT_STORAGE_KEY,
  onClick
}: FloatingAIBubbleProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Clamps coordinates strictly within viewport boundaries
  const clampCoordinates = useCallback((x: number, y: number, width = WIDGET_SIZE, height = WIDGET_SIZE): Coordinates => {
    if (typeof window === 'undefined') return { x, y };
    const maxX = Math.max(MARGIN, window.innerWidth - width - MARGIN);
    const maxY = Math.max(MARGIN, window.innerHeight - height - MARGIN);
    return {
      x: Math.min(Math.max(MARGIN, x), maxX),
      y: Math.min(Math.max(MARGIN, y), maxY),
    };
  }, []);

  // Default initial position (bottom right corner)
  const getDefaultPosition = useCallback((): Coordinates => {
    if (typeof window === 'undefined') return { x: 500, y: 500 };
    return clampCoordinates(
      window.innerWidth - WIDGET_SIZE - 24,
      window.innerHeight - WIDGET_SIZE - 36
    );
  }, [clampCoordinates]);

  // Initialize position from localStorage or fallback to default
  const [position, setPosition] = useState<Coordinates>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
            return clampCoordinates(parsed.x, parsed.y);
          }
        }
      } catch (err) {
        console.warn("Failed to parse saved AI widget coordinates:", err);
      }
    }
    return getDefaultPosition();
  });

  const [isDragging, setIsDragging] = useState(false);
  
  // Tracking drag state
  const dragStartPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStartPosRef = useRef<Coordinates>({ x: 0, y: 0 });
  const hasMovedRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const justTriggeredRef = useRef(false);

  // Deduplicated trigger to ensure exactly one open/toggle per tap or click
  const triggerClick = useCallback(() => {
    if (hasMovedRef.current || justTriggeredRef.current) return;
    justTriggeredRef.current = true;
    setTimeout(() => {
      justTriggeredRef.current = false;
    }, 250);
    onClick?.();
  }, [onClick]);

  // Keep widget in viewport on window resize or mobile orientation change
  useEffect(() => {
    const handleResize = () => {
      setPosition(prev => {
        const node = containerRef.current;
        const width = node ? node.offsetWidth : WIDGET_SIZE;
        const height = node ? node.offsetHeight : WIDGET_SIZE;
        const clamped = clampCoordinates(prev.x, prev.y, width, height);
        try {
          localStorage.setItem(storageKey, JSON.stringify(clamped));
        } catch {}
        return clamped;
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [clampCoordinates, storageKey]);

  // Pointer Down: Record start position (do NOT capture pointer yet to preserve native tap/click)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    hasMovedRef.current = false;
    dragStartPointerRef.current = { x: e.clientX, y: e.clientY };
    dragStartPosRef.current = { ...position };
    pointerIdRef.current = e.pointerId;
  };

  // Pointer Move: Only start dragging once threshold is crossed
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;

    const dx = e.clientX - dragStartPointerRef.current.x;
    const dy = e.clientY - dragStartPointerRef.current.y;
    const distance = Math.hypot(dx, dy);

    // Only engage drag and capture pointer if moved beyond threshold
    if (!hasMovedRef.current && distance > DRAG_THRESHOLD) {
      hasMovedRef.current = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    }

    if (hasMovedRef.current) {
      const node = containerRef.current;
      const width = node ? node.offsetWidth : WIDGET_SIZE;
      const height = node ? node.offsetHeight : WIDGET_SIZE;

      const rawX = dragStartPosRef.current.x + dx;
      const rawY = dragStartPosRef.current.y + dy;

      const clamped = clampCoordinates(rawX, rawY, width, height);
      setPosition(clamped);
    }
  };

  // Pointer Up: Release capture and trigger click if not dragged
  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current === e.pointerId) {
      if (hasMovedRef.current) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {}
      }
      pointerIdRef.current = null;
    }

    if (hasMovedRef.current) {
      setIsDragging(false);

      // Persist coordinates across page navigation and reloads
      try {
        localStorage.setItem(storageKey, JSON.stringify(position));
      } catch (err) {
        console.warn("Failed to persist AI widget position:", err);
      }

      // Briefly preserve hasMoved flag to suppress any trailing click events
      setTimeout(() => {
        hasMovedRef.current = false;
      }, 100);
    } else {
      // User tapped or clicked cleanly without dragging
      triggerClick();
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current === e.pointerId) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      pointerIdRef.current = null;
    }
    setIsDragging(false);
    hasMovedRef.current = false;
  };

  return (
    <div
      ref={containerRef}
      role="button"
      tabIndex={0}
      aria-label="AI Assistant"
      className={cn(
        "fixed top-0 left-0 z-[9999] touch-none select-none outline-none",
        isDragging ? "cursor-grabbing scale-105" : "cursor-grab hover:scale-105",
        "will-change-transform"
      )}
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        transition: isDragging ? 'none' : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onClick={(e) => {
        if (hasMovedRef.current) {
          e.stopPropagation();
          e.preventDefault();
          return;
        }
        triggerClick();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerClick();
        }
      }}
    >
      <div className="relative flex items-center justify-center">
        {children}
      </div>
    </div>
  );
}
