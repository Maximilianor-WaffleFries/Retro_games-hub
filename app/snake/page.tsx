"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { ArrowLeft, RefreshCw, Trophy, User } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { User as SupabaseUser } from "@supabase/supabase-js";

// Game constants
const GRID_SIZE = 20;
const CELL_SIZE = 20;
const INITIAL_SPEED = 150;
const SPEED_INCREMENT = 5;

// Direction types
type Direction = "UP" | "DOWN" | "LEFT" | "RIGHT";

// Position type
interface Position {
  x: number;
  y: number;
}

export default function SnakeGame() {
  // Game state
  const [snake, setSnake] = useState<Position[]>([{ x: 10, y: 10 }]);
  const [food, setFood] = useState<Position>({ x: 15, y: 15 });
  const [direction, setDirection] = useState<Direction>("RIGHT");
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [userHighScore, setUserHighScore] = useState(0);
  const [savingScore, setSavingScore] = useState(false);

  // Refs for game loop
  const gameLoopRef = useRef<NodeJS.Timeout | null>(null);
  const directionRef = useRef<Direction>("RIGHT");
  const scoreSavedRef = useRef(false);

  // Generate random food position
  const generateFood = useCallback((currentSnake: Position[]): Position => {
    let newFood: Position;
    do {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
    } while (currentSnake.some((segment) => segment.x === newFood.x && segment.y === newFood.y));
    return newFood;
  }, []);

  // Load user and high score
  useEffect(() => {
    const loadUserAndScore = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user ?? null);

      if (session?.user) {
        // Fetch user's high score from profiles
        const { data: profile } = await supabase
          .from('profiles')
          .select('high_score')
          .eq('id', session.user.id)
          .single();

        if (profile) {
          setUserHighScore(profile.high_score || 0);
        }
      }
    };

    loadUserAndScore();
  }, []);

  // Save score to Supabase
  const saveScoreToSupabase = useCallback(async (finalScore: number) => {
    if (!user || scoreSavedRef.current) return;

    setSavingScore(true);
    scoreSavedRef.current = true;

    // Check if this is a new high score
    if (finalScore > userHighScore) {
      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          high_score: finalScore,
          updated_at: new Date().toISOString()
        });

      if (!error) {
        setUserHighScore(finalScore);
        setHighScore(finalScore);
      }
    }

    setSavingScore(false);
  }, [user, userHighScore]);

  // Reset game
  const resetGame = useCallback(() => {
    const initialSnake = [{ x: 10, y: 10 }];
    setSnake(initialSnake);
    setFood(generateFood(initialSnake));
    setDirection("RIGHT");
    directionRef.current = "RIGHT";
    setGameOver(false);
    setScore(0);
    setIsPaused(false);
    setGameStarted(true);
    scoreSavedRef.current = false;
  }, [generateFood]);

  // Handle keyboard input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!gameStarted && !gameOver) {
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
          setGameStarted(true);
        }
      }

      if (e.key === " " || e.key === "Escape") {
        e.preventDefault();
        if (!gameOver) {
          setIsPaused((prev) => !prev);
        }
        return;
      }

      if (gameOver || isPaused || !gameStarted) return;

      const currentDir = directionRef.current;

      switch (e.key) {
        case "ArrowUp":
        case "w":
        case "W":
          if (currentDir !== "DOWN") {
            setDirection("UP");
            directionRef.current = "UP";
          }
          break;
        case "ArrowDown":
        case "s":
        case "S":
          if (currentDir !== "UP") {
            setDirection("DOWN");
            directionRef.current = "DOWN";
          }
          break;
        case "ArrowLeft":
        case "a":
        case "A":
          if (currentDir !== "RIGHT") {
            setDirection("LEFT");
            directionRef.current = "LEFT";
          }
          break;
        case "ArrowRight":
        case "d":
        case "D":
          if (currentDir !== "LEFT") {
            setDirection("RIGHT");
            directionRef.current = "RIGHT";
          }
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gameOver, isPaused, gameStarted]);

  // Game loop
  useEffect(() => {
    if (!gameStarted || gameOver || isPaused) {
      if (gameLoopRef.current) {
        clearInterval(gameLoopRef.current);
        gameLoopRef.current = null;
      }
      return;
    }

    const moveSnake = () => {
      setSnake((prevSnake) => {
        const head = { ...prevSnake[0] };
        const currentDirection = directionRef.current;

        switch (currentDirection) {
          case "UP":
            head.y -= 1;
            break;
          case "DOWN":
            head.y += 1;
            break;
          case "LEFT":
            head.x -= 1;
            break;
          case "RIGHT":
            head.x += 1;
            break;
        }

        // Check wall collision
        if (
          head.x < 0 ||
          head.x >= GRID_SIZE ||
          head.y < 0 ||
          head.y >= GRID_SIZE
        ) {
          setGameOver(true);
          const newHighScore = Math.max(score, userHighScore);
          setHighScore(newHighScore);
          // Save to Supabase if user is logged in
          if (user && score > userHighScore) {
            saveScoreToSupabase(score);
          }
          return prevSnake;
        }

        // Check self collision
        if (prevSnake.some((segment) => segment.x === head.x && segment.y === head.y)) {
          setGameOver(true);
          const newHighScore = Math.max(score, userHighScore);
          setHighScore(newHighScore);
          // Save to Supabase if user is logged in
          if (user && score > userHighScore) {
            saveScoreToSupabase(score);
          }
          return prevSnake;
        }

        const newSnake = [head, ...prevSnake];

        // Check food collision
        if (head.x === food.x && head.y === food.y) {
          setScore((prev) => prev + 10);
          setFood(generateFood(newSnake));
        } else {
          newSnake.pop();
        }

        return newSnake;
      });
    };

    const speed = Math.max(50, INITIAL_SPEED - Math.floor(score / 50) * SPEED_INCREMENT);
    gameLoopRef.current = setInterval(moveSnake, speed);

    return () => {
      if (gameLoopRef.current) {
        clearInterval(gameLoopRef.current);
      }
    };
  }, [gameStarted, gameOver, isPaused, food, score, generateFood]);

  // Render game grid
  const renderGrid = () => {
    const cells = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const isSnakeHead = snake[0].x === x && snake[0].y === y;
        const isSnakeBody = snake.slice(1).some((segment) => segment.x === x && segment.y === y);
        const isFood = food.x === x && food.y === y;

        let cellClass = "w-5 h-5 border border-slate-800 ";

        if (isSnakeHead) {
          cellClass += "bg-green-400 rounded-sm shadow-lg shadow-green-400/50";
        } else if (isSnakeBody) {
          cellClass += "bg-green-600 rounded-sm";
        } else if (isFood) {
          cellClass += "bg-red-500 rounded-full animate-pulse shadow-lg shadow-red-500/50";
        } else {
          cellClass += "bg-slate-900";
        }

        cells.push(<div key={`${x}-${y}`} className={cellClass} />);
      }
    }
    return cells;
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4">
      {/* Back to Home Button */}
      <div className="absolute top-4 left-4">
        <Link
          href="/"
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <ArrowLeft className="h-5 w-5" />
          Back to Home
        </Link>
      </div>

      {/* Score Display */}
      <div className="flex gap-8 mb-6">
        <div className="flex items-center gap-2 text-white">
          <Trophy className="h-5 w-5 text-yellow-400" />
          <span className="text-lg font-semibold">Score: {score}</span>
        </div>
        <div className="flex items-center gap-2 text-white">
          <span className="text-lg font-semibold text-slate-400">
            High Score: {highScore}
          </span>
        </div>
      </div>

      {/* Game Board */}
      <div className="relative">
        <div
          className="grid bg-slate-800 rounded-lg p-2 shadow-2xl shadow-blue-500/10"
          style={{
            gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
            gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`,
          }}
        >
          {renderGrid()}
        </div>

        {/* Overlay for game states */}
        {!gameStarted && !gameOver && (
          <div className="absolute inset-0 bg-slate-900/80 flex flex-col items-center justify-center rounded-lg">
            <h2 className="text-3xl font-bold text-white mb-4">🐍 Snake Game</h2>
            <p className="text-slate-300 mb-6 text-center">
              Use arrow keys or WASD to move
            </p>
            <button
              onClick={resetGame}
              className="px-6 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-500 transition-colors"
            >
              Start Game
            </button>
          </div>
        )}

        {isPaused && !gameOver && (
          <div className="absolute inset-0 bg-slate-900/80 flex flex-col items-center justify-center rounded-lg">
            <h2 className="text-3xl font-bold text-white mb-4">Paused</h2>
            <button
              onClick={() => setIsPaused(false)}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-500 transition-colors"
            >
              Resume
            </button>
          </div>
        )}

        {gameOver && (
          <div className="absolute inset-0 bg-slate-900/80 flex flex-col items-center justify-center rounded-lg">
            <h2 className="text-3xl font-bold text-red-400 mb-2">Game Over!</h2>
            <p className="text-xl text-white mb-2">Final Score: {score}</p>
            {score >= userHighScore && score > 0 && (
              <p className="text-yellow-400 mb-4 font-semibold">🏆 New High Score!</p>
            )}
            {user ? (
              <p className="text-slate-300 mb-4 text-sm">
                {savingScore ? 'Saving score...' : `Your best: ${userHighScore}`}
              </p>
            ) : (
              <div className="flex items-center gap-2 text-slate-300 mb-4 text-sm">
                <User className="h-4 w-4" />
                <span>Sign in to save your high score</span>
              </div>
            )}
            <button
              onClick={resetGame}
              className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-500 transition-colors"
            >
              <RefreshCw className="h-5 w-5" />
              Play Again
            </button>
          </div>
        )}
      </div>

      {/* Controls Info */}
      <div className="mt-6 text-slate-400 text-sm text-center">
        <p>Arrow Keys / WASD - Move | Space / Esc - Pause</p>
      </div>

      {/* Mobile Controls */}
      <div className="mt-6 grid grid-cols-3 gap-2 md:hidden">
        <div />
        <button
          onClick={() => {
            if (directionRef.current !== "DOWN") {
              setDirection("UP");
              directionRef.current = "UP";
            }
          }}
          className="p-4 bg-slate-800 text-white rounded-lg active:bg-slate-700"
        >
          ▲
        </button>
        <div />
        <button
          onClick={() => {
            if (directionRef.current !== "RIGHT") {
              setDirection("LEFT");
              directionRef.current = "LEFT";
            }
          }}
          className="p-4 bg-slate-800 text-white rounded-lg active:bg-slate-700"
        >
          ◄
        </button>
        <button
          onClick={() => setIsPaused((prev) => !prev)}
          className="p-4 bg-slate-700 text-white rounded-lg active:bg-slate-600"
        >
          ⏸
        </button>
        <button
          onClick={() => {
            if (directionRef.current !== "LEFT") {
              setDirection("RIGHT");
              directionRef.current = "RIGHT";
            }
          }}
          className="p-4 bg-slate-800 text-white rounded-lg active:bg-slate-700"
        >
          ►
        </button>
        <div />
        <button
          onClick={() => {
            if (directionRef.current !== "UP") {
              setDirection("DOWN");
              directionRef.current = "DOWN";
            }
          }}
          className="p-4 bg-slate-800 text-white rounded-lg active:bg-slate-700"
        >
          ▼
        </button>
        <div />
      </div>
    </div>
  );
}