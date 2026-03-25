// Mahjong Tile Definitions

export type Suit = 'characters' | 'dots' | 'bamboos';
export type Honor = 'east' | 'south' | 'west' | 'north' | 'red' | 'white' | 'green';
export type Flower = 'plum' | 'orchid' | 'chrysanthemum' | 'bamboo' | 'spring' | 'summer' | 'autumn' | 'winter';

export interface Tile {
  id: string;
  type: 'suit' | 'honor' | 'flower';
  suit?: Suit;
  value?: number; // 1-9 for suits
  honor?: Honor;
  flower?: Flower;
}

// Create suit tiles (1-9, 4 copies each)
export function createSuitTiles(): Tile[] {
  const tiles: Tile[] = [];
  const suits: Suit[] = ['characters', 'dots', 'bamboos'];
  
  for (const suit of suits) {
    for (let value = 1; value <= 9; value++) {
      for (let copy = 0; copy < 4; copy++) {
        tiles.push({
          id: `${suit}-${value}-${copy}`,
          type: 'suit',
          suit,
          value,
        });
      }
    }
  }
  return tiles;
}

// Create honor tiles (4 copies each)
export function createHonorTiles(): Tile[] {
  const tiles: Tile[] = [];
  const honors: Honor[] = ['east', 'south', 'west', 'north', 'red', 'white', 'green'];
  
  for (const honor of honors) {
    for (let copy = 0; copy < 4; copy++) {
      tiles.push({
        id: `honor-${honor}-${copy}`,
        type: 'honor',
        honor,
      });
    }
  }
  return tiles;
}

// Create flower/season tiles (1 copy each)
export function createFlowerTiles(): Tile[] {
  const tiles: Tile[] = [];
  const flowers: Flower[] = ['plum', 'orchid', 'chrysanthemum', 'bamboo', 'spring', 'summer', 'autumn', 'winter'];
  
  for (const flower of flowers) {
    tiles.push({
      id: `flower-${flower}`,
      type: 'flower',
      flower,
    });
  }
  return tiles;
}

// Get unique key for a tile type
export function getTileKey(tile: Tile): string {
  if (tile.type === 'suit') {
    return `${tile.suit}-${tile.value}`;
  }
  if (tile.type === 'honor') {
    return `honor-${tile.honor}`;
  }
  return `flower-${tile.flower}`;
}

// Get tile display name
export function getTileName(tile: Tile): string {
  if (tile.type === 'suit' && tile.suit && tile.value) {
    const suitNames: Record<Suit, string> = {
      characters: '万',
      dots: '筒',
      bamboos: '条',
    };
    return `${tile.value}${suitNames[tile.suit]}`;
  }
  if (tile.type === 'honor' && tile.honor) {
    const honorNames: Record<Honor, string> = {
      east: '东',
      south: '南',
      west: '西',
      north: '北',
      red: '中',
      white: '白',
      green: '发',
    };
    return honorNames[tile.honor];
  }
  if (tile.type === 'flower' && tile.flower) {
    const flowerNames: Record<Flower, string> = {
      plum: '梅',
      orchid: '兰',
      chrysanthemum: '菊',
      bamboo: '竹',
      spring: '春',
      summer: '夏',
      autumn: '秋',
      winter: '冬',
    };
    return flowerNames[tile.flower];
  }
  return '?';
}

// Get tile emoji representation
export function getTileEmoji(tile: Tile): string {
  if (tile.type === 'suit' && tile.suit && tile.value) {
    const suitEmojis: Record<Suit, string[]> = {
      characters: ['🀇', '🀈', '🀉', '🀊', '🀋', '🀌', '🀍', '🀎', '🀏'],
      dots: ['🀙', '🀚', '🀛', '🀜', '🀝', '🀞', '🀟', '🀠', '🀡'],
      bamboos: ['🀐', '🀑', '🀒', '🀓', '🀔', '🀕', '🀖', '🀗', '🀘'],
    };
    return suitEmojis[tile.suit][tile.value - 1];
  }
  if (tile.type === 'honor' && tile.honor) {
    const honorEmojis: Record<Honor, string> = {
      east: '🀀',
      south: '🀁',
      west: '🀂',
      north: '🀃',
      red: '🀄',
      green: '🀅',
      white: '🀆',
    };
    return honorEmojis[tile.honor];
  }
  if (tile.type === 'flower' && tile.flower) {
    const flowerEmojis: Record<Flower, string> = {
      plum: '🀢',
      orchid: '🀣',
      chrysanthemum: '🀤',
      bamboo: '🀥',
      spring: '🀦',
      summer: '🀧',
      autumn: '🀨',
      winter: '🀩',
    };
    return flowerEmojis[tile.flower];
  }
  return '❓';
}

// Shuffle tiles using Fisher-Yates algorithm
export function shuffleTiles(tiles: Tile[]): Tile[] {
  const shuffled = [...tiles];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Sort tiles for display
export function sortTiles(tiles: Tile[]): Tile[] {
  return [...tiles].sort((a, b) => {
    // Flowers last
    if (a.type === 'flower' && b.type !== 'flower') return 1;
    if (b.type === 'flower' && a.type !== 'flower') return -1;
    
    // Honors before flowers
    if (a.type === 'honor' && b.type === 'suit') return 1;
    if (b.type === 'honor' && a.type === 'suit') return -1;
    
    // Sort suits
    if (a.type === 'suit' && b.type === 'suit') {
      const suitOrder: Record<Suit, number> = { characters: 0, dots: 1, bamboos: 2 };
      if (a.suit !== b.suit) {
        return suitOrder[a.suit!] - suitOrder[b.suit!];
      }
      return (a.value || 0) - (b.value || 0);
    }
    
    // Sort honors
    if (a.type === 'honor' && b.type === 'honor') {
      const honorOrder: Record<Honor, number> = { 
        east: 0, south: 1, west: 2, north: 3, 
        red: 4, green: 5, white: 6 
      };
      return honorOrder[a.honor!] - honorOrder[b.honor!];
    }
    
    return 0;
  });
}

// Check if two tiles are identical (same type and value)
export function areTilesEqual(a: Tile, b: Tile): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'suit') {
    return a.suit === b.suit && a.value === b.value;
  }
  if (a.type === 'honor') {
    return a.honor === b.honor;
  }
  if (a.type === 'flower') {
    return a.flower === b.flower;
  }
  return false;
}

// Check if tiles form a chow (sequence)
export function isChow(tiles: Tile[]): boolean {
  if (tiles.length !== 3) return false;
  const sorted = sortTiles(tiles);
  const first = sorted[0];
  const second = sorted[1];
  const third = sorted[2];
  
  if (first.type !== 'suit' || second.type !== 'suit' || third.type !== 'suit') {
    return false;
  }
  
  return first.suit === second.suit && second.suit === third.suit &&
         first.value === second.value! - 1 && second.value === third.value! - 1;
}

// Check if tiles form a pung (triplet)
export function isPung(tiles: Tile[]): boolean {
  if (tiles.length !== 3) return false;
  return areTilesEqual(tiles[0], tiles[1]) && areTilesEqual(tiles[1], tiles[2]);
}

// Check if tiles form a kong (quad)
export function isKong(tiles: Tile[]): boolean {
  if (tiles.length !== 4) return false;
  return areTilesEqual(tiles[0], tiles[1]) && 
         areTilesEqual(tiles[1], tiles[2]) && 
         areTilesEqual(tiles[2], tiles[3]);
}

// Check if tiles form a pair
export function isPair(tiles: Tile[]): boolean {
  if (tiles.length !== 2) return false;
  return areTilesEqual(tiles[0], tiles[1]);
}
