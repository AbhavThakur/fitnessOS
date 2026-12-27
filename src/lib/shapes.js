/** Outlines of the drawn person, shared by the app's figure and the share animation. */

export const KIT = {
  shorts: "#1c2b4a",
  shortsShade: "#121d35",
  shoe: "#ffffff",
  sole: "#e2503a",
  worked: "var(--worked, #ff7d3b)",
};

export const TORSOS = {
  man: {
    body: "M-20 -132 Q-50 -130 -62 -108 Q-48 -62 -35 -34 Q-36 -10 -40 8 L40 8 Q36 -10 35 -34 Q48 -62 62 -108 Q50 -130 20 -132 Q0 -118 -20 -132Z",
    shade:
      "M22 -131 Q50 -130 62 -108 Q48 -62 35 -34 Q36 -10 40 8 L14 8 Q20 -40 26 -70 Q34 -104 22 -131Z",
  },
  woman: {
    body: "M-16 -130 Q-38 -128 -50 -110 Q-42 -90 -36 -76 Q-26 -56 -27 -44 Q-30 -22 -44 -2 L-42 10 L42 10 L44 -2 Q30 -22 27 -44 Q26 -56 36 -76 Q42 -90 50 -110 Q38 -128 16 -130 Q0 -110 -16 -130Z",
    shade:
      "M18 -129 Q38 -128 50 -110 Q42 -90 36 -76 Q26 -56 27 -44 Q30 -22 44 -2 L42 10 L14 10 Q16 -34 20 -62 Q28 -104 18 -129Z",
  },
};

/** The lower edge of a woman's top. */
export const WAIST = "M-36 -16 Q0 -8 36 -16 L44 -2 L42 10 L-42 10 L-44 -2Z";

export const FACES = {
  woman:
    "M-21 -12 Q-22 -32 0 -33 Q22 -32 21 -12 Q21 8 12 20 Q6 29 0 29 Q-6 29 -12 20 Q-21 8 -21 -12Z",
  man: "M-23 -12 Q-24 -32 0 -33 Q24 -32 23 -12 Q24 8 15 20 Q7 30 0 30 Q-7 30 -15 20 Q-24 8 -23 -12Z",
  shade: "M8 -32 Q22 -30 21 -12 Q21 8 12 20 Q6 29 0 29 Q11 12 11 -8Z",
  beard:
    "M-22 4 Q-20 20 -11 27 Q-5 33 0 33 Q5 33 11 27 Q20 20 22 4 Q15 16 7 15 Q0 12 -7 15 Q-15 16 -22 4Z",
  fringe:
    "M-25 -6 Q-31 -30 -14 -39 Q6 -49 22 -36 Q31 -24 25 -6 Q22 -20 12 -23 Q-6 -20 -17 -23 Q-23 -18 -25 -6Z",
};

export const HAIR_BEHIND = {
  long: "M-27 -16 Q-36 30 -34 64 Q-18 76 -8 56 L8 56 Q18 76 34 64 Q36 30 27 -16 Q20 -44 0 -44 Q-20 -44 -27 -16Z",
  ponytail: "M12 -32 Q46 -36 47 0 Q48 34 30 54 Q34 22 20 -4Z",
};

export const SHOE =
  "M-11 2 Q-13 16 -11 20 L27 20 Q29 10 14 5 L10 0 Q0 6 -11 2Z";
