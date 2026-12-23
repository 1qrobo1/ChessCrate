// Adapted from lucide-animated (https://github.com/pqoqubbw/icons, MIT)
// Icon: compass
// Converted to plain JS + LazyMotion (m.*) with centered <span aria-hidden="true">.

import { m, useAnimation } from "motion/react";
import { forwardRef, useCallback, useImperativeHandle, useRef } from "react";

import { ANIMATED_ICON_SVG_STYLE, ANIMATED_ICON_WRAP_STYLE, joinClasses } from "./helpers.js";

const CompassIcon = forwardRef(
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
          <circle cx="12" cy="12" r="10" />
          <m.polygon
            animate={controls}
            points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"
            transition={{
              type: "spring",
              stiffness: 120,
              damping: 15,
            }}
            variants={{
              normal: {
                rotate: 0,
              },
              animate: {
                rotate: 360,
              },
            }}
          />
        </svg>
      </span>
    );
  }
);

CompassIcon.displayName = "CompassIcon";

export { CompassIcon };
