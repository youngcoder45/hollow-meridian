/**
 * Hollow Meridian — sprite sheet manifest.
 * Includes original sheets plus generated hero combat poses & unique enemy silhouettes.
 */
export const SPRITE_SHEETS = {
  hero_idle:       { url: 'assets/sprites/hero_idle.webp',       frames: 8, fw: 215, fh: 320, pixel: false },
  hero_walk:       { url: 'assets/sprites/hero_walk.webp',       frames: 8, fw: 209, fh: 320, pixel: false },
  hero_attack:     { url: 'assets/sprites/hero_attack.webp',     frames: 5, fw: 472, fh: 320, pixel: true  },
  hero_poses:      { url: 'assets/sprites/hero_poses.webp',      frames: 4, fw: 226, fh: 320, pixel: true  },
  footman:         { url: 'assets/sprites/footman.webp',         frames: 4, fw: 189, fh: 320, pixel: true  },
  lancer:          { url: 'assets/sprites/lancer.webp',          frames: 4, fw: 553, fh: 320, pixel: true  },
  reaver_heavy:    { url: 'assets/sprites/reaver_heavy.webp',    frames: 1, fw: 174, fh: 320, pixel: true  },
  boss_matsuri:    { url: 'assets/sprites/boss_matsuri.webp',    frames: 4, fw: 330, fh: 320, pixel: true  },
  villain_idle:    { url: 'assets/sprites/villain_idle.webp',    frames: 8, fw: 185, fh: 320, pixel: false },
  villain_attack:  { url: 'assets/sprites/villain_attack.webp',  frames: 10, fw: 218, fh: 320, pixel: false },
  revenant_attack: { url: 'assets/sprites/revenant_attack.webp', frames: 8, fw: 100, fh: 100, pixel: true  },
};

export const PORTRAITS = {
  hero: 'assets/sprites/portrait_hero.webp',
  boss: 'assets/sprites/portrait_boss.webp',
};

/* Animated WebP kept from the original assets. */
export const ANIMATED_ASSETS = {
  revenant: 'assets/character_attack.webp',
};
