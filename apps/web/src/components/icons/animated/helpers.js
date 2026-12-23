import { useCallback, useRef } from "react";

export function joinClasses(...values) {
  return values.filter(Boolean).join(" ");
}

export const ANIMATED_ICON_WRAP_STYLE = Object.freeze({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  lineHeight: 0,
  flexShrink: 0,
});

export const ANIMATED_ICON_SVG_STYLE = Object.freeze({
  display: "block",
  flexShrink: 0,
});

// Wire on a parent <button> or <a> so hovering anywhere on the control animates the child icon.
export function useAnimatedIconHover() {
  const iconRef = useRef(null);
  const onMouseEnter = useCallback(() => { iconRef.current?.startAnimation?.(); }, []);
  const onMouseLeave = useCallback(() => { iconRef.current?.stopAnimation?.(); }, []);
  const onFocus = useCallback(() => { iconRef.current?.startAnimation?.(); }, []);
  const onBlur = useCallback(() => { iconRef.current?.stopAnimation?.(); }, []);
  return { iconRef, hoverProps: { onMouseEnter, onMouseLeave, onFocus, onBlur } };
}

// Keyed hover trigger helper for mapped lists (sidebar/dock/topbar nav items)
// without introducing extra wrapper DOM nodes.
export function useAnimatedIconMap() {
  const refs = useRef(new Map());
  const setRef = useCallback((key) => (node) => {
    if (node) refs.current.set(key, node);
    else refs.current.delete(key);
  }, []);
  const hoverProps = useCallback((key) => ({
    onMouseEnter: () => { refs.current.get(key)?.startAnimation?.(); },
    onMouseLeave: () => { refs.current.get(key)?.stopAnimation?.(); },
    onFocus: () => { refs.current.get(key)?.startAnimation?.(); },
    onBlur: () => { refs.current.get(key)?.stopAnimation?.(); },
  }), []);
  return { setRef, hoverProps };
}
