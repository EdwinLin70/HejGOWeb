
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { GameData, Player, Room, Fireball, Level } from '../types';
import { GameState } from '../types';
import { TILE_SIZE, PLAYER_SPEED, PLAYER_INITIAL_HP, PLAYER_INVINCIBILITY_DURATION, BOSS_SPEED, FIREBALL_SPEED, BOSS_FIRE_RATE, PLAYER_ANIMATION_SPEED, NPC_ANIMATION_SPEED, SLIME_GROW_TIME, SLIME_PAUSE_TIME, SLIME_SHRINK_TIME, SLIME_MAX_SCALE, FIREBALL_ANIMATION_SPEED } from '../constants';
import PixelButton from './PixelButton';

interface GameScreenProps {
  gameData: GameData;
  onGameOver: () => void;
  initialGameState: GameState;
}

// Character dimensions in tiles
const PLAYER_WIDTH_TILES = 1.125;
const PLAYER_HEIGHT_TILES = 1.6875;
const BOSS_BASE_WIDTH_TILES = 1.92;
const BOSS_BASE_HEIGHT_TILES = 2.88;


const GameScreen: React.FC<GameScreenProps> = ({ gameData, onGameOver, initialGameState }) => {
  const [gameState, setGameState] = useState<GameState>(initialGameState);
  const [currentLevelIndex, setCurrentLevelIndex] = useState(0);
  const [currentRoomIndex, setCurrentRoomIndex] = useState(0);
  const [player, setPlayer] = useState<Player>({ x: 3, y: 3, isMoving: false, direction: 'down' });
  const [dialogIndex, setDialogIndex] = useState(0);
  const [clearedRoomIds, setClearedRoomIds] = useState(new Set<string>());
  const [gateQuestionActive, setGateQuestionActive] = useState(false);
  const [gateAnswerFeedback, setGateAnswerFeedback] = useState<string | null>(null);
  const [isDoorOnCooldown, setIsDoorOnCooldown] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(true);

  // Animation State
  const [playerFrame, setPlayerFrame] = useState(1);
  const [npcFrame, setNpcFrame] = useState(1);
  const [bossFrame, setBossFrame] = useState(1);
  const [fireballFrame, setFireballFrame] = useState(1);

  // Boss fight state
  const [bossQuestionIndex, setBossQuestionIndex] = useState(0);
  const [bossMessage, setBossMessage] = useState<string | null>(null);
  const [playerHp, setPlayerHp] = useState(PLAYER_INITIAL_HP);
  const [bossHp, setBossHp] = useState(0);
  const [isPlayerInvincible, setIsPlayerInvincible] = useState(false);
  const [fireballs, setFireballs] = useState<Fireball[]>([]);
  const [bossPosition, setBossPosition] = useState({ x: 2, y: 2, xDirection: 1, yDirection: 0.5 });
  const [isBossAttacking, setIsBossAttacking] = useState(false);
  const [levelBossVariants, setLevelBossVariants] = useState<Record<number, number>>({});
  
  // Slime boss state
  const [slimeState, setSlimeState] = useState<'idle' | 'growing' | 'shrinking'>('idle');
  const [slimeScale, setSlimeScale] = useState(1);
  const slimeTimerRef = useRef(0);
  
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const gameContainerRef = useRef<HTMLDivElement>(null);
  const lastTimeRef = useRef<number>(0);
  const gameLoopRef = useRef<((timestamp: number) => void) | null>(null);
  const lastFireballTimeRef = useRef(0);
  const playerInvincibleTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Refs for instant state access in game loop to avoid stale closures
  const playerRef = useRef(player);
  const isPlayerInvincibleRef = useRef(isPlayerInvincible);
  const bossHpRef = useRef(bossHp);

  // Sync state to refs for use in the game loop
  useEffect(() => { playerRef.current = player; }, [player]);
  useEffect(() => { bossHpRef.current = bossHp; }, [bossHp]);
  
  // NOTE: isPlayerInvincibleRef is managed manually to prevent race conditions causing double damage.
  // The state is for UI, the ref is for game logic.
  
  const triggerTransition = useCallback((callback: () => void) => {
    setIsTransitioning(true);
    setTimeout(() => {
        callback();
        setTimeout(() => setIsTransitioning(false), 50); 
    }, 500);
  }, []);

  const currentLevel: Level = gameData.levels[currentLevelIndex];
  const currentRoom: Room = currentLevel.rooms[currentRoomIndex];
  const currentBoss = currentLevel.boss;
  const currentBossVariant = levelBossVariants[currentLevelIndex];
  const npc = currentRoom.npc;
  const isBossActive = gameState === GameState.BOSS_FIGHT;
  const isBossMoving = isBossActive && dialogIndex >= currentBoss.introDialog.length;
  const isCurrentRoomCleared = clearedRoomIds.has(`${currentLevel.id}-${currentRoom.id}`);

  const isNearNpc = Math.sqrt((player.x - currentRoom.npcX)**2 + (player.y - currentRoom.npcY)**2) < 2.5;

  // Animation Timers
  useEffect(() => {
    const timer = setInterval(() => {
      setPlayerFrame(prev => {
        if (player.isMoving) {
          return 5 + ((prev - 5 + 1) % 4);
        }
        return 1 + ((prev - 1 + 1) % 4);
      });
    }, PLAYER_ANIMATION_SPEED);
    return () => clearInterval(timer);
  }, [player.isMoving]);
  
  useEffect(() => {
    setPlayerFrame(player.isMoving ? 5 : 1);
  }, [player.isMoving]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNpcFrame(prev => 1 + ((prev - 1 + 1) % 4));
    }, NPC_ANIMATION_SPEED);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setBossFrame(prev => {
        if (isBossMoving) {
          return 5 + ((prev - 5 + 1) % 4);
        }
        return 1 + ((prev - 1 + 1) % 4);
      });
    }, NPC_ANIMATION_SPEED);
    return () => clearInterval(timer);
  }, [isBossMoving]);
  
  useEffect(() => {
    setBossFrame(isBossMoving ? 5 : 1);
  }, [isBossMoving]);
  
  useEffect(() => {
    const timer = setInterval(() => {
      setFireballFrame(prev => 1 + (prev % 5));
    }, FIREBALL_ANIMATION_SPEED);
    return () => clearInterval(timer);
  }, []);
  
  // Initial fade-in
  useEffect(() => {
    const timer = setTimeout(() => setIsTransitioning(false), 100);
    return () => clearTimeout(timer);
  }, []);

  // Room/Level Change Effect
  useEffect(() => {
    setPlayer({ x: 3, y: currentRoom.height - (PLAYER_HEIGHT_TILES + 2), isMoving: false, direction: 'down' });
    setGateQuestionActive(false);
    setGateAnswerFeedback(null);
    setGameState(GameState.PLAYING);
    setFireballs([]); // Clear any lingering fireballs
  
    // Set boss variant for the new level if not already set
    setLevelBossVariants(prev => {
        if (prev[currentLevelIndex]) {
            return prev; // Variant already exists, happens on level restart
        }
        const newVariant = Math.floor(Math.random() * 3) + 1;
        return { ...prev, [currentLevelIndex]: newVariant };
    });

    // Set a cooldown on the door to prevent instant re-triggering
    setIsDoorOnCooldown(true);
    const cooldownTimer = setTimeout(() => setIsDoorOnCooldown(false), 500);

    if (currentRoom.isBossRoom) {
      setGameState(GameState.BOSS_FIGHT);
    }

    return () => clearTimeout(cooldownTimer);
  }, [currentLevelIndex, currentRoomIndex, currentRoom.height, currentRoom.isBossRoom]);

  // Boss Fight Initialization Effect
  useEffect(() => {
    if (gameState === GameState.BOSS_FIGHT) {
      setBossHp(currentBoss.questions.length);
      setFireballs([]);
      setBossPosition({ x: currentRoom.width / 2, y: 3, xDirection: 1, yDirection: 0.5 });
      setBossQuestionIndex(0);
      setDialogIndex(0);
      setBossMessage(null);
      setIsPlayerInvincible(false);
      isPlayerInvincibleRef.current = false;
      setPlayer({ x: currentRoom.width / 2, y: currentRoom.height - (PLAYER_HEIGHT_TILES + 2), isMoving: false, direction: 'down' });
      // Reset slime state
      setSlimeState('idle');
      setSlimeScale(1);
      slimeTimerRef.current = 0;
      if (playerInvincibleTimerRef.current) clearTimeout(playerInvincibleTimerRef.current);
    }
  }, [gameState, currentLevelIndex, currentBoss.questions.length, currentRoom.width, currentRoom.height]);

  // Player Death Effect
  useEffect(() => {
    if (playerHp <= 0 && gameState !== GameState.PLAYER_DEATH) {
      if (playerInvincibleTimerRef.current) clearTimeout(playerInvincibleTimerRef.current);
      setGameState(GameState.PLAYER_DEATH);
      setIsPlayerInvincible(false); // Reset invincibility UI
      isPlayerInvincibleRef.current = false; // Reset invincibility logic
      setDialogIndex(0); // Reset dialog for lose message
    }
  }, [playerHp, gameState]);


  const proceedDialog = useCallback(() => {
    if (gameState === GameState.DIALOG) {
      if (dialogIndex < npc.dialog.length - 1) {
        setDialogIndex(prev => prev + 1);
      } else {
        setDialogIndex(0);
        setGameState(GameState.PLAYING);
        if (!currentRoom.isBossRoom) {
             setClearedRoomIds(prev => {
                const newSet = new Set(prev);
                newSet.add(`${currentLevel.id}-${currentRoom.id}`);
                return newSet;
            });
        }
      }
    }
  }, [gameState, dialogIndex, npc.dialog.length, currentRoom, currentLevel]);

  const handleLevelRestart = useCallback(() => {
    triggerTransition(() => {
        setPlayerHp(PLAYER_INITIAL_HP);
        setCurrentRoomIndex(0);
    });
  }, [triggerTransition]);

  // Keyboard input handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed.current[e.key.toLowerCase()] = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.key.toLowerCase()] = false;
      const key = e.key.toLowerCase();
      const isSpaceOrEnter = key === 'enter' || e.code === 'Space';

      if (key === 'e' && isNearNpc && gameState === GameState.PLAYING && !currentRoom.isBossRoom) {
        setGameState(GameState.DIALOG);
        setDialogIndex(0);
      }

      if (isSpaceOrEnter) {
        if (gameState === GameState.DIALOG) proceedDialog();
        else if (gameState === GameState.BOSS_FIGHT && dialogIndex < currentBoss.introDialog.length) setDialogIndex(d => d + 1);
        else if (gameState === GameState.GAME_OVER) {
          const endDialog = currentBoss.winDialog;
          if (dialogIndex < endDialog.length - 1) setDialogIndex(d => d + 1);
          else onGameOver();
        } else if (gameState === GameState.PLAYER_DEATH) {
            const loseDialog = currentBoss.loseDialog;
            const isLastMessage = dialogIndex >= loseDialog.length - 1;
            if (!isLastMessage) {
                setDialogIndex(d => d + 1);
            } else {
                handleLevelRestart();
            }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [gameState, isNearNpc, currentRoom.isBossRoom, proceedDialog, currentBoss, dialogIndex, onGameOver, handleLevelRestart]);
  
  const handlePlayerDamage = useCallback(() => {
    if (isPlayerInvincibleRef.current || bossHpRef.current <= 0) return;
    
    // INSTANTLY update ref to prevent double damage
    isPlayerInvincibleRef.current = true;
    
    setPlayerHp(hp => hp - 1);
    setIsPlayerInvincible(true); // For UI changes

    if (playerInvincibleTimerRef.current) clearTimeout(playerInvincibleTimerRef.current);
    
    playerInvincibleTimerRef.current = setTimeout(() => {
      setIsPlayerInvincible(false);
      isPlayerInvincibleRef.current = false; // Sync ref back
    }, PLAYER_INVINCIBILITY_DURATION);
  }, []);


  // Game Loop Logic
  gameLoopRef.current = (timestamp: number) => {
    if (!lastTimeRef.current) lastTimeRef.current = timestamp;
    const deltaTime = (timestamp - lastTimeRef.current) / 1000;
    lastTimeRef.current = timestamp;

    if ((gameState === GameState.PLAYING || isBossMoving) && !gateQuestionActive) {
      let dx = 0;
      let dy = 0;
      if (keysPressed.current['w']) dy -= 1;
      if (keysPressed.current['s']) dy += 1;
      if (keysPressed.current['a']) dx -= 1;
      if (keysPressed.current['d']) dx += 1;

      const isMovingNow = dx !== 0 || dy !== 0;

      setPlayer(p => {
        let newX = p.x;
        let newY = p.y;
        let newDirection = p.direction;

        if(isMovingNow) {
            if (dx > 0) newDirection = 'right';
            else if (dx < 0) newDirection = 'left';

            const magnitude = Math.sqrt(dx * dx + dy * dy);
            const moveX = (dx / magnitude) * PLAYER_SPEED * deltaTime;
            const moveY = (dy / magnitude) * PLAYER_SPEED * deltaTime;
            newX += moveX;
            newY += moveY;
        }
        
        const doorTopY = Math.floor(currentRoom.height / 2 - 1);
        const doorRect = { x: currentRoom.width - 1, y: doorTopY, width: 1, height: 2 };
        const playerRect = { x: newX, y: newY, width: PLAYER_WIDTH_TILES, height: PLAYER_HEIGHT_TILES };
        
        if (isCurrentRoomCleared && !isDoorOnCooldown && !currentRoom.isBossRoom && playerRect.x + playerRect.width > doorRect.x) {
            if(playerRect.y < doorRect.y + doorRect.height && playerRect.y + playerRect.height > doorRect.y) {
                if (currentRoom.gateQuestion) {
                    setGateQuestionActive(true);
                } else {
                    triggerTransition(() => setCurrentRoomIndex(prev => prev + 1));
                }
                return {...p, isMoving: false};
            }
        }

        return {
            x: Math.max(1, Math.min(currentRoom.width - (PLAYER_WIDTH_TILES + 1), newX)),
            y: Math.max(1, Math.min(currentRoom.height - (PLAYER_HEIGHT_TILES + 1), newY)),
            isMoving: isMovingNow,
            direction: newDirection
        };
      });
    }

    if (isBossMoving) {
      setBossPosition(prev => {
        const bossWidthInTiles = BOSS_BASE_WIDTH_TILES * slimeScale;
        const bossHeightInTiles = BOSS_BASE_HEIGHT_TILES * slimeScale;
        let newX = prev.x + prev.xDirection * BOSS_SPEED * deltaTime;
        let newY = prev.y + prev.yDirection * BOSS_SPEED * deltaTime;
        let newXDirection = prev.xDirection;
        let newYDirection = prev.yDirection;
        if (newX <= 1 || newX >= currentRoom.width - bossWidthInTiles) newXDirection *= -1;
        if (newY <= 1 || newY >= (currentRoom.height / 2) - bossHeightInTiles) newYDirection *= -1;
        return { x: Math.max(1, Math.min(currentRoom.width - bossWidthInTiles, newX)), y: Math.max(1, Math.min((currentRoom.height / 2) - bossHeightInTiles, newY)), xDirection: newXDirection, yDirection: newYDirection };
      });
      
      const currentPlayer = playerRef.current;

      // Boss Attack Logic
      switch (currentBossVariant) {
        case 1: // Caster
          if (timestamp - lastFireballTimeRef.current > BOSS_FIRE_RATE) {
            lastFireballTimeRef.current = timestamp;
            setIsBossAttacking(true);
            setTimeout(() => setIsBossAttacking(false), 200);
            const angleRad = Math.atan2((currentPlayer.y + (PLAYER_HEIGHT_TILES/2)) - (bossPosition.y + (BOSS_BASE_HEIGHT_TILES/2)), (currentPlayer.x + (PLAYER_WIDTH_TILES/2)) - (bossPosition.x + (BOSS_BASE_WIDTH_TILES/2)));
            const angleDeg = angleRad * (180 / Math.PI);
            const newFireball: Fireball = { x: bossPosition.x + (BOSS_BASE_WIDTH_TILES/2), y: bossPosition.y + (BOSS_BASE_HEIGHT_TILES/2), vx: Math.cos(angleRad) * FIREBALL_SPEED, vy: Math.sin(angleRad) * FIREBALL_SPEED, angle: angleDeg };
            setFireballs(prev => [...prev, newFireball]);
          }
          break;
        case 2: // Nova Caster
          if (timestamp - lastFireballTimeRef.current > BOSS_FIRE_RATE * 3) {
            lastFireballTimeRef.current = timestamp;
            setIsBossAttacking(true);
            setTimeout(() => setIsBossAttacking(false), 200);
            const newFireballs: Fireball[] = [];
            for (let i = 0; i < 12; i++) {
              const angleRad = (Math.PI * 2 / 12) * i;
              const angleDeg = angleRad * (180 / Math.PI);
              newFireballs.push({ x: bossPosition.x + (BOSS_BASE_WIDTH_TILES/2), y: bossPosition.y + (BOSS_BASE_HEIGHT_TILES/2), vx: Math.cos(angleRad) * FIREBALL_SPEED, vy: Math.sin(angleRad) * FIREBALL_SPEED, angle: angleDeg });
            }
            setFireballs(prev => [...prev, ...newFireballs]);
          }
          break;
        case 3: // Slime
          const now = timestamp;
          if (now - slimeTimerRef.current > SLIME_PAUSE_TIME) {
            if (slimeState === 'idle') {
                setSlimeState(slimeScale === 1 ? 'growing' : 'shrinking');
                slimeTimerRef.current = now;
            }
          }

          if (slimeState === 'growing') {
            const progress = (now - slimeTimerRef.current) / SLIME_GROW_TIME;
            setSlimeScale(1 + (SLIME_MAX_SCALE - 1) * Math.min(progress, 1));
            if (progress >= 1) {
                setSlimeState('idle');
                slimeTimerRef.current = now;
            }
          } else if (slimeState === 'shrinking') {
              const progress = (now - slimeTimerRef.current) / SLIME_SHRINK_TIME;
              setSlimeScale(SLIME_MAX_SCALE - (SLIME_MAX_SCALE - 1) * Math.min(progress, 1));
              if (progress >= 1) {
                  setSlimeState('idle');
                  slimeTimerRef.current = now;
              }
          }
          
          if (slimeScale > 1) {
              const bossRect = { left: bossPosition.x, top: bossPosition.y, right: bossPosition.x + (BOSS_BASE_WIDTH_TILES * slimeScale), bottom: bossPosition.y + (BOSS_BASE_HEIGHT_TILES * slimeScale) };
              const playerRect = { left: currentPlayer.x, top: currentPlayer.y, right: currentPlayer.x + PLAYER_WIDTH_TILES, bottom: currentPlayer.y + PLAYER_HEIGHT_TILES };
              if (playerRect.left < bossRect.right && playerRect.right > bossRect.left && playerRect.top < bossRect.bottom && playerRect.bottom > bossRect.top) {
                  handlePlayerDamage();
              }
          }
          break;
      }

      // Fireball movement and collision
      setFireballs(currentFireballs => {
        const newFireballs: Fireball[] = [];
        let playerWasHit = false;
        
        for (const fb of currentFireballs) {
          const newFb = { ...fb, x: fb.x + fb.vx * deltaTime, y: fb.y + fb.vy * deltaTime };
          const hit = newFb.x < currentPlayer.x + PLAYER_WIDTH_TILES && newFb.x + 0.5 > currentPlayer.x && newFb.y < currentPlayer.y + PLAYER_HEIGHT_TILES && newFb.y + 0.5 > currentPlayer.y;
          if (hit) {
              playerWasHit = true;
          } else if (newFb.x > -1 && newFb.x < currentRoom.width && newFb.y > -1 && newFb.y < currentRoom.height) {
              newFireballs.push(newFb);
          }
        }
        if (playerWasHit) {
          handlePlayerDamage();
        }
        return newFireballs;
      });
    }
  };

  useEffect(() => {
    let animationFrameId: number;
    const loop = (timestamp: number) => {
        gameLoopRef.current?.(timestamp);
        animationFrameId = requestAnimationFrame(loop);
    };
    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [handlePlayerDamage]);

  const handleBossAnswer = (selectedIndex: number) => {
    if (bossMessage) return;
    const currentQuestion = currentBoss.questions[bossQuestionIndex];
    if (selectedIndex === currentQuestion.correctAnswerIndex) {
      const newBossHp = bossHp - 1;
      setBossHp(newBossHp);
      setBossMessage(`Correct! ${currentQuestion.explanation}`);

      setTimeout(() => {
        setBossMessage(null);
        if (newBossHp <= 0) {
          if (currentLevelIndex < gameData.levels.length - 1) {
            triggerTransition(() => {
              setCurrentLevelIndex(prev => prev + 1);
              setCurrentRoomIndex(0);
              setPlayerHp(PLAYER_INITIAL_HP);
            });
          } else {
            setDialogIndex(0);
            setGameState(GameState.GAME_OVER);
          }
        } else {
          setBossQuestionIndex(prev => prev + 1);
        }
      }, 2500);
    } else {
      setBossMessage(`Incorrect. Try again!`);
      setTimeout(() => setBossMessage(null), 2000);
    }
  };
  
  const handleGateAnswer = (selectedIndex: number) => {
    if (gateAnswerFeedback || !currentRoom.gateQuestion) return;

    if (selectedIndex === currentRoom.gateQuestion.correctAnswerIndex) {
        setGateAnswerFeedback(`Correct! ${currentRoom.gateQuestion.explanation}`);
        setTimeout(() => {
            triggerTransition(() => {
                setGateQuestionActive(false);
                setGateAnswerFeedback(null);
                setCurrentRoomIndex(prev => prev + 1);
            });
        }, 2500);
    } else {
        setGateAnswerFeedback("That's not right. Think again!");
        setTimeout(() => {
            setGateAnswerFeedback(null);
        }, 2000);
    }
  };


  const renderBossUI = () => {
    const introInProgress = dialogIndex < currentBoss.introDialog.length;
    if (introInProgress) {
        return (
            <div className="text-center p-4 bg-black bg-opacity-30 rounded h-full flex flex-col justify-center">
                <p className="text-red-400 mb-2 text-lg">{currentBoss.name}</p>
                <p>{currentBoss.introDialog[dialogIndex]}</p>
                <PixelButton onClick={() => setDialogIndex(d => d + 1)} className="mt-6 !p-2 !text-xs self-center">Next &gt;</PixelButton>
            </div>
        );
    }

    if (!currentBoss.questions || bossQuestionIndex >= currentBoss.questions.length) {
        return <p>You have defeated the boss!</p>;
    }
    
    const question = currentBoss.questions[bossQuestionIndex];
    return (
        <div className="w-full h-full flex flex-col">
            <p className="text-sm font-bold mb-3 flex-shrink-0">{question.question}</p>
            <div className="flex flex-col gap-2 text-xs flex-shrink-0">
                {question.options.map((opt, i) => (
                    <button key={i} onClick={() => handleBossAnswer(i)} disabled={!!bossMessage} className="p-2 border border-white hover:bg-white hover:text-black transition-colors text-left disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-white">
                       {i+1}. {opt}
                    </button>
                ))}
            </div>
            {bossMessage && <p className="mt-auto pt-2 text-[#9addff] text-xs self-start">{bossMessage}</p>}
        </div>
    );
  };
  
  const renderDialogBox = () => {
    let content;
    switch(gameState) {
        case GameState.DIALOG:
            const npcAvatarSrc = `/imgs/npc${currentRoom.npcVariant}_1.png`;
            content = (
                <div className="flex items-center h-full p-4">
                    <img 
                        src={npcAvatarSrc} 
                        alt={`${npc.name} avatar`} 
                        className="w-28 h-28 mr-6 self-center border-4 border-black bg-gray-800"
                    />
                    <div className="relative h-full flex-grow py-2">
                        <p className="text-[#ffc845] mb-2">{npc.name}</p>
                        <p className="text-sm leading-relaxed">{npc.dialog[dialogIndex]}</p>
                        <button onClick={proceedDialog} className="absolute bottom-2 right-0 text-xs">Next &gt;</button>
                    </div>
                </div>
            );
            break;
        case GameState.GAME_OVER:
            const endDialog = currentBoss.winDialog;
            content = (<><p className="text-green-400 mb-2">Victory!</p><p>{endDialog[dialogIndex]}</p>{dialogIndex < endDialog.length - 1 ? <button onClick={() => setDialogIndex(d => d + 1)} className="absolute bottom-2 right-2 text-xs">Next &gt;</button> : <PixelButton onClick={onGameOver} className="absolute bottom-2 right-2 !p-2 !text-xs">Main Menu</PixelButton>}</>);
            break;
        default: return null;
    }
    return <div className="absolute bottom-0 left-0 right-0 h-40 bg-[#302c4f] border-t-4 border-black text-sm">{content}</div>;
  };

  const renderGateQuestionModal = () => {
    if (!gateQuestionActive || !currentRoom.gateQuestion) return null;
    const question = currentRoom.gateQuestion;
    return (
        <div className="absolute inset-0 bg-black bg-opacity-75 flex items-center justify-center z-30 p-4">
            <div className="bg-[#302c4f] border-4 border-black p-8 max-w-lg w-full text-center">
                <h3 className="text-xl text-[#ffc845] mb-6">A question blocks the way!</h3>
                <p className="mb-6">{question.question}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {question.options.map((opt, i) => (
                        <PixelButton key={i} onClick={() => handleGateAnswer(i)} disabled={!!gateAnswerFeedback}>
                            {opt}
                        </PixelButton>
                    ))}
                </div>
                {gateAnswerFeedback && <p className="mt-6 text-[#9addff]">{gateAnswerFeedback}</p>}
            </div>
        </div>
    );
  };

  const renderDeathScreenModal = () => {
    if (gameState !== GameState.PLAYER_DEATH) return null;

    const loseDialog = currentBoss.loseDialog;
    const isLastMessage = dialogIndex >= loseDialog.length - 1;

    const handleNext = () => {
        if (!isLastMessage) {
            setDialogIndex(d => d + 1);
        } else {
            handleLevelRestart();
        }
    };

    return (
        <div className="absolute inset-0 bg-black bg-opacity-75 flex items-center justify-center z-30 p-4">
            <div className="bg-[#302c4f] border-4 border-black p-8 max-w-lg w-full text-center">
                <h3 className="text-2xl text-red-500 mb-6">You Have Been Defeated</h3>
                <p className="mb-8 text-lg">{loseDialog[dialogIndex]}</p>
                <PixelButton onClick={handleNext}>
                    {isLastMessage ? "Try Again" : "Next >"}
                </PixelButton>
            </div>
        </div>
    );
  };

const roomTiles = useMemo(() => {
    const tiles = [];
    
    for (let y = 0; y < currentRoom.height; y++) {
        for (let x = 0; x < currentRoom.width; x++) {
            let src: string;
            if (y === 0) {
                const wallVariation = Math.floor(Math.random() * 2) + 1;
                src = `/imgs/wall_horizontal_in_${wallVariation}.png`;
            } else if (y === currentRoom.height - 1) {
                const wallVariation = Math.floor(Math.random() * 2) + 1;
                src = `/imgs/wall_horizontal_out_${wallVariation}.png`;
            } else if (x === 0 || x === currentRoom.width - 1) {
                src = '/imgs/wall_vertical.png';
            } else {
                const groundVariation = Math.floor(Math.random() * 3) + 1;
                src = `/imgs/ground${currentRoom.groundTileIndex}_${groundVariation}.png`;
            }

            tiles.push(
                <div key={`${x}-${y}`} className="absolute" style={{
                    left: x * TILE_SIZE,
                    top: y * TILE_SIZE,
                    width: TILE_SIZE,
                    height: TILE_SIZE,
                    backgroundImage: `url(${src})`,
                    backgroundSize: 'cover'
                }} />
            );
        }
    }
    return tiles;
}, [currentRoom.width, currentRoom.height, currentRoom.groundTileIndex]);


  const playerSpriteSrc = `/imgs/player_${playerFrame}.png`;
  const npcSpriteSrc = `/imgs/npc${currentRoom.npcVariant}_${npcFrame}.png`;
  const bossSpriteSrc = `/imgs/boss${currentBossVariant}_${bossFrame}.png`;
  const fireballSpriteSrc = `/imgs/fireball_${fireballFrame}.png`;

  let bossTransform = `${isBossAttacking && currentBossVariant !== 3 ? 'scale(1.1)' : ''} ${bossPosition.xDirection < 0 ? 'scaleX(-1)' : ''}`;
  if (currentBossVariant === 3) {
      bossTransform = `scale(${slimeScale}) ${bossPosition.xDirection < 0 ? 'scaleX(-1)' : ''}`;
  }

  return (
    <div className="w-full h-full relative">
      <div className="absolute top-4 left-4 z-20">
        <p className="text-[#9addff] mb-1 text-sm">Player HP</p>
        <div className="flex gap-1 p-1 bg-black bg-opacity-50 rounded">
          {Array.from({ length: PLAYER_INITIAL_HP }).map((_, i) => (
            <div key={i} className={`w-6 h-6 border-2 border-black ${i < playerHp ? 'bg-red-500' : 'bg-gray-800'}`}></div>
          ))}
        </div>
        <div className="mt-4 text-xs bg-black bg-opacity-50 p-2 rounded max-w-[200px] sm:max-w-xs">
            {gameData.levels.map((level, index) => {
            const isCompleted = index < currentLevelIndex;
            const isCurrent = index === currentLevelIndex;
            let levelClass = "text-gray-400 truncate";
            let prefix = "";
            if (isCompleted) {
                levelClass = "text-gray-500 line-through truncate";
                prefix = "✓ ";
            } else if (isCurrent) {
                levelClass = "text-yellow-400 font-bold truncate";
                prefix = "> ";
            }
            return (
                <p key={level.id} className={levelClass} title={level.title}>
                {prefix}{level.title}
                </p>
            );
            })}
        </div>
      </div>

      <div className="w-full h-full flex flex-col items-center justify-center">
        <h2 className="text-lg mb-2 text-[#9addff]">{`${gameData.title} - Level ${currentLevel.id}: ${currentLevel.title} (Room ${currentRoomIndex + 1}/${currentLevel.rooms.length})`}</h2>
        <div className={`w-full flex justify-center ${isBossActive ? 'flex-row items-start' : 'flex-col items-center'}`}>
          <div ref={gameContainerRef} className="relative overflow-hidden flex-shrink-0" style={{ width: currentRoom.width * TILE_SIZE, height: currentRoom.height * TILE_SIZE }}>
              {roomTiles}
              <img src={playerSpriteSrc} alt="Player" className={`absolute transition-opacity duration-100 ${isPlayerInvincible ? 'opacity-50 animate-pulse' : 'opacity-100'}`} style={{
                 left: player.x * TILE_SIZE,
                 top: player.y * TILE_SIZE,
                 width: TILE_SIZE * PLAYER_WIDTH_TILES,
                 height: TILE_SIZE * PLAYER_HEIGHT_TILES,
                 transform: player.direction === 'left' ? 'scaleX(-1)' : 'scaleX(1)'
                }}/>
              
              {isBossActive ? (
                  <img src={bossSpriteSrc} alt="Boss" className="absolute" style={{
                    left: bossPosition.x * TILE_SIZE,
                    top: bossPosition.y * TILE_SIZE,
                    width: TILE_SIZE * BOSS_BASE_WIDTH_TILES,
                    height: TILE_SIZE * BOSS_BASE_HEIGHT_TILES,
                    transform: bossTransform.trim(),
                    transformOrigin: 'top left'
                    }}/>
              ) : (
                <>
                  <img src={npcSpriteSrc} alt={npc.name} className="absolute" style={{ left: currentRoom.npcX * TILE_SIZE, top: currentRoom.npcY * TILE_SIZE, width: TILE_SIZE * PLAYER_WIDTH_TILES, height: TILE_SIZE * PLAYER_HEIGHT_TILES }}/>
                  
                  <div
                    className="absolute text-white text-xs text-center"
                    style={{
                      top: (currentRoom.npcY + PLAYER_HEIGHT_TILES) * TILE_SIZE,
                      left: (currentRoom.npcX * TILE_SIZE) + (TILE_SIZE * PLAYER_WIDTH_TILES / 2),
                      transform: 'translateX(-50%)',
                      textShadow: '2px 2px 0 #000',
                      pointerEvents: 'none',
                    }}
                  >
                    {npc.name}
                  </div>

                  {!isCurrentRoomCleared && !currentRoom.isBossRoom && (
                     <div
                        className="absolute text-yellow-400 text-xl font-bold animate-float z-10"
                        style={{
                            left: (currentRoom.npcX * TILE_SIZE) + (TILE_SIZE * PLAYER_WIDTH_TILES / 2),
                            top: (currentRoom.npcY * TILE_SIZE) - (TILE_SIZE * 0.75),
                            textShadow: '2px 2px 0 #000',
                        }}
                        aria-hidden="true"
                    >
                        !
                    </div>
                  )}
                </>
              )}
              
              {fireballs.map((fb, i) => 
                <img 
                  key={i} 
                  src={fireballSpriteSrc} 
                  alt="fireball" 
                  className="absolute" 
                  style={{ 
                    left: fb.x * TILE_SIZE, 
                    top: fb.y * TILE_SIZE, 
                    width: TILE_SIZE / 2, 
                    height: TILE_SIZE / 2,
                    transform: `rotate(${fb.angle}deg)`
                  }} 
                />
              )}
              
              {isCurrentRoomCleared && !currentRoom.isBossRoom && <div className="absolute bg-[#6a4f4b] border-2 border-[#3b2e2a]" style={{ left: (currentRoom.width - 1) * TILE_SIZE, top: (Math.floor(currentRoom.height / 2) - 1) * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE * 2}} aria-label="Door"><div className="absolute bg-[#e6c86e] rounded-full" style={{ left: '25%', top: '50%', transform: 'translate(-50%, -50%)', width: 8, height: 8 }}></div></div>}
              
              {isNearNpc && gameState === GameState.PLAYING && <div className="absolute top-0 left-1/2 -translate-x-1/2 mt-2 bg-black bg-opacity-50 px-2 py-1 text-xs">Press [E] to talk to {npc.name}</div>}
          </div>

          {isBossActive && (
              <div className="bg-[#302c4f] border-4 border-black p-4 flex flex-col gap-4 ml-4" style={{ width: 400, height: currentRoom.height * TILE_SIZE }}>
                   <div>
                      <p className="text-red-400 mb-2 text-sm">{currentBoss.name} HP</p>
                      <div className="w-full bg-gray-800 border-2 border-black h-8 p-1"><div className="bg-red-600 h-full transition-all duration-300" style={{ width: bossHp > 0 ? `${(bossHp / currentBoss.questions.length) * 100}%` : '0%' }}></div></div>
                  </div>
                  <hr className="border-gray-600"/>
                  <div className="flex-grow overflow-y-auto relative">{renderBossUI()}</div>
              </div>
          )}
        </div>

        {(gameState === GameState.DIALOG || gameState === GameState.GAME_OVER) && renderDialogBox()}
      </div>

      {renderGateQuestionModal()}
      {renderDeathScreenModal()}
      
      <div 
        className={`absolute inset-0 bg-black transition-opacity duration-500 pointer-events-none z-40 ${isTransitioning ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
};

export default GameScreen;
