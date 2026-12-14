import type { Messages } from "@/i18n/messages";
import { areaKm2, outlinePath, type Boundary } from "@/places/boundary";

const ember = "#ff4a1c";

/** The limits of the place as its mapping agency draws them, with the source under the picture. */
export function PlaceOutline({
  boundary,
  name,
  t,
}: {
  boundary: Boundary;
  name: string;
  t: Messages;
}) {
  const { d, width, height } = outlinePath(boundary, { width: 560, maxHeight: 420, pad: 6 });
  if (!d) return null;
  return (
    <figure style={{ margin: "0 0 30px" }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t.place.outline(name)}
        style={{ display: "block", width: "100%", maxWidth: width, height: "auto" }}
      >
        <path
          d={d}
          fill={ember}
          fillOpacity={0.08}
          fillRule="evenodd"
          stroke={ember}
          strokeWidth={1.5}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <figcaption style={{ color: "#a39b8f", fontSize: 15, margin: "10px 0 0" }}>
        {t.place.outlineArea(Math.round(areaKm2(boundary)))}{" "}
        <a href={boundary.page} rel="noreferrer" style={{ color: "inherit" }}>
          {t.place.outlineSource(boundary.attribution, boundary.licence)}
        </a>
      </figcaption>
    </figure>
  );
}
