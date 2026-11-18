import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/** The nearest ancestor that scrolls, or `null` for the viewport. */
const scrollParent = (element: Element) => {
    for (
        let at = element.parentElement;
        at !== null && at !== document.body;
        at = at.parentElement
    ) {
        if (/auto|scroll/.test(getComputedStyle(at).overflowY)) {
            return at
        }
    }
    return null
}

/**
 * Of the headings with these ids, in page order, the last one at or above a line a third of the way down the scroll
 * container: the one the reader is in. Before any has reached the line, the first. Scrolled to the end, where a short
 * last section cannot reach the line, the one in view that last took focus (a jump's), else the last one in view. A
 * heading not on the page yet is followed once it appears.
 */
export const useCurrentAnchor = (
    anchorIds: readonly string[]
): string | undefined => {
    const [passed, setPassed] = useState<ReadonlySet<string>>(new Set())
    const [lastInView, setLastInView] = useState<string>()
    // The heading that last took focus, as a jump gives it.
    const jumped = useRef<string>(undefined)
    // Bumped when a heading that was missing appears, to follow it too.
    const [appeared, setAppeared] = useState(0)
    const key = anchorIds.join(' ')
    useEffect(() => {
        const headings = anchorIds.flatMap(
            (id) => document.getElementById(id) ?? []
        )
        // A heading rendered later, such as once a host's query answers.
        const missing = anchorIds.filter(
            (id) => document.getElementById(id) === null
        )
        const appearing =
            missing.length === 0
                ? undefined
                : new MutationObserver(() => {
                      if (
                          missing.some(
                              (id) => document.getElementById(id) !== null
                          )
                      ) {
                          setAppeared((count) => count + 1)
                      }
                  })
        appearing?.observe(document.body, { childList: true, subtree: true })
        const [first] = headings
        if (first === undefined) {
            return () => appearing?.disconnect()
        }
        const root = scrollParent(first)
        const box =
            root ?? document.scrollingElement ?? document.documentElement
        const atEnd = () => {
            // Not scrolled at all is the top, even when everything fits.
            const end =
                box.scrollTop > 0 &&
                box.scrollTop + box.clientHeight >= box.scrollHeight - 1
            const top = root?.getBoundingClientRect().top ?? 0
            const bottom = root?.getBoundingClientRect().bottom ?? innerHeight
            const inView = headings.filter((heading) => {
                const rect = heading.getBoundingClientRect()
                return (
                    heading.isConnected &&
                    rect.bottom > top &&
                    rect.top < bottom
                )
            })
            // A jump there marks it, though the last in view is further on.
            const chosen =
                inView.find(({ id }) => id === jumped.current) ?? inView.pop()
            setLastInView(end ? chosen?.id : undefined)
        }
        // A jump that scrolls nothing at the end is seen by the focus it moves.
        const focused = ({ target }: FocusEvent) => {
            if (target instanceof Element && anchorIds.includes(target.id)) {
                jumped.current = target.id
                atEnd()
            }
        }
        document.addEventListener('focusin', focused)
        const scroller = root ?? window
        scroller.addEventListener('scroll', atEnd, { passive: true })
        atEnd()
        const observer = new IntersectionObserver(
            (entries) =>
                setPassed((before) => {
                    const next = new Set(before)
                    for (const { target, isIntersecting } of entries) {
                        if (isIntersecting) {
                            next.add(target.id)
                        } else {
                            next.delete(target.id)
                        }
                    }
                    return next
                }),
            {
                root,
                // Everything above the line intersects, so a heading that jumps past it in one frame still changes.
                rootMargin: '100000px 0px -67% 0px',
            }
        )
        for (const heading of headings) {
            observer.observe(heading)
        }
        return () => {
            appearing?.disconnect()
            observer.disconnect()
            scroller.removeEventListener('scroll', atEnd)
            document.removeEventListener('focusin', focused)
        }
        // oxlint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `anchorIds`, which may be a new array each render
    }, [key, appeared])
    return (
        lastInView ??
        [...anchorIds].reverse().find((id) => passed.has(id)) ??
        anchorIds[0]
    )
}

/**
 * When the heading that holds focus leaves the page, as when a rule hides its section, focus goes on to the next of
 * these headings still on the page, or else the one before. `anchorIds` are an outline's headings in page order, shown
 * or not. Its effect runs before those of components above it, such as the form's own move to the next field.
 */
export const useHeadingFocusMovesOn = (anchorIds: readonly string[]) => {
    const focused = useRef<string>(undefined)
    useEffect(() => {
        const track = ({ target }: FocusEvent) => {
            focused.current = target instanceof Element ? target.id : undefined
        }
        document.addEventListener('focusin', track)
        return () => document.removeEventListener('focusin', track)
    }, [])
    useLayoutEffect(() => {
        const active = document.activeElement
        const at = anchorIds.indexOf(focused.current ?? '')
        if (
            at === -1 ||
            (active !== null && active !== document.body) ||
            document.getElementById(anchorIds[at] ?? '') !== null
        ) {
            return
        }
        for (const id of [
            ...anchorIds.slice(at + 1),
            ...anchorIds.slice(0, at).reverse(),
        ]) {
            const heading = document.getElementById(id)
            if (heading !== null) {
                heading.focus()
                return
            }
        }
    })
}

/**
 * Scrolls the element with this id to the top, smoothly unless the user prefers reduced motion, and moves focus to it,
 * making it focusable from script if it is not. Ids are looked up as they are: React's ids hold colons.
 */
export const jumpTo = (anchorId: string): void => {
    const heading = document.getElementById(anchorId)
    if (heading === null) {
        return
    }
    const instant = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches
    heading.scrollIntoView({
        behavior: instant ? 'instant' : 'smooth',
        block: 'start',
    })
    if (!heading.hasAttribute('tabindex') && heading.tabIndex < 0) {
        heading.tabIndex = -1
    }
    // Without its own scroll, which would cut the smooth one short.
    heading.focus({ preventScroll: true })
}
