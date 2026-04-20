"use client";

import { useCallback, useRef, type RefObject } from "react";

type LinkedScrollRefs = {
  leftRef: RefObject<HTMLElement | null>;
  rightRef: RefObject<HTMLElement | null>;
};

export function useLinkedScroll({ leftRef, rightRef }: LinkedScrollRefs) {
  const source = useRef<"none" | "left" | "right">("none");

  const syncFromLeft = useCallback(() => {
    const left = leftRef.current;
    const right = rightRef.current;
    if (!left || !right) return;
    if (source.current === "right") {
      source.current = "none";
      return;
    }
    source.current = "left";
    const leftMax = left.scrollHeight - left.clientHeight;
    const rightMax = right.scrollHeight - right.clientHeight;
    const ratio = leftMax <= 0 ? 0 : left.scrollTop / leftMax;
    right.scrollTop = rightMax <= 0 ? 0 : ratio * rightMax;
    requestAnimationFrame(() => {
      source.current = "none";
    });
  }, [leftRef, rightRef]);

  const syncFromRight = useCallback(() => {
    const left = leftRef.current;
    const right = rightRef.current;
    if (!left || !right) return;
    if (source.current === "left") {
      source.current = "none";
      return;
    }
    source.current = "right";
    const leftMax = left.scrollHeight - left.clientHeight;
    const rightMax = right.scrollHeight - right.clientHeight;
    const ratio = rightMax <= 0 ? 0 : right.scrollTop / rightMax;
    left.scrollTop = leftMax <= 0 ? 0 : ratio * leftMax;
    requestAnimationFrame(() => {
      source.current = "none";
    });
  }, [leftRef, rightRef]);

  return { syncFromLeft, syncFromRight };
}
