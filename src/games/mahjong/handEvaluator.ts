// Hand evaluation utilities for Mahjong games

import type { Tile, Suit } from './tiles';
import { areTilesEqual, getTileKey, sortTiles, isChow } from './tiles';

export interface Set {
  type: 'chow' | 'pung' | 'kong' | 'pair';
  tiles: Tile[];
  concealed: boolean;
}

export interface HandAnalysis {
  sets: Set[];
  remaining: Tile[];
  isComplete: boolean;
  isSevenPairs: boolean;
  isThirteenOrphans: boolean;
}

// Count tiles by type
export function countTiles(tiles: Tile[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const tile of tiles) {
    const key = getTileKey(tile);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

// Check if hand is seven pairs
export function isSevenPairsHand(tiles: Tile[]): boolean {
  if (tiles.length !== 14) return false;
  const counts = countTiles(tiles);
  let pairCount = 0;
  for (const count of counts.values()) {
    if (count === 2) pairCount++;
    else if (count === 4) pairCount += 2; // 4 identical can be 2 pairs
    else return false;
  }
  return pairCount === 7;
}

// Check if hand is thirteen orphans
export function isThirteenOrphans(tiles: Tile[]): boolean {
  if (tiles.length !== 14) return false;
  
  // Required: one of each terminal (1,9 of each suit) and honor
  const required = new Set([
    'characters-1', 'characters-9',
    'dots-1', 'dots-9',
    'bamboos-1', 'bamboos-9',
    'honor-east', 'honor-south', 'honor-west', 'honor-north',
    'honor-red', 'honor-white', 'honor-green',
  ]);
  
  const counts = countTiles(tiles);
  let hasExtra = false;
  
  for (const [key, count] of counts) {
    if (!required.has(key)) return false;
    if (count === 2) {
      if (hasExtra) return false;
      hasExtra = true;
    } else if (count !== 1) {
      return false;
    }
  }
  
  return hasExtra && counts.size === 13;
}

// Find all possible sets in a group of tiles
export function findSets(tiles: Tile[]): Set[] {
  const sets: Set[] = [];
  const counts = countTiles(tiles);
  const sorted = sortTiles(tiles);
  
  // Find pairs
  for (const [key, count] of counts) {
    if (count >= 2) {
      const pairTiles = sorted.filter(t => getTileKey(t) === key).slice(0, 2);
      sets.push({ type: 'pair', tiles: pairTiles, concealed: true });
    }
  }
  
  // Find pungs
  for (const [key, count] of counts) {
    if (count >= 3) {
      const pungTiles = sorted.filter(t => getTileKey(t) === key).slice(0, 3);
      sets.push({ type: 'pung', tiles: pungTiles, concealed: true });
    }
  }
  
  // Find kongs
  for (const [key, count] of counts) {
    if (count >= 4) {
      const kongTiles = sorted.filter(t => getTileKey(t) === key);
      sets.push({ type: 'kong', tiles: kongTiles, concealed: true });
    }
  }
  
  // Find chows (only for suit tiles)
  const suitTiles = sorted.filter(t => t.type === 'suit');
  for (let i = 0; i < suitTiles.length - 2; i++) {
    for (let j = i + 1; j < suitTiles.length - 1; j++) {
      for (let k = j + 1; k < suitTiles.length; k++) {
        const candidate = [suitTiles[i], suitTiles[j], suitTiles[k]];
        if (isChow(candidate)) {
          sets.push({ type: 'chow', tiles: candidate, concealed: true });
        }
      }
    }
  }
  
  return sets;
}

// Analyze hand to find all valid combinations
export function analyzeHand(tiles: Tile[]): HandAnalysis[] {
  const results: HandAnalysis[] = [];
  
  // Check special hands first
  if (isSevenPairsHand(tiles)) {
    const pairs: Set[] = [];
    const counts = countTiles(tiles);
    for (const [key, _count] of counts) {
      const pairTiles = tiles.filter(t => getTileKey(t) === key).slice(0, 2);
      pairs.push({ type: 'pair', tiles: pairTiles, concealed: true });
    }
    results.push({
      sets: pairs,
      remaining: [],
      isComplete: true,
      isSevenPairs: true,
      isThirteenOrphans: false,
    });
    return results;
  }
  
  if (isThirteenOrphans(tiles)) {
    results.push({
      sets: [],
      remaining: [],
      isComplete: true,
      isSevenPairs: false,
      isThirteenOrphans: true,
    });
    return results;
  }
  
  // Try to find standard 4 sets + 1 pair combinations
  const combinations = findStandardCombinations(tiles);
  for (const combo of combinations) {
    results.push({
      sets: combo,
      remaining: [],
      isComplete: combo.length === 5 && combo.filter(s => s.type === 'pair').length === 1,
      isSevenPairs: false,
      isThirteenOrphans: false,
    });
  }
  
  return results;
}

// Find all standard (4 sets + 1 pair) combinations
function findStandardCombinations(tiles: Tile[]): Set[][] {
  const results: Set[][] = [];
  
  function backtrack(remaining: Tile[], current: Set[]) {
    if (remaining.length === 0) {
      if (current.length === 5 && current.filter(s => s.type === 'pair').length === 1) {
        results.push([...current]);
      }
      return;
    }
    
    if (current.length >= 5) return;
    
    const sorted = sortTiles(remaining);
    const first = sorted[0];
    
    // Try to form a pair
    const pairTiles = sorted.filter(t => areTilesEqual(t, first));
    if (pairTiles.length >= 2 && current.filter(s => s.type === 'pair').length === 0) {
      remaining.filter((t) => {
        const idx = sorted.findIndex(st => areTilesEqual(st, t));
        return idx > 1 || (idx === 0 && !areTilesEqual(t, first));
      });
      const newPair = pairTiles.slice(0, 2);
      backtrack(
        remaining.filter(t => !newPair.includes(t)),
        [...current, { type: 'pair', tiles: newPair, concealed: true }]
      );
    }
    
    // Try to form a pung
    const pungTiles = sorted.filter(t => areTilesEqual(t, first));
    if (pungTiles.length >= 3) {
      const newPung = pungTiles.slice(0, 3);
      backtrack(
        remaining.filter(t => !newPung.includes(t)),
        [...current, { type: 'pung', tiles: newPung, concealed: true }]
      );
    }
    
    // Try to form a chow (only for suits)
    if (first.type === 'suit' && first.value && first.suit && first.value <= 7) {
      const second = sorted.find(t => 
        t.type === 'suit' && t.suit === first.suit && t.value === (first.value || 0) + 1
      );
      const third = sorted.find(t => 
        t.type === 'suit' && t.suit === first.suit && t.value === (first.value || 0) + 2
      );
      if (second && third) {
        const chowTiles = [first, second, third];
        backtrack(
          remaining.filter(t => !chowTiles.includes(t)),
          [...current, { type: 'chow', tiles: chowTiles, concealed: true }]
        );
      }
    }
  }
  
  backtrack(tiles, []);
  return results;
}

// Check if hand is in tenpai (one tile away from winning)
export function isTenpai(hand: Tile[], declaredSets: Set[] = []): { isReady: boolean; waits: Tile[] } {
  const totalTiles = hand.length + declaredSets.reduce((sum, s) => sum + s.tiles.length, 0);
  if (totalTiles !== 13) return { isReady: false, waits: [] };
  
  const waits: Tile[] = [];
  const allTiles = createAllPossibleTiles();
  
  for (const testTile of allTiles) {
    const testHand = [...hand, testTile];
    const analyses = analyzeHand(testHand);
    if (analyses.some(a => a.isComplete)) {
      waits.push(testTile);
    }
  }
  
  return { isReady: waits.length > 0, waits };
}

// Create all possible tiles for testing
function createAllPossibleTiles(): Tile[] {
  const tiles: Tile[] = [];
  const suits: Suit[] = ['characters', 'dots', 'bamboos'];
  
  for (const suit of suits) {
    for (let value = 1; value <= 9; value++) {
      tiles.push({ id: `test-${suit}-${value}`, type: 'suit', suit, value });
    }
  }
  
  const honors = ['east', 'south', 'west', 'north', 'red', 'white', 'green'] as const;
  for (const honor of honors) {
    tiles.push({ id: `test-honor-${honor}`, type: 'honor', honor });
  }
  
  return tiles;
}

// Get waiting tiles (tiles that would complete the hand)
export function getWaitingTiles(hand: Tile[]): Tile[] {
  const { waits } = isTenpai(hand);
  return waits;
}

// Check if a discard would complete someone's hand
export function isWinningDiscard(discard: Tile, hand: Tile[]): boolean {
  const testHand = [...hand, discard];
  const analyses = analyzeHand(testHand);
  return analyses.some(a => a.isComplete);
}

// Remove tiles from hand
export function removeTiles(hand: Tile[], tilesToRemove: Tile[]): Tile[] {
  const result = [...hand];
  for (const tile of tilesToRemove) {
    const idx = result.findIndex(t => t.id === tile.id);
    if (idx !== -1) {
      result.splice(idx, 1);
    }
  }
  return result;
}

// Check if can claim chow from discard
export function canChow(hand: Tile[], discard: Tile, playerPosition: number): Tile[][] {
  if (discard.type !== 'suit' || playerPosition !== 0) return []; // Can only chow from left player
  
  const chows: Tile[][] = [];
  const value = discard.value!;
  const suit = discard.suit!;
  
  // Check for [v-2, v-1, v]
  if (value >= 3) {
    const t1 = hand.find(t => t.type === 'suit' && t.suit === suit && t.value === value - 2);
    const t2 = hand.find(t => t.type === 'suit' && t.suit === suit && t.value === value - 1);
    if (t1 && t2) chows.push([t1, t2]);
  }
  
  // Check for [v-1, v, v+1]
  if (value >= 2 && value <= 8) {
    const t1 = hand.find(t => t.type === 'suit' && t.suit === suit && t.value === value - 1);
    const t2 = hand.find(t => t.type === 'suit' && t.suit === suit && t.value === value + 1);
    if (t1 && t2) chows.push([t1, t2]);
  }
  
  // Check for [v, v+1, v+2]
  if (value <= 7) {
    const t1 = hand.find(t => t.type === 'suit' && t.suit === suit && t.value === value + 1);
    const t2 = hand.find(t => t.type === 'suit' && t.suit === suit && t.value === value + 2);
    if (t1 && t2) chows.push([t1, t2]);
  }
  
  return chows;
}

// Check if can claim pung from discard
export function canPung(hand: Tile[], discard: Tile): Tile[] | null {
  const matches = hand.filter(t => areTilesEqual(t, discard));
  if (matches.length >= 2) {
    return matches.slice(0, 2);
  }
  return null;
}

// Check if can claim kong from discard
export function canKong(hand: Tile[], discard: Tile): Tile[] | null {
  const matches = hand.filter(t => areTilesEqual(t, discard));
  if (matches.length >= 3) {
    return matches.slice(0, 3);
  }
  return null;
}

// Check if can declare concealed kong
export function canConcealedKong(hand: Tile[]): Tile[][] {
  const kongs: Tile[][] = [];
  const counts = countTiles(hand);
  
  for (const [key, count] of counts) {
    if (count === 4) {
      kongs.push(hand.filter(t => getTileKey(t) === key));
    }
  }
  
  return kongs;
}

// Check if can extend melded pung to kong
export function canExtendKong(hand: Tile[], meldedSets: Set[]): { setIndex: number; tile: Tile }[] {
  const extensions: { setIndex: number; tile: Tile }[] = [];
  
  meldedSets.forEach((set, idx) => {
    if (set.type === 'pung') {
      const match = hand.find(t => areTilesEqual(t, set.tiles[0]));
      if (match) {
        extensions.push({ setIndex: idx, tile: match });
      }
    }
  });
  
  return extensions;
}
