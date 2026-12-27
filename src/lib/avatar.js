/** How the drawn person looks. The choice is kept with the account. */

import { createContext, useContext, useMemo } from "react";

export const BODIES = [
  { key: "woman", label: "Woman" },
  { key: "man", label: "Man" },
];
export const HAIR_STYLES = [
  { key: "short", label: "Short" },
  { key: "ponytail", label: "Ponytail" },
  { key: "bun", label: "Bun" },
  { key: "long", label: "Long" },
];
export const SKINS = [
  { key: "light", label: "Light", color: "#f0c4a0", shade: "#d9a47d" },
  { key: "fair", label: "Fair", color: "#dca277", shade: "#bd8158" },
  { key: "tan", label: "Tan", color: "#b87a50", shade: "#935a37" },
  { key: "brown", label: "Brown", color: "#8d5534", shade: "#6d3f24" },
  { key: "deep", label: "Deep", color: "#5c3620", shade: "#432616" },
];
export const HAIR_COLOURS = [
  { key: "black", label: "Black", color: "#1d1613" },
  { key: "brown", label: "Brown", color: "#5a3620" },
  { key: "auburn", label: "Auburn", color: "#9c4221" },
  { key: "blonde", label: "Blonde", color: "#d9ad5a" },
  { key: "grey", label: "Grey", color: "#b9bec7" },
];
export const TOPS = [
  { key: "white", label: "White", color: "#f4f6f8", shade: "#c3cede" },
  { key: "rose", label: "Pink", color: "#ff8fb8", shade: "#dd6b96" },
  { key: "teal", label: "Teal", color: "#35c0b0", shade: "#23968a" },
  { key: "violet", label: "Violet", color: "#9d85f2", shade: "#7c65d0" },
  { key: "sun", label: "Yellow", color: "#ffc93c", shade: "#dca51f" },
];

const find = (list, key) => list.find((o) => o.key === key);
const pick = (list, key, fallback) => (find(list, key) ? key : fallback);

/** Only known choices get through, and the profile decides what is not chosen yet. */
export function readAvatar(saved, sex) {
  const body = pick(BODIES, saved?.body, sex === "F" ? "woman" : "man");
  const isWoman = body === "woman";
  return {
    body,
    skin: pick(SKINS, saved?.skin, "tan"),
    hair: pick(HAIR_STYLES, saved?.hair, isWoman ? "ponytail" : "short"),
    hairColour: pick(HAIR_COLOURS, saved?.hairColour, "black"),
    top: pick(TOPS, saved?.top, isWoman ? "rose" : "white"),
    beard: !isWoman && saved?.beard !== false,
  };
}

export const AvatarContext = createContext(readAvatar(null));

/** The chosen look as colours, for the drawings. */
export function useFigure() {
  const avatar = useContext(AvatarContext);
  return useMemo(() => {
    const skin = find(SKINS, avatar.skin);
    const top = find(TOPS, avatar.top);
    return {
      isWoman: avatar.body === "woman",
      hairStyle: avatar.hair,
      beard: avatar.beard,
      skin: skin.color,
      skinShade: skin.shade,
      hair: find(HAIR_COLOURS, avatar.hairColour).color,
      shirt: top.color,
      shirtShade: top.shade,
    };
  }, [avatar]);
}
