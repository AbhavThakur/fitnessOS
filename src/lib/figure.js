/** Joints on a 400 x 460 stage. Shoulders, neck and head follow from hip and tilt. */
const POSES = {
  stand: {
    hip: [200, 236],
    tilt: 0,
    arms: [
      [
        [132, 194],
        [122, 262],
      ],
      [
        [268, 194],
        [278, 262],
      ],
    ],
    legs: [
      [
        [172, 330],
        [166, 420],
      ],
      [
        [228, 330],
        [234, 420],
      ],
    ],
  },
  gym: {
    hip: [200, 236],
    tilt: 0,
    arms: [
      [
        [142, 182],
        [146, 240],
      ],
      [
        [258, 182],
        [254, 240],
      ],
    ],
    legs: [
      [
        [162, 330],
        [152, 420],
      ],
      [
        [238, 330],
        [248, 420],
      ],
    ],
  },
  court: {
    hip: [186, 252],
    tilt: 9,
    arms: [
      [
        [118, 176],
        [78, 132],
      ],
      [
        [288, 112],
        [276, 56],
      ],
    ],
    legs: [
      [
        [122, 318],
        [96, 414],
      ],
      [
        [254, 326],
        [300, 414],
      ],
    ],
  },
  trail: {
    hip: [200, 238],
    tilt: 3,
    arms: [
      [
        [136, 190],
        [146, 256],
      ],
      [
        [272, 184],
        [294, 232],
      ],
    ],
    legs: [
      [
        [146, 292],
        [150, 372],
      ],
      [
        [230, 330],
        [234, 422],
      ],
    ],
  },
  camp: {
    hip: [200, 372],
    tilt: 0,
    arms: [
      [
        [136, 322],
        [186, 314],
      ],
      [
        [264, 322],
        [214, 314],
      ],
    ],
    legs: [
      [
        [108, 398],
        [212, 420],
      ],
      [
        [292, 398],
        [188, 420],
      ],
    ],
  },
};

export const between = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

export function joints(place) {
  const pose = POSES[place];
  const rad = (pose.tilt * Math.PI) / 180;
  const up = (x, y) => [
    pose.hip[0] + x * Math.cos(rad) - y * Math.sin(rad),
    pose.hip[1] + x * Math.sin(rad) + y * Math.cos(rad),
  ];
  return {
    ...pose,
    shoulders: [up(-47, -112), up(47, -112)],
    hips: [up(-21, -2), up(21, -2)],
    neck: up(0, -124),
    head: up(0, -166),
    heart: up(16, -90),
    chest: up(-24, -92),
    belly: up(-6, -40),
  };
}

/** Where a note points to, in stage units. */
export function bodySpot(place, spot) {
  const j = joints(place);
  return {
    head: j.head,
    heart: j.heart,
    Chest: j.chest,
    Core: j.belly,
    Back: between(j.shoulders[0], j.belly, 0.4),
    Shoulders: j.shoulders[0],
    Arms: between(j.shoulders[0], j.arms[0][0], 0.8),
    Legs: between(j.hips[0], j.legs[0][0], 0.82),
  }[spot];
}
