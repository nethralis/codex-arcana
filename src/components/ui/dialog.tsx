"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { XIcon } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { Button } from "@/components/ui/button"
import {
  LANDSCAPE_COMPACT_DIALOG_CLASSES,
  useLandscapePortalStore,
} from "@/components/ui/portal-container-context"
import { isIsolatedNotificationTarget } from "@/lib/ui/notification-isolation"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/65 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
        className
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  draggable = true,
  style,
  onPointerDownOutside,
  onInteractOutside,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  draggable?: boolean
}) {
  const landscapeContainer = useLandscapePortalStore((s) => s.container)
  const isFullscreenMap = useLandscapePortalStore((s) => s.isFullscreen)
  const incrementOpenModal = useLandscapePortalStore((s) => s.incrementOpenModal)
  const decrementOpenModal = useLandscapePortalStore((s) => s.decrementOpenModal)

  React.useEffect(() => {
    incrementOpenModal()
    return () => decrementOpenModal()
  }, [incrementOpenModal, decrementOpenModal])
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const [dragOffset, setDragOffset] = React.useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  })
  const [isDragging, setIsDragging] = React.useState(false)
  const dragRef = React.useRef<{
    pointerId: number
    startX: number
    startY: number
    origX: number
    origY: number
    maxDx: number
    maxDy: number
  } | null>(null)

  const canDrag = draggable && !landscapeContainer

  // Reset drag offset cleanly when viewport resizes down to mobile
  React.useEffect(() => {
    if (!canDrag) return
    function handleResize() {
      if (window.innerWidth < 768) {
        setDragOffset({ x: 0, y: 0 })
        setIsDragging(false)
        dragRef.current = null
      }
    }
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [canDrag])

  function handleDragPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!canDrag) return
    if (e.pointerType === "touch") return
    if (typeof window === "undefined" || window.innerWidth < 768) return
    if (e.button !== 0) return

    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)

    const rect = contentRef.current?.getBoundingClientRect()
    const modalW = rect?.width ?? 448
    const modalH = rect?.height ?? 420
    const vw = window.innerWidth
    const vh = window.innerHeight
    const maxDx = Math.max(0, Math.floor((vw - Math.min(modalW, vw - 24)) / 2) - 12)
    const maxDy = Math.max(0, Math.floor((vh - Math.min(modalH, vh - 24)) / 2) - 12)

    setIsDragging(true)
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: dragOffset.x,
      origY: dragOffset.y,
      maxDx,
      maxDy,
    }
  }

  function handleDragPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    e.stopPropagation()
    const nextX = Math.max(
      -drag.maxDx,
      Math.min(drag.maxDx, drag.origX + (e.clientX - drag.startX)),
    )
    const nextY = Math.max(
      -drag.maxDy,
      Math.min(drag.maxDy, drag.origY + (e.clientY - drag.startY)),
    )
    setDragOffset({ x: Math.round(nextX), y: Math.round(nextY) })
  }

  function handleDragPointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    e.stopPropagation()
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    dragRef.current = null
    setIsDragging(false)
  }

  const effectiveTransform = canDrag
    ? `translate3d(calc(-50% + ${dragOffset.x}px), calc(-50% + ${dragOffset.y}px), 0)`
    : "translate3d(-50%, -50%, 0)"

  return (
    <DialogPortal
      data-slot="dialog-portal"
      container={landscapeContainer ?? undefined}
    >
      <DialogOverlay className={landscapeContainer ? "absolute inset-0" : undefined} />
      <DialogPrimitive.Content
        ref={contentRef}
        data-slot="dialog-content"
        style={{
          WebkitOverflowScrolling: "touch",
          ...style,
          transform: effectiveTransform,
        }}
        className={cn(
          landscapeContainer ? "absolute" : "fixed",
          "top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] max-h-[92%] overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden gap-4 rounded-lg border bg-background p-6 shadow-lg duration-200 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:max-w-lg",
          isDragging && "transition-none duration-0 select-none",
          isFullscreenMap && "battle-map-no-select select-none",
          landscapeContainer && LANDSCAPE_COMPACT_DIALOG_CLASSES,
          className
        )}
        onPointerDownOutside={(e) => {
          if (
            isIsolatedNotificationTarget(e.target) ||
            isIsolatedNotificationTarget(e.detail?.originalEvent?.target)
          ) {
            e.preventDefault()
            return
          }
          onPointerDownOutside?.(e)
        }}
        onInteractOutside={(e) => {
          if (
            isIsolatedNotificationTarget(e.target) ||
            isIsolatedNotificationTarget(e.detail?.originalEvent?.target)
          ) {
            e.preventDefault()
            return
          }
          onInteractOutside?.(e)
        }}
        {...props}
      >
        {canDrag && (
          <div
            data-slot="dialog-drag-handle"
            aria-hidden="true"
            onPointerDown={handleDragPointerDown}
            onPointerMove={handleDragPointerMove}
            onPointerUp={handleDragPointerEnd}
            onPointerCancel={handleDragPointerEnd}
            className="hidden md:flex absolute top-0 left-12 right-12 z-20 h-5 cursor-grab active:cursor-grabbing items-center justify-center select-none touch-none group/handle"
          >
            <span className="h-1 w-10 rounded-full bg-gold/35 transition-colors group-hover/handle:bg-gold/65 group-active/handle:bg-gold-bright" />
          </div>
        )}
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            type="button"
            data-slot="dialog-close"
            className={cn(
              "absolute z-30 pointer-events-auto cursor-pointer touch-manipulation flex items-center justify-center rounded-full opacity-80 ring-offset-background transition-all hover:bg-surface/80 hover:opacity-100 active:scale-95 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none data-[state=open]:bg-accent/30 data-[state=open]:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
              landscapeContainer
                ? "top-1.5 right-1.5 size-8 min-h-[32px] min-w-[32px]"
                : "top-2.5 right-2.5 size-9 min-h-[36px] min-w-[36px]"
            )}
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2 text-center sm:text-left", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Close</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-lg leading-none font-semibold", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
