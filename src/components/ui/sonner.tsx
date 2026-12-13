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

const Toaster = ({
  toastOptions,
  style,
  className,
  position,
  ...props
}: ToasterProps) => {
  const landscapeContainer = useLandscapePortalStore((s) => s.container);
  const isFullscreenMap = useLandscapePortalStore((s) => s.isFullscreen);

  if (landscapeContainer) {
    return createPortal(
      <div
        data-landscape-toaster-wrapper="true"
        className="pointer-events-none absolute top-11 left-1/2 -translate-x-1/2 z-[75] h-auto w-[min(275px,62%)] max-w-[275px] bg-transparent"
      >
        <Sonner
          {...props}
          closeButton={false}
          theme="dark"
          duration={2000}
          position="top-center"
          offset={0}
          mobileOffset={0}
          className={`toaster group pointer-events-none !static !inset-auto !m-0 !p-0 !h-auto !w-full !max-w-[275px] !bg-transparent !transform-none !z-auto ${className ?? ""}`}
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
              "--border-radius": "9999px",
              "--width": "275px",
              position: "static",
              width: "100%",
              maxWidth: "275px",
              height: "auto",
              background: "transparent",
              transform: "none",
              zIndex: "auto",
              pointerEvents: "none",
              ...style,
            } as React.CSSProperties
          }
        />
      </div>,
      landscapeContainer,
    );
  }

  return (
    <Sonner
      {...props}
      closeButton={isFullscreenMap ? false : props.closeButton}
      theme="dark"
      duration={isFullscreenMap ? 2000 : 3000}
      position={isFullscreenMap ? "top-center" : (position ?? "top-right")}
      offset={isFullscreenMap ? { top: 44 } : { top: 64, right: 16 }}
      mobileOffset={isFullscreenMap ? { top: 40, left: 16, right: 16 } : { top: 56, right: 12, left: 12 }}
      className={`toaster group pointer-events-none ${isFullscreenMap ? "" : "[&_[data-sonner-toast]]:pointer-events-auto [&_[data-close-button]]:pointer-events-auto [&_[data-close-button]]:cursor-pointer [&_[data-close-button]]:z-20 [&_[data-close-button]]:touch-manipulation"} ${className ?? ""}`}
      icons={{
        success: <CircleCheckIcon className="size-4 text-emerald-soft" />,
        info: <InfoIcon className="size-4 text-gold" />,
        warning: <TriangleAlertIcon className="size-4 text-gold-bright" />,
        error: <OctagonXIcon className="size-4 text-crimson-soft" />,
        loading: <Loader2Icon className="size-4 animate-spin text-gold" />,
      }}
      toastOptions={
        isFullscreenMap
          ? {
              ...toastOptions,
              className: `!w-auto !max-w-[min(300px,80vw)] !rounded-full !py-1 !px-3 !text-[11px] !leading-tight pointer-events-none shadow-lg ${toastOptions?.className ?? ""}`,
            }
          : {
              ...toastOptions,
              className: `pointer-events-auto ${toastOptions?.className ?? ""}`,
            }
      }
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": isFullscreenMap ? "9999px" : "var(--radius)",
          ...style,
        } as React.CSSProperties
      }
    />
  );
};

export { Toaster };
