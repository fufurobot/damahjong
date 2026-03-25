// Export all Mahjong games

export { BloodyMahjong } from './bloodyMahjong/game';
export { RiichiMahjong } from './riichiMahjong/game';
export { ChineseMahjong } from './chineseMahjong/game';

export type { BloodyGameState, BloodyPlayerState } from './bloodyMahjong/game';
export type { RiichiGameState, RiichiPlayerState, Wind as RiichiWind } from './riichiMahjong/game';
export type { ChineseGameState, ChinesePlayerState, Wind as ChineseWind } from './chineseMahjong/game';

export { createSuitTiles, createHonorTiles, createFlowerTiles, shuffleTiles, sortTiles, getTileName, getTileEmoji } from './mahjong/tiles';
export type { Tile, Suit, Honor, Flower } from './mahjong/tiles';
