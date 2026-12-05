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

  const toasterNode = (
    <Sonner
      theme="dark"
      duration={4500}
      position={landscapeContainer ? "top-center" : props.position}
      className={
        landscapeContainer
          ? `toaster group !absolute ${className ?? ""}`
          : `toaster group ${className ?? ""}`
      }
      icons={{
        success: <CircleCheckIcon className="size-4 text-emerald-soft" />,
        info: <InfoIcon className="size-4 text-gold" />,
        warning: <TriangleAlertIcon className="size-4 text-gold-bright" />,
        error: <OctagonXIcon className="size-4 text-crimson-soft" />,
        loading: <Loader2Icon className="size-4 animate-spin text-gold" />,
      }}
      toastOptions={{
        ...toastOptions,
        className: landscapeContainer
          ? `${LANDSCAPE_COMPACT_TOAST_CLASSES} ${toastOptions?.className ?? ""}`
          : toastOptions?.className,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
          ...(landscapeContainer ? { position: "absolute" } : {}),
          ...style,
        } as React.CSSProperties
      }
      {...props}
    />
  );

  if (landscapeContainer) {
    return createPortal(toasterNode, landscapeContainer);
  }

  return toasterNode;
};

export { Toaster };
