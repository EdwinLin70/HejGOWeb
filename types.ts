
export interface NPC {
  name: string;
  dialog: string[];
}

export interface GateQuestion {
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

export interface Boss {
  name: string;
  introDialog: string[];
  questions: {
    question: string;
    options: string[];
    correctAnswerIndex: number;
    explanation: string;
  }[];
  winDialog: string[];
  loseDialog: string[];
}

// --- Data Definitions (Content Only, from API/Constants) ---

export interface RoomDefinition {
  id: number;
  npc: NPC;
  isBossRoom?: boolean;
  gateQuestion?: GateQuestion;
  npcVariant: number;
}

export interface LevelDefinition {
  id: number;
  title: string;
  rooms: RoomDefinition[];
  boss: Boss;
}

export interface GameDataDefinition {
  title: string;
  levels: LevelDefinition[];
}


// --- Runtime Data (Content + Generated Layout) ---

export interface Room {
  id: number;
  width: number; // in grid units
  height: number; // in grid units
  npc: NPC;
  isBossRoom?: boolean;
  gateQuestion?: GateQuestion;
  npcVariant: number;
  groundTileIndex: number;
  npcX: number;
  npcY: number;
}

export interface Level {
  id: number;
  title: string;
  rooms: Room[];
  boss: Boss;
}

export interface GameData {
  title: string;
  levels: Level[];
}

// --- Other types ---

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Player {
  x: number;
  y: number;
  isMoving: boolean;
  direction: Direction;
}

export enum GameState {
  START_SCREEN,
  LOADING,
  PLAYING,
  DIALOG,
  BOSS_FIGHT,
  GAME_OVER,
  PLAYER_DEATH,
}

export interface Fireball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
}
