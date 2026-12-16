import { useEffect, useState } from "react";
import { CHARACTER_SPECS } from "../storyData";
import type { CutsceneScript, DialogueLine } from "../types";

export interface StoryCutsceneProps {
  cutscene: CutsceneScript;
  onFinish: () => void;
}

const MOOD_META: Record<
  NonNullable<DialogueLine["mood"]>,
  { label: string; icon: string; className: string }
> = {
  normal: { label: "", icon: "", className: "mood-normal" },
  excited: { label: "EXCITED!", icon: "✨", className: "mood-excited" },
  angry: { label: "GRUMPY!", icon: "💢", className: "mood-angry" },
  sneaky: { label: "SNEAKY!", icon: "🤫", className: "mood-sneaky" },
  hungry: { label: "SNACK TIME?", icon: "🍪", className: "mood-hungry" },
  heroic: { label: "HERO MODE!", icon: "🦸", className: "mood-heroic" },
};

export function StoryCutscene({ cutscene, onFinish }: StoryCutsceneProps) {
  const [lineIndex, setLineIndex] = useState(0);

  // Reset to line 0 whenever a new cutscene starts
  useEffect(() => {
    setLineIndex(0);
  }, [cutscene.id]);

  const totalLines = cutscene.lines.length;
  const safeIndex = Math.min(lineIndex, Math.max(0, totalLines - 1));
  const currentLine = cutscene.lines[safeIndex];
  const isLastLine = safeIndex >= totalLines - 1;

  const advance = () => {
    if (isLastLine) {
      onFinish();
    } else {
      setLineIndex((prev) => Math.min(prev + 1, totalLines - 1));
    }
  };

  const goBack = () => {
    setLineIndex((prev) => Math.max(0, prev - 1));
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        if (safeIndex >= totalLines - 1) {
          onFinish();
        } else {
          setLineIndex((prev) => Math.min(prev + 1, totalLines - 1));
        }
      } else if (e.code === "Escape") {
        e.preventDefault();
        onFinish();
      } else if (e.code === "ArrowLeft" && safeIndex > 0) {
        e.preventDefault();
        setLineIndex((prev) => Math.max(0, prev - 1));
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        if (safeIndex >= totalLines - 1) {
          onFinish();
        } else {
          setLineIndex((prev) => Math.min(prev + 1, totalLines - 1));
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [safeIndex, totalLines, onFinish]);

  if (!currentLine) {
    return null;
  }

  const spec = CHARACTER_SPECS[currentLine.speaker];
  const moodKey = currentLine.mood ?? "normal";
  const moodInfo = MOOD_META[moodKey];
  const isNarrator = currentLine.speaker === "narrator";

  return (
    <div
      className="cutscene-overlay"
      style={{ background: cutscene.backdropColor }}
      role="dialog"
      aria-modal="true"
      aria-label={cutscene.title}
    >
      <div className="cutscene-halftone" aria-hidden="true" />

      <div className="cutscene-stage">
        {/* Top Story Header */}
        <header className="cutscene-header">
          <div className="cutscene-title-group">
            <span className="cutscene-act-badge">{cutscene.actBadge}</span>
            <h1 className="cutscene-title">{cutscene.title}</h1>
          </div>

          <button
            type="button"
            className="btn-skip"
            onClick={onFinish}
            title="Skip Cutscene (ESC)"
          >
            Skip Story ⏭
          </button>
        </header>

        {/* Comic-Book Dialogue Panel */}
        <main
          key={`${cutscene.id}-${safeIndex}`}
          className={`cutscene-comic-card ${isNarrator ? "is-narrator" : ""}`}
          style={{
            borderColor: spec.accentColor,
          }}
        >
          {/* Expressive Character Portrait Badge */}
          <div className="cutscene-portrait-col">
            <div
              className={`portrait-ring ${moodInfo.className}`}
              style={{
                background: `radial-gradient(circle at 30% 25%, ${spec.accentColor}, ${spec.primaryColor} 72%)`,
                boxShadow: `0 0 0 5px rgba(255,255,255,0.22), 0 12px 30px rgba(0,0,0,0.45), 0 0 28px ${spec.accentColor}66`,
              }}
            >
              <span className="portrait-emoji" role="img" aria-label={spec.displayName}>
                {spec.emoji}
              </span>
            </div>

            {moodKey !== "normal" && (
              <span className={`mood-badge ${moodInfo.className}`}>
                <span>{moodInfo.icon}</span> {moodInfo.label}
              </span>
            )}
          </div>

          {/* Speech Bubble */}
          <div className="cutscene-dialogue-col">
            <div className="speaker-meta">
              <span
                className="speaker-name-tag"
                style={{
                  backgroundColor: spec.primaryColor,
                  borderColor: spec.accentColor,
                }}
              >
                {currentLine.name || spec.displayName}
              </span>
              <span className="speaker-role">{spec.role}</span>
            </div>

            <div
              className={`speech-bubble ${isNarrator ? "speech-narrator" : ""}`}
              style={
                !isNarrator
                  ? { borderColor: spec.accentColor }
                  : undefined
              }
            >
              <p className="speech-text">
                {isNarrator ? currentLine.text : `“${currentLine.text}”`}
              </p>
            </div>
          </div>
        </main>

        {/* Progress & Controls Footer */}
        <footer className="cutscene-footer">
          <div className="cutscene-progress-group">
            <div className="cutscene-dots" aria-label={`Line ${safeIndex + 1} of ${totalLines}`}>
              {cutscene.lines.map((line, idx) => (
                <button
                  key={`${cutscene.id}-dot-${idx}`}
                  type="button"
                  className={`progress-dot ${idx === safeIndex ? "active" : ""} ${idx < safeIndex ? "seen" : ""}`}
                  onClick={() => setLineIndex(idx)}
                  title={`${line.name}: line ${idx + 1}`}
                  aria-label={`Jump to line ${idx + 1}`}
                />
              ))}
            </div>
            <span className="cutscene-counter">
              {safeIndex + 1} / {totalLines}
            </span>
          </div>

          <div className="cutscene-actions">
            {safeIndex > 0 && (
              <button
                type="button"
                className="btn-secondary"
                onClick={goBack}
              >
                ◀ Back
              </button>
            )}

            <button
              type="button"
              className="btn-primary-glow"
              onClick={advance}
            >
              {isLastLine ? (
                <>
                  Let&apos;s Go! ▶ <kbd className="kbd kbd-inline">SPACE</kbd>
                </>
              ) : (
                <>
                  Next <kbd className="kbd kbd-inline">SPACE / Enter</kbd>
                </>
              )}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
