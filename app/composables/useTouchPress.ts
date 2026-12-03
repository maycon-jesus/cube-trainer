export interface TouchPressOptions {
    /** Return `false` to ignore this touch. */
    onPress: (e: TouchEvent) => boolean | void
    onRelease?: (e: TouchEvent) => void
    /** Touch became a scroll/pinch or was cancelled by the browser. */
    onCancel?: () => void
    /** While true, small movements don't scroll the page. */
    lockScroll?: () => boolean
    /** Max movement (px) before the touch counts as a scroll. */
    tolerance?: number
}

/** Touch press/release that doesn't block page scrolling. Bind with `v-on="handlers"`. */
export function useTouchPress(options: TouchPressOptions) {
    const tolerance = options.tolerance ?? 10
    let startX = 0
    let startY = 0
    let tracking = false

    function cancel() {
        if (!tracking) return
        tracking = false
        options.onCancel?.()
    }

    function touchstart(e: TouchEvent) {
        if (e.touches.length > 1) {
            cancel()
            return
        }
        const touch = e.touches[0]
        if (!touch) return
        if (options.onPress(e) === false) return
        startX = touch.clientX
        startY = touch.clientY
        tracking = true
    }

    function touchmove(e: TouchEvent) {
        if (!tracking) return
        const touch = e.touches[0]
        if (!touch) return
        if (Math.hypot(touch.clientX - startX, touch.clientY - startY) > tolerance) {
            cancel()
        } else if (e.cancelable && options.lockScroll?.()) {
            e.preventDefault()
        }
    }

    function touchend(e: TouchEvent) {
        // Avoid emulated mouse/click events.
        if (e.cancelable) e.preventDefault()
        if (!tracking) return
        tracking = false
        options.onRelease?.(e)
    }

    return {
        cancel,
        handlers: { touchstart, touchmove, touchend, touchcancel: cancel },
    }
}
