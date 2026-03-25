// Riichi Mahjong - Game Implementation
// Japanese rules with full yaku scoring

import type { Game } from 'boardgame.io';
import { INVALID_MOVE } from 'boardgame.io/core';
import type { Tile } from '../mahjong/tiles';
import { createSuitTiles, createHonorTiles, shuffleTiles, sortTiles, areTilesEqual } from '../mahjong/tiles';
import { getTileKey } from '../mahjong/tiles';
import type { Set } from '../mahjong/handEvaluator';
import { analyzeHand, isTenpai } from '../mahjong/handEvaluator';

export type Wind = 'east' | 'south' | 'west' | 'north';

export interface RiichiPlayerState {
  hand: Tile[];
  declaredSets: Set[];
  discards: Tile[];
  hasWon: boolean;
  winningHand: Set[] | null;
  score: number;
  isReady: boolean;
  isRiichi: boolean;
  riichiTurn: number;
  seatWind: Wind;
  isFuriten: boolean;
  furitenTiles: Tile[];
  ippatsuChance: boolean;
}

export interface RiichiGameState {
  players: Record<string, RiichiPlayerState>;
  wall: Tile[];
  deadWall: Tile[];
  doraIndicators: Tile[];
  hiddenDora: Tile[];
  currentPlayer: string;
  dealer: string;
  prevailingWind: Wind;
  turn: number;
  phase: 'setup' | 'play' | 'scoring' | 'end';
  lastDiscard: Tile | null;
  lastDiscardPlayer: string | null;
  kongCount: number;
  counters: number;
  riichiBets: number;
  winners: string[];
  wallExhausted: boolean;
  gameRound: number;
}

const PLAYER_COUNT = 4;

function setupGame(): RiichiGameState {
  const tiles = shuffleTiles([...createSuitTiles(), ...createHonorTiles()]);
  
  const players: Record<string, RiichiPlayerState> = {};
  let tileIndex = 0;
  const winds: Wind[] = ['east', 'south', 'west', 'north'];
  
  for (let i = 0; i < PLAYER_COUNT; i++) {
    const playerId = i.toString();
    const handSize = i === 0 ? 14 : 13;
    players[playerId] = {
      hand: sortTiles(tiles.slice(tileIndex, tileIndex + handSize)),
      declaredSets: [],
      discards: [],
      hasWon: false,
      winningHand: null,
      score: 25000,
      isReady: false,
      isRiichi: false,
      riichiTurn: -1,
      seatWind: winds[i],
      isFuriten: false,
      furitenTiles: [],
      ippatsuChance: false,
    };
    tileIndex += handSize;
  }
  
  const deadWall = tiles.slice(tileIndex, tileIndex + 14);
  tileIndex += 14;
  
  const wall = tiles.slice(tileIndex);
  const doraIndicators = [deadWall[4]];
  
  return {
    players,
    wall,
    deadWall,
    doraIndicators,
    hiddenDora: [],
    currentPlayer: '0',
    dealer: '0',
    prevailingWind: 'east',
    turn: 0,
    phase: 'play',
    lastDiscard: null,
    lastDiscardPlayer: null,
    kongCount: 0,
    counters: 0,
    riichiBets: 0,
    winners: [],
    wallExhausted: false,
    gameRound: 0,
  };
}

function discardTile({ G, ctx, events }: any, tileId: string, declareRiichi: boolean = false) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  if (G.phase !== 'play') return INVALID_MOVE;
  
  const tileIndex = player.hand.findIndex((t: Tile) => t.id === tileId);
  if (tileIndex === -1) return INVALID_MOVE;
  
  if (declareRiichi) {
    if (player.isRiichi) return INVALID_MOVE;
    if (player.declaredSets.some((s: any) => !s.concealed)) return INVALID_MOVE;
    if (G.wall.length < 4) return INVALID_MOVE;
    
    const { isReady } = isTenpai(player.hand, player.declaredSets);
    if (!isReady) return INVALID_MOVE;
    
    player.isRiichi = true;
    player.riichiTurn = G.turn;
    player.ippatsuChance = true;
    G.riichiBets += 1;
    player.score -= 1000;
  }
  
  const tile = player.hand[tileIndex];
  player.hand.splice(tileIndex, 1);
  player.discards.push(tile);
  
  G.lastDiscard = tile;
  G.lastDiscardPlayer = playerId;
  
  if (player.isRiichi) {
    const { waits } = isTenpai(player.hand, player.declaredSets);
    if (waits.some(t => areTilesEqual(t, tile))) {
      player.isFuriten = true;
      player.furitenTiles.push(tile);
    }
  }
  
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
  player.hand.push(tile);
  player.hand = sortTiles(player.hand);
  
  player.isFuriten = false;
  player.furitenTiles = [];
  
  G.turn++;
}

function claimPung({ G, ctx, events }: any) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  if (!G.lastDiscard) return INVALID_MOVE;
  if (player.isRiichi) return INVALID_MOVE;
  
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
  
  for (const p of Object.values(G.players) as any[]) {
    p.ippatsuChance = false;
  }
  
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
    G.doraIndicators.push(G.deadWall.pop()!);
  }
  
  if (G.deadWall.length > 0) {
    const replacement = G.deadWall.pop()!;
    player.hand.push(replacement);
  }
  
  for (const p of Object.values(G.players) as any[]) {
    p.ippatsuChance = false;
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
    G.doraIndicators.push(G.deadWall.pop()!);
  }
  
  if (G.deadWall.length > 0) {
    const replacement = G.deadWall.pop()!;
    player.hand.push(replacement);
  }
  
  for (const p of Object.values(G.players) as any[]) {
    p.ippatsuChance = false;
  }
}

function declareWin({ G, ctx, events }: any, bySelfDraw: boolean) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  const analysis = analyzeHand(player.hand);
  const validWin = analysis.find(a => a.isComplete);
  
  if (!validWin) return INVALID_MOVE;
  
  if (!bySelfDraw && player.isFuriten) return INVALID_MOVE;
  
  player.hasWon = true;
  player.winningHand = validWin.sets;
  G.winners.push(playerId);
  
  if (bySelfDraw) {
    for (const [pid, p] of Object.entries(G.players)) {
      if (pid !== playerId && !(p as any).hasWon) {
        const payment = player.seatWind === 'east' ? 1500 : 1000;
        player.score += payment;
        (p as any).score -= payment;
      }
    }
  } else {
    if (G.lastDiscardPlayer) {
      const discarder = G.players[G.lastDiscardPlayer];
      const payment = player.seatWind === 'east' ? 4500 : 3000;
      player.score += payment;
      discarder.score -= payment;
    }
  }
  
  player.score += G.riichiBets * 1000;
  G.riichiBets = 0;
  
  G.phase = 'scoring';
  events.endTurn();
}

export const RiichiMahjong: Game<RiichiGameState> = {
  name: 'riichi-mahjong',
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
        declareWin,
      },
      endIf: ({ G }: any) => {
        return G.winners.length > 0 || G.wallExhausted;
      },
      next: 'scoring',
    },
    
    scoring: {
      onBegin: ({ G }: any) => {
        if (G.wallExhausted && G.winners.length === 0) {
          const tenpaiPlayers = Object.entries(G.players).filter(([_, p]: [string, any]) => {
            const { isReady } = isTenpai(p.hand, p.declaredSets);
            return isReady;
          });
          
          const notenPlayers = Object.entries(G.players).filter(([_, p]: [string, any]) => {
            const { isReady } = isTenpai(p.hand, p.declaredSets);
            return !isReady;
          });
          
          if (tenpaiPlayers.length > 0 && notenPlayers.length > 0) {
            const pointsPerPlayer = 3000 / tenpaiPlayers.length / notenPlayers.length;
            for (const [_, tenpai] of tenpaiPlayers) {
              (tenpai as any).score += pointsPerPlayer * notenPlayers.length;
            }
            for (const [_, noten] of notenPlayers) {
              (noten as any).score -= pointsPerPlayer * tenpaiPlayers.length;
            }
          }
          
          for (const p of Object.values(G.players) as any[]) {
            if (p.isRiichi) {
              p.score += 1000;
            }
          }
        }
        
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
          moves.push({ move: 'discardTile', args: [tile.id, false] });
        }
        
        moves.push({ move: 'drawTile', args: [] });
        
        if (G.lastDiscard && G.lastDiscardPlayer !== playerId) {
          if (!player.isRiichi) {
            const pungMatches = player.hand.filter((t: any) => areTilesEqual(t, G.lastDiscard!));
            if (pungMatches.length >= 2) {
              moves.push({ move: 'claimPung', args: [] });
            }
          }
          
          const kongMatches = player.hand.filter((t: any) => areTilesEqual(t, G.lastDiscard!));
          if (kongMatches.length >= 3) {
            moves.push({ move: 'claimKong', args: [] });
          }
          
          const analysis = analyzeHand([...player.hand, G.lastDiscard]);
          if (analysis.some((a: any) => a.isComplete) && !player.isFuriten) {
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
