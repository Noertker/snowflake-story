import { useCallback, useEffect, useRef, useState } from "react";
import { CUTSCENES, LEVELS } from "./storyData";
import { gameAudio } from "./sim/audio";
import {
  createLevelState,
  extractHudSnapshot,
  resetPlayerAfterDefeat,
} from "./sim/gameEngine";
import { GameScene } from "./scene/GameScene";
import { HudOverlay } from "./ui/HudOverlay";
import { LevelClearModal, StartMenu, VictoryModal } from "./ui/StartMenu";
import { StoryCutscene } from "./ui/StoryCutscene";
import type {
  ControlInput,
  GameScreen,
  GraphicsQuality,
  HudSnapshot,
  LevelId,
  SimState,
} from "./types";

function emptyInput(): ControlInput {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    action: false,
    interact: false,
    sprint: false,
  };
}

export function App() {
  const [screen, setScreen] = useState<GameScreen>("menu");
  const [levelId, setLevelId] = useState<LevelId>(1);
  const [activeCutsceneId, setActiveCutsceneId] = useState<string>("act1_intro");
  const [afterCutsceneScreen, setAfterCutsceneScreen] = useState<"playing" | "victory">("playing");
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>("high");
  const [muted, setMuted] = useState(false);
  const [levelVersion, setLevelVersion] = useState(1);
  const [totalScore, setTotalScore] = useState(0);

  const simStateRef = useRef<SimState>(createLevelState(1));
  const inputRef = useRef<ControlInput>(emptyInput());
  const levelClearHandledRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(() =>
    extractHudSnapshot(simStateRef.current),
  );

  const clearInputs = useCallback(() => {
    const inp = inputRef.current;
    inp.up = false;
    inp.down = false;
    inp.left = false;
    inp.right = false;
    inp.action = false;
    inp.interact = false;
    inp.sprint = false;
  }, []);

  const loadLevel = useCallback(
    (id: LevelId, playIntroCutscene: boolean) => {
      clearInputs();
      const nextState = createLevelState(id);
      simStateRef.current = nextState;
      levelClearHandledRef.current = false;
      setLevelId(id);
      setHud(extractHudSnapshot(nextState));
      setLevelVersion((v) => v + 1);

      const meta = LEVELS.find((l) => l.id === id) ?? LEVELS[0];
      if (playIntroCutscene) {
        setActiveCutsceneId(meta.introCutsceneId);
        setAfterCutsceneScreen("playing");
        setScreen("cutscene");
      } else {
        setScreen("playing");
      }
    },
    [clearInputs],
  );

  const handleStartStory = useCallback(() => {
    setTotalScore(0);
    loadLevel(1, true);
  }, [loadLevel]);

  const handleStartLevel = useCallback(
    (id: LevelId) => {
      loadLevel(id, true);
    },
    [loadLevel],
  );

  const handleSelectLevelFromHud = useCallback(
    (id: LevelId) => {
      loadLevel(id, false);
    },
    [loadLevel],
  );

  const handleRestartLevel = useCallback(() => {
    clearInputs();
    if (simStateRef.current.phase === "defeated") {
      resetPlayerAfterDefeat(simStateRef.current);
      setHud(extractHudSnapshot(simStateRef.current));
      setScreen("playing");
    } else {
      loadLevel(levelId, false);
    }
  }, [clearInputs, levelId, loadLevel]);

  const handleReplayCutscene = useCallback(() => {
    clearInputs();
    const meta = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0];
    setActiveCutsceneId(meta.introCutsceneId);
    setAfterCutsceneScreen("playing");
    setScreen("cutscene");
  }, [clearInputs, levelId]);

  const handleCutsceneFinish = useCallback(() => {
    clearInputs();
    setScreen(afterCutsceneScreen);
  }, [afterCutsceneScreen, clearInputs]);

  const handleNextLevel = useCallback(() => {
    if (levelId < 5) {
      loadLevel((levelId + 1) as LevelId, true);
    } else {
      setActiveCutsceneId("victory_outro");
      setAfterCutsceneScreen("victory");
      setScreen("cutscene");
    }
  }, [levelId, loadLevel]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      gameAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleHudSync = useCallback(
    (snapshot: HudSnapshot) => {
      setHud(snapshot);
      if (
        snapshot.phase === "level_clear" &&
        screen === "playing" &&
        !levelClearHandledRef.current
      ) {
        levelClearHandledRef.current = true;
        clearInputs();
        setTotalScore((prev) => prev + snapshot.score);
        if (snapshot.levelId === 5) {
          setActiveCutsceneId("victory_outro");
          setAfterCutsceneScreen("victory");
          setScreen("cutscene");
        } else {
          setScreen("level_clear");
        }
      }
    },
    [clearInputs, screen],
  );

  // Global keyboard controls during active gameplay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== "playing") return;
      const code = e.code;
      const inp = inputRef.current;

      if (
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        code === "Space"
      ) {
        e.preventDefault();
      }

      if (code === "KeyW" || code === "ArrowUp") inp.up = true;
      if (code === "KeyS" || code === "ArrowDown") inp.down = true;
      if (code === "KeyA" || code === "ArrowLeft") inp.left = true;
      if (code === "KeyD" || code === "ArrowRight") inp.right = true;
      if (code === "Space") inp.action = true;
      if (code === "KeyE" || code === "KeyF") inp.interact = true;
      if (code === "ShiftLeft" || code === "ShiftRight") inp.sprint = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const inp = inputRef.current;
      if (code === "KeyW" || code === "ArrowUp") inp.up = false;
      if (code === "KeyS" || code === "ArrowDown") inp.down = false;
      if (code === "KeyA" || code === "ArrowLeft") inp.left = false;
      if (code === "KeyD" || code === "ArrowRight") inp.right = false;
      if (code === "Space") inp.action = false;
      if (code === "KeyE" || code === "KeyF") inp.interact = false;
      if (code === "ShiftLeft" || code === "ShiftRight") inp.sprint = false;
    };

    const onBlur = () => clearInputs();

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [clearInputs, screen]);

  // Allow clicking canvas to toss a Cookie Bomb / trigger Action!
  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (screen !== "playing") return;
      if ((e.target as HTMLElement)?.tagName !== "CANVAS") return;
      inputRef.current.action = true;
    },
    [screen],
  );

  const handleCanvasPointerUp = useCallback(() => {
    inputRef.current.action = false;
  }, []);

  const activeCutscene = CUTSCENES[activeCutsceneId] ?? CUTSCENES.act1_intro;

  return (
    <div
      className="app-shell"
      onPointerDown={handleCanvasPointerDown}
      onPointerUp={handleCanvasPointerUp}
    >
      <GameScene
        simStateRef={simStateRef}
        inputRef={inputRef}
        graphicsQuality={graphicsQuality}
        paused={screen !== "playing"}
        levelVersion={levelVersion}
        onHudSync={handleHudSync}
      />

      {screen === "playing" && (
        <HudOverlay
          hud={hud}
          graphicsQuality={graphicsQuality}
          setGraphicsQuality={setGraphicsQuality}
          muted={muted}
          onToggleMute={handleToggleMute}
          onSelectLevel={handleSelectLevelFromHud}
          onOpenMenu={() => {
            clearInputs();
            setScreen("menu");
          }}
          onRestartLevel={handleRestartLevel}
          onReplayCutscene={handleReplayCutscene}
        />
      )}

      {screen === "menu" && (
        <StartMenu
          onStartStory={handleStartStory}
          onStartLevel={handleStartLevel}
          graphicsQuality={graphicsQuality}
          setGraphicsQuality={setGraphicsQuality}
        />
      )}

      {screen === "cutscene" && (
        <StoryCutscene
          cutscene={activeCutscene}
          onFinish={handleCutsceneFinish}
        />
      )}

      {screen === "level_clear" && (
        <LevelClearModal
          levelId={levelId}
          score={hud.score}
          onNextLevel={handleNextLevel}
          onReplay={() => loadLevel(levelId, false)}
          onMenu={() => setScreen("menu")}
        />
      )}

      {screen === "victory" && (
        <VictoryModal
          totalScore={totalScore}
          onPlayAgain={handleStartStory}
          onWatchEnding={() => {
            setActiveCutsceneId("victory_outro");
            setAfterCutsceneScreen("victory");
            setScreen("cutscene");
          }}
          onMenu={() => setScreen("menu")}
        />
      )}
    </div>
  );
}
