import type { MouseEvent } from "react";
import { LEVELS } from "../storyData";
import type { GraphicsQuality, HudSnapshot, LevelId } from "../types";

export interface HudOverlayProps {
  hud: HudSnapshot;
  graphicsQuality: GraphicsQuality;
  setGraphicsQuality: (q: GraphicsQuality) => void;
  muted: boolean;
  onToggleMute: () => void;
  onSelectLevel: (id: LevelId) => void;
  onOpenMenu: () => void;
  onRestartLevel: () => void;
  onReplayCutscene: () => void;
}

const BANNER_ICONS: Record<HudSnapshot["bannerTone"], string> = {
  info: "💬",
  success: "🌟",
  warn: "⚠️",
  funny: "😂",
};

function blurAndRun(fn: () => void) {
  return (e: MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    fn();
  };
}

export function HudOverlay({
  hud,
  graphicsQuality,
  setGraphicsQuality,
  muted,
  onToggleMute,
  onSelectLevel,
  onOpenMenu,
  onRestartLevel,
  onReplayCutscene,
}: HudOverlayProps) {
  const currentLevel = LEVELS.find((lvl) => lvl.id === hud.levelId) ?? LEVELS[0];
  const clampedHp = Math.max(0, Math.min(hud.hp, hud.maxHp));
  const sawPct = Math.max(0, Math.min(100, Math.round(hud.sawProgress * 100)));

  const camerasPct =
    hud.camerasTotal > 0
      ? Math.min(100, Math.round((hud.camerasDestroyed / hud.camerasTotal) * 100))
      : 0;
  const voyagePct = Math.min(100, Math.round((hud.voyageConvinceProgress / 3) * 100));
  const ringsPct =
    hud.ringsTotal > 0
      ? Math.min(100, Math.round((hud.ringsCollected / hud.ringsTotal) * 100))
      : 0;
  const queenHpPct =
    hud.queenMaxHp > 0
      ? Math.max(0, Math.min(100, Math.round((hud.queenHp / hud.queenMaxHp) * 100)))
      : 0;

  return (
    <div className="hud-overlay">
      {/* Top Bar */}
      <header className="hud-topbar">
        <div className="hud-top-left">
          <div className="hud-brand-pill">
            <span className="hud-brand-icon" aria-hidden="true">
              🐺
            </span>
            <span className="hud-brand-text">SNOWFLAKE &amp; THE PRISONERS</span>
          </div>

          <nav className="hud-level-switcher" aria-label="Level Switcher">
            {LEVELS.map((lvl) => {
              const isActive = lvl.id === hud.levelId;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  className={`hud-level-pill ${isActive ? "active" : ""}`}
                  style={
                    isActive
                      ? {
                          backgroundColor: lvl.accentColor,
                          borderColor: "#ffffff",
                          boxShadow: `0 0 12px ${lvl.accentColor}99`,
                        }
                      : undefined
                  }
                  onClick={blurAndRun(() => onSelectLevel(lvl.id))}
                  title={`Level ${lvl.id}: ${lvl.title} — ${lvl.subtitle}`}
                >
                  {lvl.id}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hud-top-right">
          <div className="hud-gfx-toggle" role="group" aria-label="Graphics Quality">
            <span className="hud-gfx-label">GFX</span>
            <button
              type="button"
              className={`hud-gfx-btn ${graphicsQuality === "low" ? "active" : ""}`}
              onClick={blurAndRun(() => setGraphicsQuality("low"))}
              title="Low Graphics (Super smooth on Chromebooks)"
            >
              Low
            </button>
            <button
              type="button"
              className={`hud-gfx-btn ${graphicsQuality === "high" ? "active" : ""}`}
              onClick={blurAndRun(() => setGraphicsQuality("high"))}
              title="High Graphics (Extra sparkles & shadows)"
            >
              High
            </button>
          </div>

          <button
            type="button"
            className={`hud-tool-btn ${muted ? "is-muted" : ""}`}
            onClick={blurAndRun(onToggleMute)}
            title={muted ? "Unmute Sound" : "Mute Sound"}
            aria-label={muted ? "Unmute Sound" : "Mute Sound"}
          >
            {muted ? "🔇" : "🔊"}
          </button>

          <button
            type="button"
            className="hud-tool-btn"
            onClick={blurAndRun(onReplayCutscene)}
            title="Watch Level Story Cutscene"
          >
            📖 Story
          </button>

          <button
            type="button"
            className="hud-tool-btn"
            onClick={blurAndRun(onRestartLevel)}
            title="Restart Current Level"
          >
            ↻ Retry
          </button>

          <button
            type="button"
            className="hud-tool-btn hud-menu-btn"
            onClick={blurAndRun(onOpenMenu)}
            title="Return to Main Menu"
          >
            Menu
          </button>
        </div>
      </header>

      {/* Top-Center Mission Objective Card */}
      <section className="hud-mission-wrap" aria-live="polite">
        <div
          className="hud-mission-card"
          style={{ borderTopColor: currentLevel.accentColor }}
        >
          <div className="hud-mission-header">
            <span
              className="hud-mission-badge"
              style={{ backgroundColor: currentLevel.accentColor }}
            >
              L{hud.levelId} · {currentLevel.title}
            </span>
            <span className="hud-mission-title">{hud.objectiveText}</span>
          </div>

          {hud.subObjectiveText && (
            <p className="hud-mission-sub">{hud.subObjectiveText}</p>
          )}

          {/* Level 2: Security Cameras Progress */}
          {hud.levelId === 2 && hud.camerasTotal > 0 && (
            <div className="hud-mini-meter">
              <div className="hud-mini-meter-row">
                <span>📹 24/7 Cameras: {hud.camerasDestroyed}/{hud.camerasTotal}</span>
                <span>{camerasPct}%</span>
              </div>
              <div className="hud-bar-track">
                <div
                  className="hud-bar-fill bar-orange"
                  style={{ width: `${camerasPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Level 3: Voyage Truth & Distance to Olive's Kingdom */}
          {hud.levelId === 3 && (
            <div className="hud-mini-meter">
              <div className="hud-mini-meter-row">
                <span>
                  {hud.voyageConvinced
                    ? "🦉 Voyage Freed & Pulling!"
                    : `🦉 Voyage Truth: ${hud.voyageConvinceProgress}/3`}
                </span>
                <span>⛵ {Math.max(0, Math.round(hud.shipDistToKingdom))}m to Olive&apos;s Kingdom</span>
              </div>
              <div className="hud-bar-track">
                <div
                  className="hud-bar-fill bar-sky"
                  style={{ width: `${hud.voyageConvinced ? 100 : voyagePct}%` }}
                />
              </div>
            </div>
          )}

          {/* Level 4: 1 AM Parachute Altitude & Wind Rings */}
          {hud.levelId === 4 && (
            <div className="hud-mini-meter">
              <div className="hud-mini-meter-row">
                <span>🪂 Altitude: {Math.max(0, Math.round(hud.altitudeM))}m</span>
                <span>⭐ Wind Rings: {hud.ringsCollected}/{hud.ringsTotal}</span>
              </div>
              <div className="hud-bar-track">
                <div
                  className="hud-bar-fill bar-indigo"
                  style={{ width: `${ringsPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Level 5: Queen Violet Boss HP & Security Towers */}
          {hud.levelId === 5 && (
            <div className="hud-mini-meter hud-boss-meter">
              <div className="hud-mini-meter-row">
                <span className="boss-name-label">
                  😈 Queen Violet HP ({Math.max(0, Math.ceil(hud.queenHp))}/{hud.queenMaxHp})
                </span>
                <span className="towers-label">
                  🗼 Towers: {hud.towersDestroyed}/{hud.towersTotal}
                </span>
              </div>
              <div className="hud-bar-track hud-boss-track">
                <div
                  className="hud-bar-fill bar-queen"
                  style={{ width: `${queenHpPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Center-Top Pop-In Action Banner */}
        {hud.bannerTimer > 0 && hud.bannerText && (
          <div className={`hud-banner tone-${hud.bannerTone}`} role="status">
            <span className="hud-banner-icon" aria-hidden="true">
              {BANNER_ICONS[hud.bannerTone]}
            </span>
            <span className="hud-banner-text">{hud.bannerText}</span>
          </div>
        )}
      </section>

      {/* Gentle Defeated Retry Prompt */}
      {hud.phase === "defeated" && (
        <div className="hud-defeated-overlay" role="alertdialog" aria-modal="true">
          <div className="hud-defeated-card">
            <div className="hud-defeated-emoji" aria-hidden="true">
              🐾
            </div>
            <h2>Whoa, Close Call!</h2>
            <p>Marshy baked a fresh batch of Cookie Bombs — ready to jump right back in?</p>
            <div className="hud-defeated-actions">
              <button
                type="button"
                className="btn-primary-glow"
                onClick={blurAndRun(onRestartLevel)}
              >
                ↻ Try Level {hud.levelId} Again!
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={blurAndRun(onOpenMenu)}
              >
                🏠 Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Center Interactive Prompt & Sawing Progress Bar */}
      {(hud.interactPrompt || hud.sawProgress > 0) && (
        <div className="hud-interact-stack">
          {hud.sawProgress > 0 && (
            <div className={`hud-saw-box ${hud.sawingActive ? "is-active" : ""}`}>
              <div className="hud-saw-header">
                <span>🪚 {hud.sawingActive ? "Working..." : "Hold [E] to Finish!"}</span>
                <span>{sawPct}%</span>
              </div>
              <div className="hud-saw-track">
                <div className="hud-saw-fill" style={{ width: `${sawPct}%` }} />
              </div>
            </div>
          )}

          {hud.interactPrompt && (
            <div className="hud-interact-prompt">
              <kbd className="kbd kbd-glow">E</kbd>
              <span className="hud-interact-text">{hud.interactPrompt}</span>
            </div>
          )}
        </div>
      )}

      {/* Bottom-Left Status Pill: Hearts + Cookie Bombs + Score */}
      <div className="hud-bottom-left">
        <div className="hud-status-pill">
          <div className="hud-hearts" aria-label={`Health ${clampedHp} of ${hud.maxHp}`}>
            {Array.from({ length: hud.maxHp }, (_, idx) => (
              <span
                key={idx}
                className={`hud-heart ${idx < clampedHp ? "full" : "empty"}`}
                aria-hidden="true"
              >
                {idx < clampedHp ? "❤️" : "🖤"}
              </span>
            ))}
          </div>

          <div className="hud-status-divider" aria-hidden="true" />

          <div className="hud-stat-chip cookie-chip" title="Cookie Bombs (SPACE)">
            <span aria-hidden="true">🍪</span>
            <strong>{hud.infiniteCookies ? "∞" : hud.cookieBombs}</strong>
          </div>

          <div className="hud-status-divider" aria-hidden="true" />

          <div className="hud-stat-chip score-chip" title="Adventure Score">
            <span aria-hidden="true">⭐</span>
            <strong>{hud.score.toLocaleString()}</strong>
          </div>
        </div>
      </div>

      {/* Bottom-Right Tiny Controls Strip */}
      <div className="hud-bottom-right">
        <div className="hud-controls-strip">
          <span>
            <kbd className="kbd">WASD</kbd>/<kbd className="kbd">Arrows</kbd> Move 360°
          </span>
          <span className="hud-strip-dot">·</span>
          <span>
            <kbd className="kbd">SPACE</kbd> Cookie Bomb / Boost
          </span>
          <span className="hud-strip-dot">·</span>
          <span>
            <kbd className="kbd">E</kbd> Saw / Action
          </span>
          <span className="hud-strip-dot">·</span>
          <span>
            <kbd className="kbd">SHIFT</kbd> Sprint
          </span>
        </div>
      </div>
    </div>
  );
}
