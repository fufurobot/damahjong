// Bloody Mahjong (Sichuan Mahjong) - Game Implementation
// Rules: 108 suit tiles only, no honors, voided suit mechanic

import type { Game } from 'boardgame.io';
import { INVALID_MOVE } from 'boardgame.io/core';
import type { Tile, Suit } from '../mahjong/tiles';
import { createSuitTiles, shuffleTiles, sortTiles, areTilesEqual } from '../mahjong/tiles';
import { getTileKey } from '../mahjong/tiles';
import type { Set } from '../mahjong/handEvaluator';
import { analyzeHand } from '../mahjong/handEvaluator';

export interface BloodyPlayerState {
  hand: Tile[];
  declaredSets: Set[];
  discards: Tile[];
  voidedSuit: Suit | null;
  hasWon: boolean;
  winningHand: Set[] | null;
  score: number;
  isReady: boolean;
}

export interface BloodyGameState {
  players: Record<string, BloodyPlayerState>;
  wall: Tile[];
  deadWall: Tile[];
  currentPlayer: string;
  dealer: string;
  turn: number;
  phase: 'setup' | 'declareVoided' | 'play' | 'scoring' | 'end';
  lastDiscard: Tile | null;
  lastDiscardPlayer: string | null;
  kongCount: number;
  winners: string[];
  wallExhausted: boolean;
}

const PLAYER_COUNT = 4;

// Initialize a new game
function setupGame(): BloodyGameState {
  const tiles = shuffleTiles(createSuitTiles());
  
  const players: Record<string, BloodyPlayerState> = {};
  let tileIndex = 0;
  
  for (let i = 0; i < PLAYER_COUNT; i++) {
    const playerId = i.toString();
    const handSize = i === 0 ? 14 : 13;
    players[playerId] = {
      hand: sortTiles(tiles.slice(tileIndex, tileIndex + handSize)),
      declaredSets: [],
      discards: [],
      voidedSuit: null,
      hasWon: false,
      winningHand: null,
      score: 0,
      isReady: false,
    };
    tileIndex += handSize;
  }
  
  const wall = tiles.slice(tileIndex);
  
  return {
    players,
    wall,
    deadWall: [],
    currentPlayer: '0',
    dealer: '0',
    turn: 0,
    phase: 'declareVoided',
    lastDiscard: null,
    lastDiscardPlayer: null,
    kongCount: 0,
    winners: [],
    wallExhausted: false,
  };
}

// Check if a player can declare voided suit
function canDeclareVoidedSuit(G: BloodyGameState, playerId: string, suit: Suit): boolean {
  const player = G.players[playerId];
  if (player.voidedSuit !== null) return false;
  
  const hasSuit = player.hand.some(t => t.suit === suit);
  const suitsInHand = new Set(player.hand.map(t => t.suit));
  
  return hasSuit || suitsInHand.size === 1;
}

// Check if discard is valid
function isValidDiscard(G: BloodyGameState, playerId: string, tile: Tile): boolean {
  const player = G.players[playerId];
  if (player.voidedSuit === null) return false;
  
  const hasVoidedTiles = player.hand.some(t => t.suit === player.voidedSuit);
  if (hasVoidedTiles && tile.suit !== player.voidedSuit) {
    return false;
  }
  
  return true;
}

// Declare voided suit
function declareVoidedSuit({ G, ctx, events }: any, suit: Suit) {
  const playerId = ctx.currentPlayer;
  if (!canDeclareVoidedSuit(G, playerId, suit)) {
    return INVALID_MOVE;
  }
  
  G.players[playerId].voidedSuit = suit;
  
  const voidedTile = G.players[playerId].hand.find((t: Tile) => t.suit === suit);
  if (voidedTile) {
    G.players[playerId].hand = G.players[playerId].hand.filter((t: Tile) => t.id !== voidedTile.id);
    G.players[playerId].discards.push(voidedTile);
    G.lastDiscard = voidedTile;
    G.lastDiscardPlayer = playerId;
  }
  
  events.endTurn();
}

// Discard a tile
function discardTile({ G, ctx, events }: any, tileId: string) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  if (G.phase !== 'play') return INVALID_MOVE;
  
  const tileIndex = player.hand.findIndex((t: Tile) => t.id === tileId);
  if (tileIndex === -1) return INVALID_MOVE;
  
  const tile = player.hand[tileIndex];
  
  if (!isValidDiscard(G, playerId, tile)) {
    return INVALID_MOVE;
  }
  
  player.hand.splice(tileIndex, 1);
  player.discards.push(tile);
  
  G.lastDiscard = tile;
  G.lastDiscardPlayer = playerId;
  
  events.endTurn();
}

// Draw a tile from wall
function drawTile({ G, ctx }: any) {
  const playerId = ctx.currentPlayer;
  
  if (G.phase !== 'play') return INVALID_MOVE;
  if (G.wall.length === 0) {
    G.wallExhausted = true;
    G.phase = 'scoring';
    return;
  }
  
  const tile = G.wall.pop()!;
  G.players[playerId].hand.push(tile);
  G.players[playerId].hand = sortTiles(G.players[playerId].hand);
}

// Claim pung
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

// Claim kong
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
    player.hand.push(replacement);
  }
  
  events.endTurn();
}

// Declare concealed kong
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
    player.hand.push(replacement);
  }
}

// Declare win
function declareWin({ G, ctx, events }: any, _bySelfDraw: boolean) {
  const playerId = ctx.currentPlayer;
  const player = G.players[playerId];
  
  const analysis = analyzeHand(player.hand);
  const validWin = analysis.find(a => a.isComplete);
  
  if (!validWin) return INVALID_MOVE;
  
  if (player.voidedSuit) {
    const hasVoidedSuit = player.hand.some((t: Tile) => t.suit === player.voidedSuit) ||
                          player.declaredSets.some((s: Set) => s.tiles.some((t: Tile) => t.suit === player.voidedSuit));
    if (hasVoidedSuit) return INVALID_MOVE;
  }
  
  player.hasWon = true;
  player.winningHand = validWin.sets;
  G.winners.push(playerId);
  
  if (G.winners.length >= 3 || G.wall.length === 0) {
    G.phase = 'scoring';
  }
  
  events.endTurn();
}

// The game object
export const BloodyMahjong: Game<BloodyGameState> = {
  name: 'bloody-mahjong',
  setup: setupGame,
  
  phases: {
    declareVoided: {
      start: true,
      moves: { declareVoidedSuit },
      endIf: ({ G }: any) => {
        return Object.values(G.players).every((p: any) => p.voidedSuit !== null);
      },
      next: 'play',
    },
    
    play: {
      moves: {
        discardTile,
        drawTile,
        claimPung,
        claimKong,
        declareConcealedKong,
        declareWin,
      },
      endIf: ({ G }: any) => {
        return G.winners.length >= 3 || G.wall.length === 0;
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
      
      if (G.phase === 'declareVoided') {
        const suits: Suit[] = ['characters', 'dots', 'bamboos'];
        for (const suit of suits) {
          if (canDeclareVoidedSuit(G, playerId, suit)) {
            moves.push({ move: 'declareVoidedSuit', args: [suit] });
          }
        }
      } else if (G.phase === 'play') {
        for (const tile of player.hand) {
          if (isValidDiscard(G, playerId, tile)) {
            moves.push({ move: 'discardTile', args: [tile.id] });
          }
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
        }
        
        const analysis = analyzeHand(player.hand);
        if (analysis.some((a: any) => a.isComplete)) {
          moves.push({ move: 'declareWin', args: [true] });
        }
      }
      
      return moves;
    },
  },
};
