import type { Vec2 } from './types';

export type Rect = { x: number; y: number; w: number; h: number }; // px

export type Cell = 'floor' | 'wall' | 'pit';

export type Marker = { char: string; tile: Vec2; at: Vec2 }; // at = tile center in px

export type ParsedStage = {
  cols: number;
  rows: number;
  tileSize: number;
  cells: Cell[]; // row-major
  playerStart: Vec2;
  markers: Marker[]; // every character that is not . # T ~ P
  walls: Rect[]; // horizontal runs of wall cells
  pits: Rect[]; // horizontal runs of pit cells
  crumbles: Vec2[]; // tile coordinates of '=' (floor that falls away when stepped on)
  spikes: Vec2[]; // tile coordinates of '^' (spears that come out of the floor)
  roads: Vec2[]; // tile coordinates of '-' (road that runaway cars cross)
  lasers: Vec2[]; // tile coordinates of '!' (a fence of light that switches on and off)
};

const MAX_TEXTURE_HEIGHT = 4096; // see docs/tech/R4-R5-pointers-and-cliffs.md

export function cellAt(stage: ParsedStage, col: number, row: number): Cell {
  if (col < 0 || col >= stage.cols || row < 0 || row >= stage.rows) return 'wall';
  return stage.cells[row * stage.cols + col] ?? 'wall';
}

function runs(cells: Cell[], cols: number, rows: number, kind: Cell, tileSize: number): Rect[] {
  const out: Rect[] = [];
  for (let row = 0; row < rows; row++) {
    let start = -1;
    for (let col = 0; col <= cols; col++) {
      const match = col < cols && cells[row * cols + col] === kind;
      if (match && start < 0) start = col;
      if (!match && start >= 0) {
        out.push({ x: start * tileSize, y: row * tileSize, w: (col - start) * tileSize, h: tileSize });
        start = -1;
      }
    }
  }
  return out;
}

/** Throws with a readable message when the map text is malformed. */
export function parseStage(map: readonly string[], tileSize = 16): ParsedStage {
  if (map.length === 0) throw new Error('stage map is empty');
  const cols = map[0]?.length ?? 0;
  const rows = map.length;
  if (rows * tileSize > MAX_TEXTURE_HEIGHT) throw new Error(`stage is taller than ${MAX_TEXTURE_HEIGHT}px`);

  const cells: Cell[] = [];
  const markers: Marker[] = [];
  const starts: Vec2[] = [];
  const crumbles: Vec2[] = [];
  const spikes: Vec2[] = [];
  const roads: Vec2[] = [];
  const lasers: Vec2[] = [];

  map.forEach((line, row) => {
    if (line.length !== cols) throw new Error(`row ${row} has ${line.length} columns, expected ${cols}`);
    [...line].forEach((char, col) => {
      const at = { x: col * tileSize + tileSize / 2, y: row * tileSize + tileSize / 2 };
      if (char === '#' || char === 'T') cells.push('wall');
      else if (char === '~') cells.push('pit');
      else if (char === '-') {
        cells.push('floor');
        roads.push({ x: col, y: row });
      } else if (char === '!') {
        cells.push('floor');
        lasers.push({ x: col, y: row });
      }
      else if (char === '=') {
        cells.push('floor');
        crumbles.push({ x: col, y: row });
      } else if (char === '^') {
        cells.push('floor');
        spikes.push({ x: col, y: row });
      }
      else if (/^[.A-Za-z]$/.test(char)) {
        cells.push('floor');
        if (char === 'P') starts.push(at);
        else if (char !== '.') markers.push({ char, tile: { x: col, y: row }, at });
      } else throw new Error(`unknown character '${char}' at row ${row}, column ${col}`);
    });
  });

  const playerStart = starts[0];
  if (starts.length !== 1 || !playerStart) throw new Error(`expected exactly one 'P', found ${starts.length}`);

  return {
    cols,
    rows,
    tileSize,
    cells,
    playerStart,
    markers,
    walls: runs(cells, cols, rows, 'wall', tileSize),
    pits: runs(cells, cols, rows, 'pit', tileSize),
    crumbles,
    spikes,
    roads,
    lasers,
  };
}
