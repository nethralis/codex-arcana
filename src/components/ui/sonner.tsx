"use client";

import type * as React from "react";
import { createPortal } from "react-dom";
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import {
  LANDSCAPE_COMPACT_TOAST_CLASSES,
  useLandscapePortalStore,
} from "@/components/ui/portal-container-context";

const Toaster = ({ toastOptions, style, className, ...props }: ToasterProps) => {
  const landscapeContainer = useLandscapePortalStore((s) => s.container);

  if (landscapeContainer) {
    return createPortal(
      <div
        data-landscape-toaster-wrapper="true"
        className="pointer-events-none absolute top-2 right-2 z-[75] h-auto w-[min(300px,46%)] max-w-[300px] bg-transparent"
      >
        <Sonner
          theme="dark"
          duration={4500}
          position="top-right"
          offset={0}
          mobileOffset={0}
          className={`toaster group pointer-events-none !static !inset-auto !m-0 !p-0 !h-auto !w-full !max-w-[300px] !bg-transparent !transform-none !z-auto ${className ?? ""}`}
          icons={{
            success: <CircleCheckIcon className="size-3.5 shrink-0 text-emerald-soft" />,
            info: <InfoIcon className="size-3.5 shrink-0 text-gold" />,
            warning: <TriangleAlertIcon className="size-3.5 shrink-0 text-gold-bright" />,
            error: <OctagonXIcon className="size-3.5 shrink-0 text-crimson-soft" />,
            loading: <Loader2Icon className="size-3.5 shrink-0 animate-spin text-gold" />,
          }}
          toastOptions={{
            ...toastOptions,
            className: `${LANDSCAPE_COMPACT_TOAST_CLASSES} !inset-auto shadow-lg ${toastOptions?.className ?? ""}`,
          }}
          style={
            {
              "--normal-bg": "var(--popover)",
              "--normal-text": "var(--popover-foreground)",
              "--normal-border": "var(--border)",
              "--border-radius": "var(--radius)",
              "--width": "280px",
              position: "static",
              width: "100%",
              maxWidth: "300px",
              height: "auto",
              background: "transparent",
              transform: "none",
              zIndex: "auto",
              pointerEvents: "none",
              ...style,
            } as React.CSSProperties
          }
          {...props}
        />
      </div>,
      landscapeContainer,
    );
  }

  return (
    <Sonner
      theme="dark"
      duration={4500}
      position="top-right"
      offset={{ top: 64, right: 16 }}
      mobileOffset={{ top: 56, right: 12, left: 12 }}
      className={`toaster group ${className ?? ""}`}
      icons={{
        success: <CircleCheckIcon className="size-4 text-emerald-soft" />,
        info: <InfoIcon className="size-4 text-gold" />,
        warning: <TriangleAlertIcon className="size-4 text-gold-bright" />,
        error: <OctagonXIcon className="size-4 text-crimson-soft" />,
        loading: <Loader2Icon className="size-4 animate-spin text-gold" />,
      }}
      toastOptions={toastOptions}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
          ...style,
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
