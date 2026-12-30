import { useId } from "react";

// A drawn stand-in for the tenant's photos: the same corner, with a stain that grows.
export default function CeilingPhoto({ size }: { size: "small" | "large" }) {
  const id = useId();
  const scale = size === "small" ? 0.62 : 1.25;
  return (
    <svg
      className="photo" viewBox="0 0 160 100" role="img"
      aria-label={size === "small" ? "Bedroom ceiling with a small brown water stain" : "The same ceiling, with the stain about twice as wide"}
    >
      <defs>
        <filter id={id} x="-40%" y="-40%" width="180%" height="180%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="8" />
          <feDisplacementMap in="SourceGraphic" scale="16" />
        </filter>
      </defs>
      <rect width="160" height="100" fill="#ece7dc" />
      <path d="M0 74 118 62 160 100 0 100Z" fill="#cfc8b9" />
      <path d="M118 62 160 34 160 100Z" fill="#b9b1a1" />
      <path d="M0 74 118 62 160 34" fill="none" stroke="#f8f5ee" strokeWidth="3" />
      <g transform={`translate(72 34) scale(${scale})`} filter={`url(#${id})`}>
        <ellipse rx="37" ry="19" fill="#c79b5d" opacity=".55" />
        <ellipse rx="37" ry="19" fill="none" stroke="#8a5a22" strokeWidth="2" opacity=".7" />
        <ellipse cx="-3" cy="1" rx="25" ry="12" fill="#b07d3c" opacity=".55" />
        <ellipse cx="-4" cy="1" rx="12" ry="6" fill="#7d4f1c" opacity=".6" />
      </g>
    </svg>
  );
}
