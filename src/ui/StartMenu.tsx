import { CHARACTER_SPECS, LEVELS } from "../storyData";
import type { CharacterId, GraphicsQuality, LevelId } from "../types";

export interface StartMenuProps {
  onStartStory: () => void;
  onStartLevel: (id: LevelId) => void;
  graphicsQuality: GraphicsQuality;
  setGraphicsQuality: (q: GraphicsQuality) => void;
}

export interface LevelClearModalProps {
  levelId: LevelId;
  score: number;
  onNextLevel: () => void;
  onReplay: () => void;
  onMenu: () => void;
}

export interface VictoryModalProps {
  totalScore: number;
  onPlayAgain: () => void;
  onWatchEnding: () => void;
  onMenu: () => void;
}

const HERO_CAST_IDS: CharacterId[] = [
  "snowflake",
  "sparks",
  "speed",
  "marshy",
  "olive",
  "creampuff",
  "voyage",
  "rosie",
  "smoreo",
];

const LEVEL_ICONS: Record<LevelId, string> = {
  1: "👑",
  2: "🍪",
  3: "⛵",
  4: "🪂",
  5: "🏰",
};

const CLEAR_QUIPS: Record<LevelId, string> = {
  1: "Olive is free and you grabbed the Crown! Watch out — Queen Violet is furious!",
  2: "BOOM! Those 24/7 cameras never stood a chance against Marshy's Cookie Bombs!",
  3: "WAHOO! Voyage broke free from Queen Violet's spell and towed you to Olive's Kingdom!",
  4: "50 fake parachutes tricked every single guard! Touchdown in the Palace Courtyard!",
  5: "Yep aroona! Queen Violet is defeated and the Kingdom is free!",
};

export function StartMenu({
  onStartStory,
  onStartLevel,
  graphicsQuality,
  setGraphicsQuality,
}: StartMenuProps) {
  return (
    <div className="menu-overlay">
      <div className="menu-stars-bg" aria-hidden="true" />

      <div className="menu-container">
        {/* Top Royal Header */}
        <header className="menu-header">
          <div className="menu-title-block">
            <div className="menu-eyebrow">
              <span>👑</span> ROYAL 3D STORYBOOK ADVENTURE <span>🍪</span>
            </div>
            <h1 className="menu-title">Snowflake and the Prisoners</h1>
            <p className="menu-tagline">
              Break Olive out of jail, blast 24/7 cameras with Marshy&apos;s Cookie Bombs,
              sail past Voyage, and drop from a 1:00 AM Jet with 50 fake parachutes!
            </p>
          </div>

          {/* Chromebook-Friendly Graphics Quality Switch */}
          <div className="menu-gfx-card">
            <span className="menu-gfx-title">Graphics Mode</span>
            <div className="menu-gfx-pills" role="group" aria-label="Graphics Quality">
              <button
                type="button"
                className={`menu-gfx-btn ${graphicsQuality === "low" ? "active" : ""}`}
                onClick={() => setGraphicsQuality("low")}
              >
                ⚡ Low
              </button>
              <button
                type="button"
                className={`menu-gfx-btn ${graphicsQuality === "high" ? "active" : ""}`}
                onClick={() => setGraphicsQuality("high")}
              >
                ✨ High
              </button>
            </div>
            <span className="menu-gfx-hint">
              {graphicsQuality === "low" ? "Best for Chromebooks" : "Extra glow & shadows"}
            </span>
          </div>
        </header>

        {/* Hero Cast Showcase Strip */}
        <section className="menu-cast-strip" aria-label="Starring Cast">
          {HERO_CAST_IDS.map((charId) => {
            const spec = CHARACTER_SPECS[charId];
            const speciesShort = spec.role.split("·")[0]?.trim() ?? spec.role;
            return (
              <div
                key={charId}
                className="cast-chip"
                style={{ borderColor: `${spec.accentColor}99` }}
                title={`${spec.displayName} — ${spec.role}`}
              >
                <span
                  className="cast-avatar"
                  style={{
                    background: `radial-gradient(circle at 30% 30%, ${spec.accentColor}, ${spec.primaryColor})`,
                  }}
                  aria-hidden="true"
                >
                  {spec.emoji}
                </span>
                <div className="cast-info">
                  <strong className="cast-name">{spec.displayName}</strong>
                  <span className="cast-species">{speciesShort}</span>
                </div>
              </div>
            );
          })}
        </section>

        {/* Main CTA + Super Clear Controls Box */}
        <section className="menu-hero-grid">
          <div className="menu-play-card">
            <div className="menu-play-badge">📖 5-ACT FULL ADVENTURE</div>
            <h2 className="menu-play-heading">Ready for the Great Rescue?</h2>
            <p className="menu-play-desc">
              Play as <strong>Snowflake the Grey Husky</strong> alongside Sparks, Speed,
              Marshy, Olive, Cream Puff, Voyage, Rosie Meow &amp; S&apos;moreo to stop
              Queen Violet!
            </p>
            <button
              type="button"
              className="btn-play-story"
              onClick={onStartStory}
            >
              <span className="play-tri" aria-hidden="true">
                ▶
              </span>
              Play Full Story (Act 1–Finale)
            </button>
          </div>

          <div className="menu-controls-box">
            <h2 className="controls-box-title">🎮 Super Easy Controls</h2>
            <ul className="controls-list">
              <li className="control-row">
                <div className="control-keys">
                  <kbd className="kbd kbd-lg">WASD</kbd>
                  <span className="key-or">or</span>
                  <kbd className="kbd kbd-lg">Arrows</kbd>
                </div>
                <span className="control-desc">Move &amp; Turn 360°</span>
              </li>

              <li className="control-row">
                <div className="control-keys">
                  <kbd className="kbd kbd-lg kbd-gold">SPACE</kbd>
                </div>
                <span className="control-desc">
                  Throw Cookie Bombs / Ship Boost / Parachute Flare
                </span>
              </li>

              <li className="control-row">
                <div className="control-keys">
                  <kbd className="kbd kbd-lg kbd-sky">E</kbd>
                </div>
                <span className="control-desc">
                  Saw Bars / Push-Pull / Convince Voyage / Grab Crown
                </span>
              </li>

              <li className="control-row">
                <div className="control-keys">
                  <kbd className="kbd kbd-lg">SHIFT</kbd>
                </div>
                <span className="control-desc">Sprint / Turbo Dash</span>
              </li>
            </ul>
          </div>
        </section>

        {/* 5-Level Chapter Select Grid */}
        <section className="menu-chapters-section">
          <div className="chapters-heading-row">
            <h2 className="chapters-title">🗺️ Jump Into Any Chapter</h2>
            <span className="chapters-sub">Pick any act to play right away!</span>
          </div>

          <div className="chapter-grid">
            {LEVELS.map((level) => (
              <button
                key={level.id}
                type="button"
                className="chapter-card"
                style={{
                  borderTopColor: level.accentColor,
                }}
                onClick={() => onStartLevel(level.id)}
              >
                <div className="chapter-card-top">
                  <span
                    className="chapter-num-badge"
                    style={{ backgroundColor: level.accentColor }}
                  >
                    {LEVEL_ICONS[level.id]} {level.actLabel}
                  </span>
                </div>

                <h3 className="chapter-card-title">{level.title}</h3>
                <p className="chapter-card-sub">{level.subtitle}</p>

                <span
                  className="chapter-play-cue"
                  style={{ color: level.accentColor }}
                >
                  Play Level {level.id} ▶
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function LevelClearModal({
  levelId,
  score,
  onNextLevel,
  onReplay,
  onMenu,
}: LevelClearModalProps) {
  const level = LEVELS.find((lvl) => lvl.id === levelId) ?? LEVELS[0];
  const nextLabel =
    levelId === 4 ? "On to the Grand Finale! ▶" : `Next: Level ${levelId + 1} ▶`;

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Level Clear">
      <div
        className="celebration-card level-clear-card"
        style={{ borderColor: level.accentColor }}
      >
        <div className="celebration-sparkles" aria-hidden="true">
          <span>⭐</span>
          <span>🎉</span>
          <span>⭐</span>
        </div>

        <span
          className="celebration-pill"
          style={{ backgroundColor: level.accentColor }}
        >
          {level.actLabel} COMPLETE!
        </span>

        <h1 className="celebration-title">Yep Aroona! Level Clear!</h1>
        <h2 className="celebration-subtitle">{level.title}</h2>
        <p className="celebration-quip">{CLEAR_QUIPS[levelId]}</p>

        <div className="celebration-score-box">
          <span className="score-box-label">LEVEL SCORE</span>
          <strong className="score-box-value">⭐ {score.toLocaleString()}</strong>
        </div>

        <div className="celebration-actions">
          <button
            type="button"
            className="btn-primary-glow btn-large"
            onClick={onNextLevel}
          >
            {nextLabel}
          </button>

          <div className="celebration-secondary-row">
            <button type="button" className="btn-secondary" onClick={onReplay}>
              ↻ Replay Level
            </button>
            <button type="button" className="btn-secondary" onClick={onMenu}>
              🏠 Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function VictoryModal({
  totalScore,
  onPlayAgain,
  onWatchEnding,
  onMenu,
}: VictoryModalProps) {
  return (
    <div className="modal-overlay victory-overlay" role="dialog" aria-modal="true" aria-label="Grand Victory">
      <div className="celebration-card victory-card">
        <div className="victory-crown-burst" aria-hidden="true">
          👑
        </div>

        <span className="celebration-pill victory-pill">
          🏆 GRAND VICTORY · ALL 5 ACTS COMPLETE!
        </span>

        <h1 className="celebration-title victory-title">
          The Kingdom is Free!
        </h1>

        <p className="celebration-quip">
          Olive has the Crown back, Rosie Meow &amp; S&apos;moreo are safe at home,
          Queen Violet was foiled by Cookie Bombs, and Marshy baked fresh
          non-explosive cookies for everyone!
        </p>

        {/* Celebrating Hero Cast Row */}
        <div className="victory-cast-row" aria-label="Celebrating Heroes">
          {HERO_CAST_IDS.map((charId) => {
            const spec = CHARACTER_SPECS[charId];
            return (
              <div
                key={charId}
                className="victory-hero-badge"
                style={{
                  background: `radial-gradient(circle at 30% 30%, ${spec.accentColor}, ${spec.primaryColor})`,
                }}
                title={spec.displayName}
              >
                <span aria-hidden="true">{spec.emoji}</span>
              </div>
            );
          })}
        </div>

        <div className="celebration-score-box victory-score-box">
          <span className="score-box-label">TOTAL ADVENTURE SCORE</span>
          <strong className="score-box-value">⭐ {totalScore.toLocaleString()}</strong>
        </div>

        <div className="celebration-actions">
          <button
            type="button"
            className="btn-primary-glow btn-large"
            onClick={onPlayAgain}
          >
            ▶ Play Adventure Again!
          </button>

          <div className="celebration-secondary-row">
            <button
              type="button"
              className="btn-secondary"
              onClick={onWatchEnding}
            >
              🎬 Watch Ending Cutscene
            </button>
            <button type="button" className="btn-secondary" onClick={onMenu}>
              🏠 Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
