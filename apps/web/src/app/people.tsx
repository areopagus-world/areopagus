import type { ReactNode } from "react";
import type { Person } from "@/follows/store";
import { PORTRAIT_SIDE } from "@/spaces/portrait";

/** The first letter of a name, for a capsule without a portrait. */
function initial(name: string): string {
  return [...name.trim()][0]?.toUpperCase() ?? "";
}

/** The face of a capsule in a list: its portrait, or the first letter of its name in a frame. */
export function Face({ person, size }: { person: Person; size: number | "fill" }) {
  const box =
    size === "fill"
      ? ({ width: "100%", height: "auto", aspectRatio: "1 / 1" } as const)
      : ({ width: size, height: size, flex: "none" } as const);
  return person.portrait ? (
    <img
      src={`/${person.handle}/portrait?v=${person.portrait}`}
      alt=""
      width={PORTRAIT_SIDE}
      height={PORTRAIT_SIDE}
      loading="lazy"
      style={{ display: "block", objectFit: "cover", ...box }}
    />
  ) : (
    <span
      aria-hidden="true"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxSizing: "border-box",
        border: "2px solid var(--line)",
        fontFamily: "Unbounded, system-ui, sans-serif",
        fontWeight: 800,
        fontSize: size === "fill" ? 30 : 22,
        ...box,
      }}
    >
      {initial(person.name)}
    </span>
  );
}

/** People as a grid of faces with names, for the public page of a capsule. No numbers anywhere. */
export function PeopleGrid({ people }: { people: Person[] }) {
  return (
    <ul
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))",
        gap: "18px 14px",
        listStyle: "none",
        margin: 0,
        padding: 0,
      }}
    >
      {people.map((person) => (
        <li key={person.handle}>
          <a
            href={`/${person.handle}`}
            style={{
              display: "block",
              textDecoration: "none",
              fontSize: 15,
              lineHeight: 1.3,
              overflowWrap: "anywhere",
            }}
          >
            <Face person={person} size="fill" />
            <span style={{ display: "block", marginTop: 8 }}>{person.name}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** People as rows, each with what its owner may do about it, for the page of one's own circle. */
export function PeopleRows({
  people,
  action,
}: {
  people: Person[];
  action: (person: Person) => ReactNode;
}) {
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {people.map((person) => (
        <li
          key={person.handle}
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "10px 16px",
            padding: "16px 0",
            borderBottom: "1px solid var(--line)",
          }}
        >
          <Face person={person} size={56} />
          <div style={{ flex: "1 1 180px", minWidth: 0 }}>
            <a
              href={`/${person.handle}`}
              style={{ fontSize: 19, fontWeight: 600, textDecoration: "none" }}
            >
              {person.name}
            </a>
            {person.tagline ? (
              <p style={{ margin: "2px 0 0", fontSize: 15, color: "var(--muted)" }}>
                {person.tagline}
              </p>
            ) : null}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>{action(person)}</div>
        </li>
      ))}
    </ul>
  );
}

/** People as a row of small faces, each a link named after its person. No numbers. */
export function Faces({ people }: { people: Person[] }) {
  return (
    <ul
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 8,
        listStyle: "none",
        margin: 0,
        padding: 0,
      }}
    >
      {people.map((person) => (
        <li key={person.handle}>
          <a href={`/${person.handle}`} title={person.name} aria-label={person.name}>
            <Face person={person} size={40} />
          </a>
        </li>
      ))}
    </ul>
  );
}
