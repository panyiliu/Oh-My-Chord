"use client";

import {
  autoUpdate,
  flip,
  FloatingFocusManager,
  FloatingPortal,
  offset,
  shift,
  size,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from "@floating-ui/react";
import { type CSSProperties, type ReactNode, useEffect } from "react";

type FloatingPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reference: HTMLElement | null;
  children: ReactNode;
  className?: string;
  placement?: "bottom-end" | "top-end" | "bottom-start" | "top-start";
  maxHeight?: number;
  zIndex?: number;
};

export function FloatingPanel({
  open,
  onOpenChange,
  reference,
  children,
  className,
  placement = "bottom-end",
  maxHeight = 224,
  zIndex = 100,
}: FloatingPanelProps) {
  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange,
    placement,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(8),
      flip({ padding: 8 }),
      shift({ padding: 8 }),
      size({
        padding: 8,
        apply({ availableHeight, elements }) {
          const capped = Math.max(120, Math.min(maxHeight, availableHeight));
          elements.floating.style.maxHeight = `${Math.floor(capped)}px`;
        },
      }),
    ],
  });

  useEffect(() => {
    refs.setReference(reference);
  }, [reference, refs]);

  const dismiss = useDismiss(context, { outsidePress: true, escapeKey: true });
  const role = useRole(context, { role: "dialog" });
  const click = useClick(context, { enabled: false });

  const { getFloatingProps } = useInteractions([dismiss, role, click]);

  if (!open || !reference) return null;

  const mergedStyle: CSSProperties = {
    ...floatingStyles,
    zIndex,
  };

  return (
    <FloatingPortal>
      <FloatingFocusManager context={context} modal={false} returnFocus>
        <div
          ref={refs.setFloating}
          style={mergedStyle}
          className={className}
          {...getFloatingProps()}
        >
          {children}
        </div>
      </FloatingFocusManager>
    </FloatingPortal>
  );
}
