/* The Collision Closer: product config. Change ONE line (mode) to switch editions. */
window.CLOSER_CONFIG = {
  mode: "nec", // "nec" = New England Collision / Angel 2027 edition. "evergreen" = Evergreen Collision Closer for any shop.
  packageId: "collision-closer-2027",
  telemetryUrl: "",      // e.g. "https://YOUR-SITE/api/telemetry". Empty = wins queue safely on this phone only.
  apiBase: "",           // e.g. "https://YOUR-SITE". Used for /api/proof-stats, /api/employer-report, /api/tighten, /api/tts.
  audioBase: "audio/",   // Studio MP3 folder: audio/<voice_preset>/<play_id>.mp3. Falls back cleanly to device voice if not present.
  defaultVoice: "eric", // Eric (Studio Mentor), picked by Joe on Dec 17, 2026
  voices: [
    // Only voices with studio MP3s in audio/<id>/ are listed. mentor, closer and joe have no full audio set.
    { id: "eric", label: "Eric (Studio Mentor)", elevenId: "cjVigY5qzO86Huf0OWal", note: "Smooth, warm, trustworthy studio mentor" }
  ],
  modes: {
    nec: {
      edition: "2027 Edition", closerName: "Angel", shopName: "New England Collision", shopPhone: "(203) 389-6400",
      coreLines: ["Auto body. And only Auto Body. For 3 decades.", "Independent. Your car, your rights, your call."],
      builtFor: "Built for Angel.", ip: "\u00a9 2026 Joe Perrone / Perrone Strategic Systems. All Rights Reserved."
    },
    evergreen: {
      edition: "Evergreen Edition", closerName: "", shopName: "Your Shop", shopPhone: "",
      coreLines: ["Every lead gets a workfile. Every talk ends on a time."],
      builtFor: "Built for collision closers.", ip: "\u00a9 2026 Joe Perrone / Perrone Strategic Systems. All Rights Reserved."
    }
  },
  // Employer reward milestones. The shop owner sets the reward text. Nothing here is a promise of pay.
  rewards: [
    { rank: "Bronze Writer", reward: "Owner sets the reward (example: shout-out at the Monday huddle)" },
    { rank: "Silver Closer", reward: "Owner sets the reward" },
    { rank: "Gold Master Closer", reward: "Owner sets the reward" },
    { rank: "Platinum Floor Ace", reward: "Owner sets the reward" },
    { rank: "Hall of Fame Closer", reward: "Owner sets the reward" }
  ]
};
