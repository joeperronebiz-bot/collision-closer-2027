/* The Collision Closer: product config. Change ONE line (mode) to switch editions. */
window.CLOSER_CONFIG = {
  mode: "universal", // Universal licensed edition: works out of the box for any collision shop.
  packageId: "collision-closer-2027",
  telemetryUrl: "",      // e.g. "https://YOUR-SITE/api/telemetry". Empty = wins queue safely on this phone only.
  apiBase: "",           // e.g. "https://YOUR-SITE". Used for /api/proof-stats, /api/employer-report, /api/tighten, /api/tts.
  audioBase: "audio/",   // Studio MP3 folder: audio/<voice_preset>/<play_id>.mp3. Falls back cleanly to device voice if not present.
  fullAudioBase: "audio/eric-full/", // Full Lesson narration (everything in the lesson, start to finish) by Eric.
  fullAudioPlays: ["T1-01", "T1-02", "T1-03", "T1-04", "T1-05", "T1-06", "T1-07", "T1-08", "T1-09", "T1-10", "T1-11", "T1-12", "T1-13", "T1-14", "T1-15", "T1-16", "T1-17", "T2-01", "T2-02", "T2-03", "T2-04", "T2-05", "T2-06", "T2-07", "T2-08", "T2-09", "T2-10", "T2-11", "T2-12", "T3-02", "T3-01", "T3-03", "T3-04", "T3-05", "T3-06", "T3-07", "T3-08", "T3-09", "T3-10", "T3-11", "T3-12", "T3-13", "T3-14", "T4-01", "T4-02", "T4-03", "T4-04", "T4-05", "T4-06", "T4-07", "T4-08", "T4-09", "T4-10", "T5-01", "T5-02", "T5-03", "T5-04", "T5-05", "T5-06", "T5-07", "T5-08", "T5-09", "T5-10", "T5-11", "T5-12", "T6-01", "T6-02", "T6-03", "T6-04", "T6-05", "T6-06"], // Plays that have Full Lesson Studio Audio. Add a play id here when its full lesson MP3 is made.
  defaultVoice: "eric", // Eric (Studio Mentor), picked by Joe on Dec 17, 2026
  voices: [
    // Only voices with studio MP3s in audio/<id>/ are listed. mentor, closer and joe have no full audio set.
    { id: "eric", label: "Eric (Studio Mentor)", elevenId: "cjVigY5qzO86Huf0OWal", note: "Smooth, warm, trustworthy studio mentor" }
  ],
  modes: {
    universal: {
      edition: "2027 Edition", closerName: "", shopName: "Your Shop", shopPhone: "",
      coreLines: ["Auto body. And only Auto Body. For 3 decades.", "Independent. Your car, your rights, your call."],
      builtFor: "Built for collision closers.", ip: "\u00a9 2026 Joe Perrone / Perrone Strategic Systems. All Rights Reserved."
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
