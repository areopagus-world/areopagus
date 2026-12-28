import { getPool } from "@/db/pool";
import { checkWall, type WallSetting } from "../wall/rules";
import { checkTheme, type ThemeId } from "./themes";

export interface Space {
  handle: string;
  name: string;
  /** One line under the name. Empty when the person wrote none. */
  tagline: string;
  about: string;
  /** The look of the public page, a name from the list in themes.ts. */
  theme: ThemeId;
  /** Who may write on the wall of the capsule. */
  wall: WallSetting;
  place: string;
  skills: string[];
  /** Settlement the space is tied to, if the place was picked from the list. */
  placeId: string | null;
  /** Version of the portrait, for its address; null or absent when the capsule has none. */
  portrait?: string | null;
  /** Set when a moderator has hidden the space: the reason, shown to its owner. */
  hiddenNote?: string | null;
}

const COLUMNS =
  'handle, name, tagline, about, theme, wall, place, skills, place_id::text as "placeId", (select floor(extract(epoch from p.updated_at) * 1000)::bigint::text from space_portraits p where p.space_id = spaces.id) as portrait, case when hidden_at is null then null else coalesce(hidden_note, \'\') end as "hiddenNote"';

/** The database keeps the look as a plain name; one the code no longer knows reads as the default. */
function known(space: Space | undefined): Space | undefined {
  return space
    ? { ...space, theme: checkTheme(space.theme), wall: checkWall(space.wall) }
    : undefined;
}

export async function findSpaceByHandle(handle: string): Promise<Space | undefined> {
  const { rows } = await getPool().query<Space>(
    `select ${COLUMNS} from spaces where handle = $1 and hidden_at is null`,
    [handle],
  );
  return known(rows[0]);
}

export async function findSpaceByUser(userId: string): Promise<Space | undefined> {
  const { rows } = await getPool().query<Space>(
    `select ${COLUMNS} from spaces where user_id = $1`,
    [userId],
  );
  return known(rows[0]);
}

/** Creates or updates the person's space. Returns "taken" when another person already has the handle. */
export async function saveSpace(userId: string, space: Space): Promise<"saved" | "taken"> {
  try {
    await getPool().query(
      `insert into spaces (user_id, handle, name, about, place, skills, place_id, tagline, theme, wall)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       on conflict (user_id) do update
         set handle = excluded.handle, name = excluded.name, about = excluded.about,
             place = excluded.place, skills = excluded.skills, place_id = excluded.place_id,
             tagline = excluded.tagline, theme = excluded.theme, wall = excluded.wall,
             updated_at = now()`,
      [
        userId,
        space.handle,
        space.name,
        space.about,
        space.place,
        space.skills,
        space.placeId,
        space.tagline,
        space.theme,
        space.wall,
      ],
    );
    return "saved";
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return "taken";
    throw error;
  }
}
