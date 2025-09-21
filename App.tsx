
import React, { useState, useCallback } from 'react';
import { GameData, GameState, GameDataDefinition, LevelDefinition, RoomDefinition, Room, Level } from './types';
import { DEFAULT_GAME_DATA } from './constants';
import StartScreen from './components/StartScreen';
import GameScreen from './components/GameScreen';
import { generateGameDataFromPdf } from './services/geminiService';
import PixelButton from './components/PixelButton';

export default function App(): React.ReactElement {
  const [gameState, setGameState] = useState<GameState>(GameState.START_SCREEN);
  const [gameData, setGameData] = useState<GameData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isFading, setIsFading] = useState(false);
  const [isMusicPlayerExpanded, setIsMusicPlayerExpanded] = useState(false);

  const triggerTransition = useCallback((callback: () => void) => {
    setIsFading(true);
    setTimeout(() => {
      callback();
      setTimeout(() => setIsFading(false), 50); 
    }, 500);
  }, []);

  const handleStartGame = useCallback((dataDef: GameDataDefinition) => {
    triggerTransition(() => {
        // Augment the game data definition with random layouts
        const augmentedData: GameData = {
        ...dataDef,
        levels: dataDef.levels.map((levelDef: LevelDefinition): Level => ({
            ...levelDef,
            rooms: levelDef.rooms.map((roomDef: RoomDefinition): Room => {
                const width = Math.floor(Math.random() * (25 - 15 + 1)) + 15; // Random width between 15 and 25
                const height = Math.floor(Math.random() * (20 - 10 + 1)) + 10; // Random height between 10 and 20
                const groundTileIndex = Math.floor(Math.random() * 6) + 1; // Random ground tile set 1-6
                const npcX = Math.floor(Math.random() * (width - 4)) + 2; // Random X, not too close to walls
                const npcY = Math.floor(Math.random() * (height / 2 - 4)) + 2; // Random Y in top half
                return {
                    ...roomDef,
                    width,
                    height,
                    groundTileIndex,
                    npcX,
                    npcY,
                };
            })
        }))
        };
        
        setGameData(augmentedData);
        setGameState(GameState.PLAYING);
        setError(null);
    });
  }, [triggerTransition]);

  const handleStartDefault = useCallback(() => {
    handleStartGame(DEFAULT_GAME_DATA);
  }, [handleStartGame]);

  const handleGenerateAndStart = useCallback(async (file: File) => {
    setGameState(GameState.LOADING);
    setError(null);
    try {
      const data = await generateGameDataFromPdf(file);
      handleStartGame(data);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
      setGameState(GameState.START_SCREEN);
    }
  }, [handleStartGame]);

  const handleBackToMenu = useCallback(() => {
    triggerTransition(() => {
        setGameState(GameState.START_SCREEN);
        setGameData(null);
        setError(null);
    });
  }, [triggerTransition]);

  const renderContent = (): React.ReactNode => {
    switch (gameState) {
      case GameState.START_SCREEN:
      case GameState.LOADING:
        return (
          <StartScreen
            onStartDefault={handleStartDefault}
            onGenerateAndStart={handleGenerateAndStart}
            isLoading={gameState === GameState.LOADING}
            error={error}
          />
        );
      case GameState.PLAYING:
      case GameState.DIALOG:
      case GameState.BOSS_FIGHT:
      case GameState.GAME_OVER:
      case GameState.PLAYER_DEATH:
        return gameData ? (
          <GameScreen gameData={gameData} onGameOver={handleBackToMenu} initialGameState={gameState} />
        ) : (
          <StartScreen
            onStartDefault={handleStartDefault}
            onGenerateAndStart={handleGenerateAndStart}
            isLoading={false}
            error="Game data is missing. Please return to the menu."
          />
        );
      default:
        return <div>Unknown game state</div>;
    }
  };
  
  const iframeClasses = isMusicPlayerExpanded
    ? 'fixed inset-0 w-screen h-screen z-50'
    : 'fixed w-[1px] h-[1px] -top-[1px] -left-[1px] opacity-0 pointer-events-none';

  return (
    <main className="bg-[#222034] text-white w-screen h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden">
        {/* Music Icon Button */}

        <PixelButton onClick={() => setIsMusicPlayerExpanded(true)}
        className="absolute top-4 right-4 z-30 text-white transition-colors">
          Music DJ
        </PixelButton>

        {/* Music Player IFrame */}
        <iframe
            src="https://promptdj-one.vercel.app/"
            className={`border-0 transition-opacity duration-300 ease-in-out ${iframeClasses}`}
            title="Prompt DJ Music Player"
        ></iframe>

        {/* Close Button (only when expanded) */}
        {isMusicPlayerExpanded && (
            <button
            onClick={() => setIsMusicPlayerExpanded(false)}
            className="fixed top-4 right-4 z-[60] text-white bg-black bg-opacity-50 rounded-full p-2 hover:bg-opacity-75"
            aria-label="Close Music Player"
            >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
            </button>
        )}

        {renderContent()}

        <div 
            className={`fixed inset-0 bg-black transition-opacity duration-500 pointer-events-none z-40 ${isFading ? 'opacity-100' : 'opacity-0'}`} 
        />
    </main>
  );
}
