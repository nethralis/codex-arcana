"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { cn } from "@/lib/utils"
import { Popover as PopoverPrimitive } from "radix-ui"
import { useLandscapePortalStore } from "@/components/ui/portal-container-context"

interface LandscapePopoverContextValue {
  active: boolean
  container: HTMLElement | null
  open: boolean
  setOpen: (next: boolean) => void
}

const LandscapePopoverContext =
  React.createContext<LandscapePopoverContextValue>({
    active: false,
    container: null,
    open: false,
    setOpen: () => undefined,
  })

/** Tracks nesting depth so child popovers (e.g. GlossaryTerm inside SpellDetailTooltip) ALWAYS stack above their parent! */
const PopoverDepthContext = React.createContext<number>(0)

function Popover({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  children,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  const landscapeContainer = useLandscapePortalStore((s) => s.container)
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const isControlled = controlledOpen !== undefined
  const currentOpen = isControlled ? controlledOpen : uncontrolledOpen

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!isControlled) setUncontrolledOpen(next)
      onOpenChange?.(next)
    },
    [isControlled, onOpenChange],
  )

  if (landscapeContainer) {
    return (
      <LandscapePopoverContext.Provider
        value={{
          active: true,
          container: landscapeContainer,
          open: currentOpen,
          setOpen,
        }}
      >
        {children}
      </LandscapePopoverContext.Provider>
    )
  }

  return (
    <LandscapePopoverContext.Provider
      value={{
        active: false,
        container: null,
        open: currentOpen,
        setOpen,
      }}
    >
      <PopoverPrimitive.Root
        data-slot="popover"
        open={controlledOpen}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        {...props}
      >
        {children}
      </PopoverPrimitive.Root>
    </LandscapePopoverContext.Provider>
  )
}

function PopoverTrigger({
  asChild,
  onClick,
  children,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  const ctx = React.useContext(LandscapePopoverContext)

  if (ctx.active) {
    const handleToggle: React.MouseEventHandler<HTMLElement> = (e) => {
      onClick?.(e as React.MouseEvent<HTMLButtonElement>)
      if (!e.defaultPrevented) {
        ctx.setOpen(!ctx.open)
      }
    }

    if (asChild && React.isValidElement(children)) {
      const childEl = children as React.ReactElement<{
        onClick?: React.MouseEventHandler<HTMLElement>
      }>
      return React.cloneElement(childEl, {
        onClick: (e: React.MouseEvent<HTMLElement>) => {
          childEl.props.onClick?.(e)
          handleToggle(e)
        },
      })
    }

    return (
      <button
        type="button"
        data-slot="popover-trigger"
        onClick={handleToggle}
        {...props}
      >
        {children}
      </button>
    )
  }

  return (
    <PopoverPrimitive.Trigger
      data-slot="popover-trigger"
      asChild={asChild}
      onClick={onClick}
      {...props}
    >
      {children}
    </PopoverPrimitive.Trigger>
  )
}

function PopoverContent({
  className,
  align = "center",
  sideOffset = 4,
  collisionPadding = 16,
  style,
  children,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  const ctx = React.useContext(LandscapePopoverContext)
  const depth = React.useContext(PopoverDepthContext)
  const isFullscreen = useLandscapePortalStore((s) => s.isFullscreen)

  // Every nested popover increments z-index (+12 per depth) so child GlossaryTerms
  // (e.g. "Abjuration" inside "Shield") ALWAYS render cleanly in front of parent popovers.
  const nestedZIndex = (ctx.active ? 85 : 65) + depth * 12

  React.useEffect(() => {
    if (!ctx.active || !ctx.open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        ctx.setOpen(false)
      }
    }
    document.addEventListener("keydown", onKeyDown, true)
    return () => document.removeEventListener("keydown", onKeyDown, true)
  }, [ctx])

  // Inside CSS-Rotated Landscape Fullscreen, render directly inside the rotated container
  // without Radix Floating-UI viewport transforms so popovers NEVER tilt, squish, or go pointer-dead!
  if (ctx.active && ctx.container) {
    if (!ctx.open) return null
    return createPortal(
      <div
        role="presentation"
        data-isolated-notification="true"
        style={{ zIndex: nestedZIndex }}
        onPointerDown={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          ctx.setOpen(false)
        }}
        className="battle-map-no-select select-none pointer-events-auto absolute inset-0 flex items-center justify-center bg-black/45 p-3"
      >
        <div
          role="dialog"
          data-slot="popover-content"
          data-isolated-notification="true"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{ ...style, WebkitOverflowScrolling: "touch" }}
          className={cn(
            "relative z-10 pointer-events-auto rounded-lg border border-gold/45 bg-popover !p-2 text-[11px] text-popover-foreground shadow-2xl outline-hidden overflow-y-auto overscroll-contain touch-pan-y [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            className,
            "!w-[min(19rem,74%)] !max-w-[78%] !max-h-[82%]",
          )}
        >
          <PopoverDepthContext.Provider value={depth + 1}>
            {children}
          </PopoverDepthContext.Provider>
        </div>
      </div>,
      ctx.container,
    )
  }

  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        style={{ ...style, zIndex: nestedZIndex }}
        className={cn(
          "w-72 max-h-[65dvh] overflow-y-auto origin-(--radix-popover-content-transform-origin) overscroll-contain touch-pan-y [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-md border bg-popover p-4 text-popover-foreground shadow-md outline-hidden data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          isFullscreen && "battle-map-no-select select-none !p-2.5 text-[11px] !max-w-[min(19rem,84vw)] !max-h-[65dvh]",
          className,
        )}
        {...props}
      >
        <PopoverDepthContext.Provider value={depth + 1}>
          {children}
        </PopoverDepthContext.Provider>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  )
}

function PopoverAnchor({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-1 text-sm", className)}
      {...props}
    />
  )
}

function PopoverTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <div
      data-slot="popover-title"
      className={cn("font-medium", className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="popover-description"
      className={cn("text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverAnchor,
  PopoverHeader,
  PopoverTitle,
  PopoverDescription,
}
