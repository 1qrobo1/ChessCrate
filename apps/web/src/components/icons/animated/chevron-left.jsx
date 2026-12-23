// Adapted from lucide-animated (https://github.com/pqoqubbw/icons, MIT)
// Icon: chevron-left
// Converted to plain JS + LazyMotion (m.*) with centered <span aria-hidden="true">.

import { m, useAnimation } from "motion/react";
import { forwardRef, useCallback, useImperativeHandle, useRef } from "react";

import { ANIMATED_ICON_SVG_STYLE, ANIMATED_ICON_WRAP_STYLE, joinClasses } from "./helpers.js";

const DEFAULT_TRANSITION = {
  times: [0, 0.4, 1],
  duration: 0.5,
};

const ChevronLeftIcon = forwardRef(
  ({ onMouseEnter, onMouseLeave, className, size = 18, strokeWidth = 2, style, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);

    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });

    const handleMouseEnter = useCallback(
      (e) => {
        if (isControlledRef.current) {
          onMouseEnter?.(e);
        } else {
          controls.start("animate");
        }
      },
      [controls, onMouseEnter]
    );

    const handleMouseLeave = useCallback(
      (e) => {
        if (isControlledRef.current) {
          onMouseLeave?.(e);
        } else {
          controls.start("normal");
        }
      },
      [controls, onMouseLeave]
    );

    return (
      <span
        aria-hidden="true"
        className={joinClasses("occ-anim-icon", className)}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={style ? { ...ANIMATED_ICON_WRAP_STYLE, ...style } : ANIMATED_ICON_WRAP_STYLE}
        {...props}
      >
        <svg style={ANIMATED_ICON_SVG_STYLE}
          fill="none"
          height={size}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          viewBox="0 0 24 24"
          width={size}
          xmlns="http://www.w3.org/2000/svg"
        >
          <m.path
            animate={controls}
            d="m15 18-6-6 6-6"
            transition={DEFAULT_TRANSITION}
            variants={{
              normal: { x: 0 },
              animate: { x: [0, -2, 0] },
            }}
          />
        </svg>
      </span>
    );
  }
);

ChevronLeftIcon.displayName = "ChevronLeftIcon";

export { ChevronLeftIcon };
