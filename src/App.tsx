import { useState } from 'react';
import { Client } from 'boardgame.io/react';
import { Local } from 'boardgame.io/multiplayer';
import { BloodyMahjong, RiichiMahjong, ChineseMahjong } from './games';
import { getTileEmoji, getTileName } from './games/mahjong/tiles';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import './App.css';

// Custom board component props type
type BoardProps = {
  G: any;
  moves: any;
  playerID: string | null;
  isActive: boolean;
};

// Custom board component for Bloody Mahjong
function BloodyMahjongBoard({ G, moves, playerID, isActive }: BoardProps) {
  if (!playerID) playerID = '0';
  const currentPlayer = G.players[playerID];
  
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold">Bloody Mahjong (Sichuan)</h2>
        <div className="flex gap-2">
          <Badge variant={isActive ? "default" : "secondary"}>
            {isActive ? "Your Turn" : "Waiting"}
          </Badge>
          <Badge variant="outline">Phase: {G.phase}</Badge>
        </div>
      </div>
      
      <div className="flex gap-4 text-sm">
        <span>Wall: {G.wall.length} tiles</span>
        <span>Turn: {G.turn}</span>
        <span>Winners: {G.winners.length}/3</span>
      </div>
      
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Your Hand (Player {playerID})</CardTitle>
          <CardDescription>
            {currentPlayer?.voidedSuit && (
              <span className="text-red-500">Voided Suit: {currentPlayer.voidedSuit}</span>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1">
            {currentPlayer?.hand.map((tile: any, idx: number) => (
              <button
                key={`${tile.id}-${idx}`}
                onClick={() => isActive && G.phase === 'play' && moves.discardTile(tile.id)}
                disabled={!isActive || G.phase !== 'play'}
                className={`text-2xl p-1 border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed ${
                  tile.suit === currentPlayer?.voidedSuit ? 'border-red-400 bg-red-50' : 'border-gray-300'
                }`}
                title={getTileName(tile)}
              >
                {getTileEmoji(tile)}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
      
      {currentPlayer?.declaredSets.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Your Declared Sets</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {currentPlayer.declaredSets.map((set: any, setIdx: number) => (
                <div key={setIdx} className="flex gap-0.5 border rounded p-1 bg-gray-50">
                  {set.tiles.map((tile: any, tileIdx: number) => (
                    <span key={tileIdx} className="text-xl" title={getTileName(tile)}>
                      {getTileEmoji(tile)}
                    </span>
                  ))}
                  <Badge variant="outline" className="ml-1 text-xs">{set.type}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Discards</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1">
            {currentPlayer?.discards.map((tile: any, idx: number) => (
              <span key={idx} className="text-lg opacity-60" title={getTileName(tile)}>
                {getTileEmoji(tile)}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
      
      {G.lastDiscard && (
        <Card className="bg-yellow-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Last Discard (Player {G.lastDiscardPlayer})</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-4xl" title={getTileName(G.lastDiscard)}>
              {getTileEmoji(G.lastDiscard)}
            </span>
          </CardContent>
        </Card>
      )}
      
      {isActive && (
        <div className="flex flex-wrap gap-2">
          {G.phase === 'declareVoided' && (
            <>
              <button
                onClick={() => moves.declareVoidedSuit('characters')}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                Void Characters
              </button>
              <button
                onClick={() => moves.declareVoidedSuit('dots')}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                Void Dots
              </button>
              <button
                onClick={() => moves.declareVoidedSuit('bamboos')}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                Void Bamboos
              </button>
            </>
          )}
          
          {G.phase === 'play' && (
            <>
              <button
                onClick={() => moves.drawTile()}
                className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
              >
                Draw Tile
              </button>
              
              {G.lastDiscard && G.lastDiscardPlayer !== playerID && (
                <>
                  <button
                    onClick={() => moves.claimPung()}
                    className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600"
                  >
                    Claim Pung
                  </button>
                  <button
                    onClick={() => moves.claimKong()}
                    className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600"
                  >
                    Claim Kong
                  </button>
                </>
              )}
              
              <button
                onClick={() => moves.declareWin(true)}
                className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
              >
                Declare Win (Tsumo)
              </button>
            </>
          )}
        </div>
      )}
      
      <Separator />
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">All Players</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-2">
            {Object.entries(G.players).map(([pid, p]: [string, any]) => (
              <div 
                key={pid} 
                className={`p-2 border rounded text-center ${
                  pid === playerID ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                } ${p.hasWon ? 'bg-green-100' : ''}`}
              >
                <div className="font-semibold">P{pid}</div>
                <div className="text-xs">Hand: {p.hand.length}</div>
                <div className="text-xs">Sets: {p.declaredSets.length}</div>
                {p.voidedSuit && <div className="text-xs text-red-500">Void: {p.voidedSuit.slice(0,3)}</div>}
                {p.hasWon && <Badge className="mt-1" variant="default">WON</Badge>}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Custom board component for Riichi Mahjong
function RiichiMahjongBoard({ G, moves, playerID, isActive }: BoardProps) {
  if (!playerID) playerID = '0';
  const currentPlayer = G.players[playerID];
  
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold">Riichi Mahjong</h2>
        <div className="flex gap-2">
          <Badge variant={isActive ? "default" : "secondary"}>
            {isActive ? "Your Turn" : "Waiting"}
          </Badge>
          <Badge variant="outline">{G.prevailingWind} Round</Badge>
          <Badge variant="outline">Counters: {G.counters}</Badge>
        </div>
      </div>
      
      <div className="flex gap-4 text-sm">
        <span>Wall: {G.wall.length} tiles</span>
        <span>Dead Wall: {G.deadWall.length} tiles</span>
        <span>Riichi Bets: {G.riichiBets}</span>
      </div>
      
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Dora Indicators</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-1">
            {G.doraIndicators.map((tile: any, idx: number) => (
              <span key={idx} className="text-2xl" title={getTileName(tile)}>
                {getTileEmoji(tile)}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Your Hand (Player {playerID} - {currentPlayer?.seatWind})</CardTitle>
          <CardDescription>
            Score: {currentPlayer?.score} | 
            {currentPlayer?.isRiichi && <span className="text-red-500 font-bold"> RIRICHI</span>}
            {currentPlayer?.isFuriten && <span className="text-orange-500"> Furiten</span>}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1">
            {currentPlayer?.hand.map((tile: any, idx: number) => (
              <button
                key={`${tile.id}-${idx}`}
                onClick={() => isActive && G.phase === 'play' && moves.discardTile(tile.id, false)}
                disabled={!isActive || G.phase !== 'play' || currentPlayer?.isRiichi}
                className="text-2xl p-1 border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                title={getTileName(tile)}
              >
                {getTileEmoji(tile)}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
      
      {currentPlayer?.declaredSets.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Your Declared Sets</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {currentPlayer.declaredSets.map((set: any, setIdx: number) => (
                <div key={setIdx} className="flex gap-0.5 border rounded p-1 bg-gray-50">
                  {set.tiles.map((tile: any, tileIdx: number) => (
                    <span key={tileIdx} className="text-xl" title={getTileName(tile)}>
                      {getTileEmoji(tile)}
                    </span>
                  ))}
                  <Badge variant="outline" className="ml-1 text-xs">{set.type}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Your Discards</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1">
            {currentPlayer?.discards.map((tile: any, idx: number) => (
              <span key={idx} className="text-lg opacity-60" title={getTileName(tile)}>
                {getTileEmoji(tile)}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
      
      {G.lastDiscard && (
        <Card className="bg-yellow-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Last Discard (Player {G.lastDiscardPlayer})</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-4xl" title={getTileName(G.lastDiscard)}>
              {getTileEmoji(G.lastDiscard)}
            </span>
          </CardContent>
        </Card>
      )}
      
      {isActive && (
        <div className="flex flex-wrap gap-2">
          {G.phase === 'play' && (
            <>
              <button
                onClick={() => moves.drawTile()}
                className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
              >
                Draw Tile
              </button>
              
              {G.lastDiscard && G.lastDiscardPlayer !== playerID && (
                <>
                  {!currentPlayer?.isRiichi && (
                    <button
                      onClick={() => moves.claimPung()}
                      className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600"
                    >
                      Claim Pung
                    </button>
                  )}
                  <button
                    onClick={() => moves.claimKong()}
                    className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600"
                  >
                    Claim Kong
                  </button>
                </>
              )}
              
              <button
                onClick={() => moves.declareWin(true)}
                className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
              >
                Tsumo (Win)
              </button>
              
              {G.lastDiscard && (
                <button
                  onClick={() => moves.declareWin(false)}
                  disabled={currentPlayer?.isFuriten}
                  className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 disabled:opacity-50"
                >
                  Ron (Win)
                </button>
              )}
            </>
          )}
        </div>
      )}
      
      <Separator />
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">All Players</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-2">
            {Object.entries(G.players).map(([pid, p]: [string, any]) => (
              <div 
                key={pid} 
                className={`p-2 border rounded text-center ${
                  pid === playerID ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                } ${p.hasWon ? 'bg-green-100' : ''} ${p.isRiichi ? 'border-red-400' : ''}`}
              >
                <div className="font-semibold">P{pid} ({p.seatWind})</div>
                <div className="text-xs">{p.score}</div>
                <div className="text-xs">Hand: {p.hand.length}</div>
                {p.isRiichi && <Badge className="mt-1" variant="destructive">RIRICHI</Badge>}
                {p.hasWon && <Badge className="mt-1" variant="default">WON</Badge>}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Custom board component for Chinese Mahjong
function ChineseMahjongBoard({ G, moves, playerID, isActive }: BoardProps) {
  if (!playerID) playerID = '0';
  const currentPlayer = G.players[playerID];
  
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold">Chinese Mahjong</h2>
        <div className="flex gap-2">
          <Badge variant={isActive ? "default" : "secondary"}>
            {isActive ? "Your Turn" : "Waiting"}
          </Badge>
          <Badge variant="outline">{G.prevailingWind} Round</Badge>
        </div>
      </div>
      
      <div className="flex gap-4 text-sm">
        <span>Wall: {G.wall.length} tiles</span>
        <span>Turn: {G.turn}</span>
      </div>
      
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Your Hand (Player {playerID} - {currentPlayer?.seatWind})</CardTitle>
          <CardDescription>
            Score: {currentPlayer?.score}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1">
            {currentPlayer?.hand.map((tile: any, idx: number) => (
              <button
                key={`${tile.id}-${idx}`}
                onClick={() => isActive && G.phase === 'play' && moves.discardTile(tile.id)}
                disabled={!isActive || G.phase !== 'play'}
                className="text-2xl p-1 border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                title={getTileName(tile)}
              >
                {getTileEmoji(tile)}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
      
      {currentPlayer?.flowers.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Your Flowers/Seasons</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-1">
              {currentPlayer.flowers.map((tile: any, idx: number) => (
                <span key={idx} className="text-2xl" title={getTileName(tile)}>
                  {getTileEmoji(tile)}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      {currentPlayer?.declaredSets.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Your Declared Sets</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {currentPlayer.declaredSets.map((set: any, setIdx: number) => (
                <div key={setIdx} className="flex gap-0.5 border rounded p-1 bg-gray-50">
                  {set.tiles.map((tile: any, tileIdx: number) => (
                    <span key={tileIdx} className="text-xl" title={getTileName(tile)}>
                      {getTileEmoji(tile)}
                    </span>
                  ))}
                  <Badge variant="outline" className="ml-1 text-xs">{set.type}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Your Discards</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1">
            {currentPlayer?.discards.map((tile: any, idx: number) => (
              <span key={idx} className="text-lg opacity-60" title={getTileName(tile)}>
                {getTileEmoji(tile)}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
      
      {G.lastDiscard && (
        <Card className="bg-yellow-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Last Discard (Player {G.lastDiscardPlayer})</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-4xl" title={getTileName(G.lastDiscard)}>
              {getTileEmoji(G.lastDiscard)}
            </span>
          </CardContent>
        </Card>
      )}
      
      {isActive && (
        <div className="flex flex-wrap gap-2">
          {G.phase === 'play' && (
            <>
              <button
                onClick={() => moves.drawTile()}
                className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
              >
                Draw Tile
              </button>
              
              {G.lastDiscard && G.lastDiscardPlayer !== playerID && (
                <>
                  <button
                    onClick={() => moves.claimPung()}
                    className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600"
                  >
                    Claim Pung
                  </button>
                  <button
                    onClick={() => moves.claimKong()}
                    className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600"
                  >
                    Claim Kong
                  </button>
                </>
              )}
              
              <button
                onClick={() => moves.declareWin(true)}
                className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
              >
                Self Draw Win
              </button>
              
              {G.lastDiscard && (
                <button
                  onClick={() => moves.declareWin(false)}
                  className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
                >
                  Claim Win
                </button>
              )}
            </>
          )}
        </div>
      )}
      
      <Separator />
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">All Players</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-2">
            {Object.entries(G.players).map(([pid, p]: [string, any]) => (
              <div 
                key={pid} 
                className={`p-2 border rounded text-center ${
                  pid === playerID ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                } ${p.hasWon ? 'bg-green-100' : ''}`}
              >
                <div className="font-semibold">P{pid} ({p.seatWind})</div>
                <div className="text-xs">{p.score}</div>
                <div className="text-xs">Hand: {p.hand.length}</div>
                <div className="text-xs">Flowers: {p.flowers.length}</div>
                {p.hasWon && <Badge className="mt-1" variant="default">WON</Badge>}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Create game clients
const BloodyClient = Client({
  game: BloodyMahjong,
  board: BloodyMahjongBoard,
  numPlayers: 4,
  multiplayer: Local(),
});

const RiichiClient = Client({
  game: RiichiMahjong,
  board: RiichiMahjongBoard,
  numPlayers: 4,
  multiplayer: Local(),
});

const ChineseClient = Client({
  game: ChineseMahjong,
  board: ChineseMahjongBoard,
  numPlayers: 4,
  multiplayer: Local(),
});

function App() {
  const [activeGame, setActiveGame] = useState<'bloody' | 'riichi' | 'chinese'>('bloody');
  const [playerID, setPlayerID] = useState<string>('0');

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold text-gray-900">Mahjong Games Collection</h1>
          <p className="text-sm text-gray-600 mt-1">
            Powered by boardgame.io with AI Bot Support
          </p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <Tabs value={activeGame} onValueChange={(v) => setActiveGame(v as any)} className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-6">
            <TabsTrigger value="bloody">Bloody Mahjong (Sichuan)</TabsTrigger>
            <TabsTrigger value="riichi">Riichi Mahjong</TabsTrigger>
            <TabsTrigger value="chinese">Chinese Mahjong</TabsTrigger>
          </TabsList>

          <div className="mb-4 flex gap-4 items-center">
            <div>
              <label className="text-sm font-medium mr-2">Player:</label>
              <select 
                value={playerID} 
                onChange={(e) => setPlayerID(e.target.value)}
                className="border rounded px-2 py-1"
              >
                <option value="0">Player 0 (East)</option>
                <option value="1">Player 1 (South)</option>
                <option value="2">Player 2 (West)</option>
                <option value="3">Player 3 (North)</option>
              </select>
            </div>
            <div className="text-sm text-gray-600">
              All 4 players run locally with AI making moves automatically
            </div>
          </div>

          <TabsContent value="bloody" className="mt-0">
            <Card>
              <CardContent className="p-0">
                <BloodyClient playerID={playerID} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="riichi" className="mt-0">
            <Card>
              <CardContent className="p-0">
                <RiichiClient playerID={playerID} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="chinese" className="mt-0">
            <Card>
              <CardContent className="p-0">
                <ChineseClient playerID={playerID} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Game Rules Reference</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-4 text-sm">
              <div>
                <h4 className="font-semibold mb-2">Bloody Mahjong (Sichuan)</h4>
                <ul className="list-disc list-inside space-y-1 text-gray-600">
                  <li>108 suit tiles only (no honors)</li>
                  <li>Each player declares a voided suit</li>
                  <li>No chow claiming allowed</li>
                  <li>Up to 3 winners per hand</li>
                  <li>Max 3 fan (8 points)</li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-2">Riichi Mahjong</h4>
                <ul className="list-disc list-inside space-y-1 text-gray-600">
                  <li>136 tiles (suits + honors)</li>
                  <li>Riichi declaration mechanic</li>
                  <li>Dora indicators for bonus</li>
                  <li>Yaku-based scoring</li>
                  <li>Furiten rules apply</li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-2">Chinese Mahjong</h4>
                <ul className="list-disc list-inside space-y-1 text-gray-600">
                  <li>144 tiles (including flowers)</li>
                  <li>Flower/season replacement</li>
                  <li>Fan-based scoring system</li>
                  <li>Standard chow/pung/kong</li>
                  <li>Traditional Chinese rules</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default App;
