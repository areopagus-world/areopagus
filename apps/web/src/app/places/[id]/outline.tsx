import type { CSSProperties } from "react";
import type { Messages } from "@/i18n/messages";
import { areaKm2, outlinePath, PLACE_FRAME, type Boundary } from "@/places/boundary";
import type { DistrictList } from "@/places/districts";

const ember = "#ff4a1c";
const note: CSSProperties = { color: "#a39b8f", fontSize: 15, margin: "10px 0 0" };
const link: CSSProperties = { color: "inherit" };

/**
 * The limits of the place as its mapping agency draws them, with the districts inside them when
 * we keep them, and the sources under the picture.
 */
export function PlaceOutline({
  boundary,
  districts,
  name,
  t,
}: {
  boundary: Boundary;
  districts?: DistrictList | undefined;
  name: string;
  t: Messages;
}) {
  const { d, width, height } = outlinePath(boundary, PLACE_FRAME);
  if (!d) return null;
  return (
    <figure style={{ margin: "0 0 30px" }}>
      {districts ? (
        // Drawn ahead of time on the same frame as the outline; the hash renews the browser's copy.
        <img
          src={`/map/districts/${districts.place}.svg?v=${districts.picture.sha256.slice(0, 8)}`}
          width={districts.picture.width}
          height={districts.picture.height}
          alt={t.place.districtsPicture(name)}
          style={{
            display: "block",
            width: "100%",
            maxWidth: districts.picture.width,
            height: "auto",
          }}
        />
      ) : (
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
      )}
      <figcaption>
        <p style={note}>
          {t.place.outlineArea(Math.round(areaKm2(boundary)))}{" "}
          <a href={boundary.page} rel="noreferrer" style={link}>
            {t.place.outlineSource(boundary.attribution, boundary.licence)}
          </a>
        </p>
        {districts ? (
          <>
            <p style={note}>
              {t.place.districts(districts.districts.length)}{" "}
              <a href={districts.source.page} rel="noreferrer" style={link}>
                {t.place.outlineSource(districts.source.attribution, districts.source.licence)}
              </a>
            </p>
            <details style={{ ...note, margin: "6px 0 0" }}>
              <summary style={{ cursor: "pointer" }}>{t.place.districtsNames}</summary>
              <ul style={{ columns: "14em", padding: "0 0 0 1.2em", margin: "10px 0 0" }}>
                {districts.districts.map((district) => (
                  <li key={district.code}>{district.name}</li>
                ))}
              </ul>
            </details>
          </>
        ) : null}
      </figcaption>
    </figure>
  );
}
