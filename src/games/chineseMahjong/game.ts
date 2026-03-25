// Chinese Mahjong - Game Implementation
// Standard Chinese rules with 144 tiles (including flowers/seasons)

import type { Game } from 'boardgame.io';
import { INVALID_MOVE } from 'boardgame.io/core';
import type { Tile } from '../mahjong/tiles';
import { createSuitTiles, createHonorTiles, createFlowerTiles, shuffleTiles, sortTiles, areTilesEqual } from '../mahjong/tiles';
import { getTileKey } from '../mahjong/tiles';
import type { Set } from '../mahjong/handEvaluator';
import { analyzeHand, countTiles } from '../mahjong/handEvaluator';

export type Wind = 'east' | 'south' | 'west' | 'north';

export interface ChinesePlayerState {
  hand: Tile[];
  declaredSets: Set[];
  discards: Tile[];
  flowers: Tile[];
  hasWon: boolean;
  winningHand: Set[] | null;
  score: number;
  isReady: boolean;
  seatWind: Wind;
}

export interface ChineseGameState {
  players: Record<string, ChinesePlayerState>;
  wall: Tile[];
  deadWall: Tile[];
  currentPlayer: string;
  dealer: string;
  prevailingWind: Wind;
  turn: number;
  phase: 'setup' | 'play' | 'scoring' | 'end';
  lastDiscard: Tile | null;
  lastDiscardPlayer: string | null;
  kongCount: number;
  winners: string[];
  wallExhausted: boolean;
  gameRound: number;
}

const PLAYER_COUNT = 4;

function setupGame(): ChineseGameState {
  const tiles = shuffleTiles([
    ...createSuitTiles(), 
    ...createHonorTiles(), 
    ...createFlowerTiles()
  ]);
  
  const players: Record<string, ChinesePlayerState> = {};
  let tileIndex = 0;
  const winds: Wind[] = ['east', 'south', 'west', 'north'];
  
  for (let i = 0; i < PLAYER_COUNT; i++) {
    const playerId = i.toString();
    const handSize = i === 0 ? 14 : 13;
    const dealtTiles = tiles.slice(tileIndex, tileIndex + handSize);
    
    const flowers = dealtTiles.filter(t => t.type === 'flower');
    const handTiles = dealtTiles.filter(t => t.type !== 'flower');
    
    players[playerId] = {
      hand: sortTiles(handTiles),
      declaredSets: [],
      discards: [],
      flowers: flowers,
      hasWon: false,
      winningHand: null,
      score: 0,
      isReady: false,
      seatWind: winds[i],
    };
    tileIndex += handSize;
  }
  
  const wall = tiles.slice(tileIndex);
  
  for (let i = 0; i < PLAYER_COUNT; i++) {
    const playerId = i.toString();
    const player = players[playerId];
    while (player.flowers.length > 0 && wall.length > 0) {
      const replacement = wall.pop()!;
      if (replacement.type === 'flower') {
        player.flowers.push(replacement);
      } else {
        player.hand.push(replacement);
      }
    }
    player.hand = sortTiles(player.hand);
  }
  
  return {
    players,
    wall,
    deadWall: [],
    currentPlayer: '0',
    dealer: '0',
    prevailingWind: 'east',
    turn: 0,
    phase: 'play',
    lastDiscard: null,
    lastDiscardPlayer: null,
    kongCount: 0,
    winners: [],
    wallExhausted: false,
    gameRound: 0,
  };
}

function calculateFan(player: ChinesePlayerState, G: ChineseGameState, bySelfDraw: boolean): { fanTypes: string[]; totalFan: number } {
  const fanTypes: string[] = [];
  let totalFan = 0;
  
  const allTiles = [...player.hand];
  for (const set of player.declaredSets) {
    allTiles.push(...set.tiles);
  }
  
  const analysis = analyzeHand(player.hand);
  const validHand = analysis.find(a => a.isComplete);
  if (!validHand) return { fanTypes: [], totalFan: 0 };
  
  for (const flower of player.flowers) {
    if (flower.flower) {
      if (['plum', 'orchid', 'chrysanthemum', 'bamboo'].includes(flower.flower)) {
        fanTypes.push('Flower');
        totalFan += 1;
      } else {
        fanTypes.push('Season');
        totalFan += 1;
      }
    }
  }
  
  if (validHand.isSevenPairs) {
    fanTypes.push('Seven Pairs');
    totalFan += 24;
  }
  
  const pungCount = validHand.sets.filter(s => s.type === 'pung' || s.type === 'kong').length;
  if (pungCount === 4) {
    fanTypes.push('All Pung');
    totalFan += 24;
  }
  
  if (allTiles.every(t => t.type === 'suit' && t.value && t.value >= 2 && t.value <= 8)) {
    fanTypes.push('All Simples');
    totalFan += 2;
  }
  
  const chowCount = validHand.sets.filter(s => s.type === 'chow').length;
  if (chowCount === 4) {
    fanTypes.push('All Chows');
    totalFan += 2;
  }
  
  const suits = new Set(allTiles.filter(t => t.type === 'suit').map(t => t.suit));
  const hasHonors = allTiles.some(t => t.type === 'honor');
  if (suits.size === 1 && !hasHonors) {
    fanTypes.push('One Suit');
    totalFan += 24;
  }
  
  if (suits.size === 1 && hasHonors) {
    fanTypes.push('Mixed Suit');
    totalFan += 6;
  }
  
  const allTerminalsOrHonors = allTiles.every(t => {
    if (t.type === 'honor') return true;
    if (t.type === 'suit' && (t.value === 1 || t.value === 9)) return true;
    return false;
  });
  if (allTerminalsOrHonors) {
    fanTypes.push('All Terminals and Honors');
    totalFan += 12;
  }
  
  const counts = countTiles(allTiles);
  for (const [key, count] of counts) {
    if (count >= 3 && key.startsWith('honor-')) {
      const honor = key.replace('honor-', '');
      if (honor === player.seatWind) {
        fanTypes.push('Seat Wind');
        totalFan += 2;
      }
      if (honor === G.prevailingWind) {
        fanTypes.push('Prevaling Wind');
        totalFan += 2;
      }
      if (['red', 'white', 'green'].includes(honor)) {
        fanTypes.push('Dragon Pung');
        totalFan += 2;
      }
    }
  }
  
  if (player.declaredSets.length === 0) {
    fanTypes.push('Concealed Hand');
    totalFan += 2;
  }
  
  if (bySelfDraw) {
    fanTypes.push('Self Draw');
    totalFan += 1;
  }
  
  const kongCount = validHand.sets.filter(s => s.type === 'kong').length;
  if (kongCount > 0) {
    fanTypes.push(`Kong x${kongCount}`);
    totalFan += kongCount;
  }
  
  return { fanTypes, totalFan };
}

function discardTile({ G, ctx, events }: any, tileId: string) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  if (G.phase !== 'play') return INVALID_MOVE;
  
  const tileIndex = player.hand.findIndex((t: Tile) => t.id === tileId);
  if (tileIndex === -1) return INVALID_MOVE;
  
  const tile = player.hand[tileIndex];
  player.hand.splice(tileIndex, 1);
  player.discards.push(tile);
  
  G.lastDiscard = tile;
  G.lastDiscardPlayer = playerId;
  
  events.endTurn();
}

function drawTile({ G, ctx }: any) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  if (G.phase !== 'play') return INVALID_MOVE;
  if (G.wall.length === 0) {
    G.wallExhausted = true;
    G.phase = 'scoring';
    return;
  }
  
  const tile = G.wall.pop()!;
  
  if (tile.type === 'flower') {
    player.flowers.push(tile);
    if (G.wall.length > 0) {
      const replacement = G.wall.pop()!;
      player.hand.push(replacement);
    }
  } else {
    player.hand.push(tile);
  }
  
  player.hand = sortTiles(player.hand);
  G.turn++;
}

function claimPung({ G, ctx, events }: any) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  if (!G.lastDiscard) return INVALID_MOVE;
  
  const matches = player.hand.filter((t: Tile) => areTilesEqual(t, G.lastDiscard!));
  if (matches.length < 2) return INVALID_MOVE;
  
  const pungTiles = matches.slice(0, 2);
  player.hand = player.hand.filter((t: Tile) => !pungTiles.includes(t));
  player.declaredSets.push({
    type: 'pung',
    tiles: [...pungTiles, G.lastDiscard!],
    concealed: false,
  });
  
  G.lastDiscard = null;
  G.lastDiscardPlayer = null;
  events.endTurn();
}

function claimKong({ G, ctx, events }: any) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  if (!G.lastDiscard) return INVALID_MOVE;
  
  const matches = player.hand.filter((t: Tile) => areTilesEqual(t, G.lastDiscard!));
  if (matches.length < 3) return INVALID_MOVE;
  
  const kongTiles = matches.slice(0, 3);
  player.hand = player.hand.filter((t: Tile) => !kongTiles.includes(t));
  player.declaredSets.push({
    type: 'kong',
    tiles: [...kongTiles, G.lastDiscard!],
    concealed: false,
  });
  
  G.kongCount++;
  G.lastDiscard = null;
  G.lastDiscardPlayer = null;
  
  if (G.deadWall.length > 0) {
    const replacement = G.deadWall.pop()!;
    if (replacement.type === 'flower') {
      player.flowers.push(replacement);
      if (G.deadWall.length > 0) {
        player.hand.push(G.deadWall.pop()!);
      }
    } else {
      player.hand.push(replacement);
    }
  }
  
  events.endTurn();
}

function declareConcealedKong({ G, ctx }: any, tileKey: string) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  const matches = player.hand.filter((t: Tile) => getTileKey(t) === tileKey);
  if (matches.length !== 4) return INVALID_MOVE;
  
  player.hand = player.hand.filter((t: Tile) => getTileKey(t) !== tileKey);
  player.declaredSets.push({
    type: 'kong',
    tiles: matches,
    concealed: true,
  });
  
  G.kongCount++;
  
  if (G.deadWall.length > 0) {
    const replacement = G.deadWall.pop()!;
    if (replacement.type === 'flower') {
      player.flowers.push(replacement);
      if (G.deadWall.length > 0) {
        player.hand.push(G.deadWall.pop()!);
      }
    } else {
      player.hand.push(replacement);
    }
  }
}

function extendKong({ G, ctx }: any, setIndex: number) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  const set = player.declaredSets[setIndex];
  if (!set || set.type !== 'pung') return INVALID_MOVE;
  
  const match = player.hand.find((t: Tile) => areTilesEqual(t, set.tiles[0]));
  if (!match) return INVALID_MOVE;
  
  player.hand = player.hand.filter((t: Tile) => t.id !== match.id);
  set.tiles.push(match);
  set.type = 'kong';
  
  G.kongCount++;
  
  if (G.deadWall.length > 0) {
    const replacement = G.deadWall.pop()!;
    if (replacement.type === 'flower') {
      player.flowers.push(replacement);
      if (G.deadWall.length > 0) {
        player.hand.push(G.deadWall.pop()!);
      }
    } else {
      player.hand.push(replacement);
    }
  }
}

function declareWin({ G, ctx, events }: any, bySelfDraw: boolean) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  const analysis = analyzeHand(player.hand);
  const validWin = analysis.find(a => a.isComplete);
  
  if (!validWin) return INVALID_MOVE;
  
  player.hasWon = true;
  player.winningHand = validWin.sets;
  G.winners.push(playerId);
  
  const { totalFan } = calculateFan(player, G, bySelfDraw);
  
  let basePoints = totalFan * 1;
  if (totalFan >= 8) basePoints = totalFan * 2;
  if (totalFan >= 12) basePoints = totalFan * 4;
  if (totalFan >= 24) basePoints = totalFan * 8;
  
  basePoints = Math.max(basePoints, 2);
  
  if (bySelfDraw) {
    for (const [pid, p] of Object.entries(G.players)) {
      if (pid !== playerId && !(p as any).hasWon) {
        const payment = player.seatWind === 'east' ? basePoints * 1.5 : basePoints;
        player.score += Math.floor(payment);
        (p as any).score -= Math.floor(payment);
      }
    }
  } else {
    if (G.lastDiscardPlayer) {
      const discarder = G.players[G.lastDiscardPlayer];
      const payment = player.seatWind === 'east' ? basePoints * 1.5 : basePoints * 3;
      player.score += Math.floor(payment);
      discarder.score -= Math.floor(payment);
    }
  }
  
  G.phase = 'scoring';
  events.endTurn();
}

export const ChineseMahjong: Game<ChineseGameState> = {
  name: 'chinese-mahjong',
  setup: setupGame,
  
  phases: {
    play: {
      start: true,
      moves: {
        discardTile,
        drawTile,
        claimPung,
        claimKong,
        declareConcealedKong,
        extendKong,
        declareWin,
      },
      endIf: ({ G }: any) => {
        return G.winners.length > 0 || G.wallExhausted;
      },
      next: 'scoring',
    },
    
    scoring: {
      onBegin: ({ G }: any) => {
        G.phase = 'end';
      },
      next: 'end',
    },
    
    end: {},
  },
  
  endIf: ({ G }: any) => {
    if (G.phase === 'end') {
      return { winner: G.winners };
    }
  },
  
  ai: {
    enumerate: (G: any, ctx: any) => {
      const playerId = ctx.currentPlayer;
      const player = G.players[playerId];
      const moves: any[] = [];
      
      if (G.phase === 'play') {
        for (const tile of player.hand) {
          moves.push({ move: 'discardTile', args: [tile.id] });
        }
        
        moves.push({ move: 'drawTile', args: [] });
        
        if (G.lastDiscard && G.lastDiscardPlayer !== playerId) {
          const pungMatches = player.hand.filter((t: any) => areTilesEqual(t, G.lastDiscard!));
          if (pungMatches.length >= 2) {
            moves.push({ move: 'claimPung', args: [] });
          }
          
          if (pungMatches.length >= 3) {
            moves.push({ move: 'claimKong', args: [] });
          }
          
          const analysis = analyzeHand([...player.hand, G.lastDiscard]);
          if (analysis.some((a: any) => a.isComplete)) {
            moves.push({ move: 'declareWin', args: [false] });
          }
        }
        
        const selfDrawAnalysis = analyzeHand(player.hand);
        if (selfDrawAnalysis.some((a: any) => a.isComplete)) {
          moves.push({ move: 'declareWin', args: [true] });
        }
      }
      
      return moves;
    },
  },
};
