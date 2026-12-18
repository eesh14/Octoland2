import { useCallback, useEffect, useRef, useState } from 'react';
import './SchoolWorld.css';

type Props = {
  avatar: string;
  className: string;
};
type Direction = 'up' | 'down' | 'left' | 'right';
type Position = { x: number; y: number };
type Room = 'school' | 'classroom';
type Settings = {
  highContrast: boolean;
  showGrid: boolean;
  reducedMotion: boolean;
  movementSpeed: number;
};

const MAP_WIDTH = 24;
const MAP_HEIGHT = 16;
const TILE = 40;
const WORLD_WIDTH = MAP_WIDTH * TILE;
const WORLD_HEIGHT = MAP_HEIGHT * TILE;
const PLAYER_RADIUS = 0.26;
export const SCHOOL_CLASSES = ['7А', '7Б', '8А', '8Б', '9А', '9Б', '10А', '10Б', '11А', '11Б', '12А', '12Б'];

const palette = {
  ink: '#26364c',
  outline: '#243247',
  floor: ['#c7ad83', '#d2bc94'],
  hall: ['#e4d6b8', '#d9c9a7'],
  wall: '#f1e7d4',
  wallEdge: '#a99576',
  wood: '#a96f43',
  woodLight: '#d39a5e',
  woodDark: '#765039',
  blue: '#4d79a5',
  blueLight: '#83b7d1',
  plant: '#54865b',
  plantLight: '#8db565',
  board: '#376453',
  rug: '#b98391',
  shadow: '#26364c',
  skin: '#edc49f',
  hair: '#493b39',
  uniform: '#405d81',
  teacher: '#795c83',
  accent: '#e7bb67',
};

const avatarColors: Record<string, { clothes: string; hair: string }> = {
  '🦊': { clothes: '#b97050', hair: '#45302a' },
  '🐼': { clothes: '#537e92', hair: '#252c38' },
  '🐰': { clothes: '#a56e8d', hair: '#49333f' },
  '🐸': { clothes: '#648a56', hair: '#353a2d' },
  '🐱': { clothes: '#bd8a46', hair: '#493b30' },
  '🐻': { clothes: '#8a634d', hair: '#392d29' },
};

const classmates = [
  { x: 4.7, y: 6.1, clothes: '#bc7659', hair: '#50342c', name: 'Номин' },
  { x: 7.5, y: 8.9, clothes: '#66849a', hair: '#272f3a', name: 'Тэмүүлэн' },
  { x: 15.7, y: 7.1, clothes: '#8e719b', hair: '#503946', name: 'Сондор' },
];

const deskPositions = [
  { x: 5, y: 4 }, { x: 11, y: 4 }, { x: 17, y: 4 },
  { x: 5, y: 8 }, { x: 11, y: 8 }, { x: 17, y: 8 },
  { x: 5, y: 12 }, { x: 11, y: 12 }, { x: 17, y: 12 },
];

const seatedStudents = [
  { x: 5, y: 4.85, clothes: '#bc7659', hair: '#50342c', name: 'Номин' },
  { x: 11, y: 4.85, clothes: '#66849a', hair: '#272f3a', name: 'Тэмүүлэн' },
  { x: 17, y: 4.85, clothes: '#8e719b', hair: '#503946', name: 'Сондор' },
  { x: 5, y: 12.85, clothes: '#648a56', hair: '#353a2d', name: 'Анар' },
  { x: 11, y: 12.85, clothes: '#a56e8d', hair: '#49333f', name: 'Марал' },
  { x: 17, y: 12.85, clothes: '#bd8a46', hair: '#493b30', name: 'Билгүүн' },
];

const keyDirections: Record<string, Direction> = {
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowDown: 'down', s: 'down', S: 'down',
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
};

const initialSettings: Settings = {
  highContrast: false,
  showGrid: false,
  reducedMotion: false,
  movementSpeed: 3.2,
};

function classFloor(name: string) {
  const grade = Number(name.match(/\d+/)?.[0] ?? 7);
  return Math.floor((grade - 7) / 2) + 1;
}

function pixelRect(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, width: number, height: number) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
}

function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color = palette.ink, size = 12) {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function tileAt(x: number, y: number, room: Room, floor: number, targetFloor: number) {
  if (room === 'classroom') return x > 0 && x < MAP_WIDTH - 1 && y > 0 && y < MAP_HEIGHT - 1;
  const horizontalHall = x >= 1 && x <= 22 && y >= 6 && y <= 9;
  const verticalHall = x >= 10 && x <= 13 && y >= 1 && y <= 15;
  const stairs = x >= 1 && x <= 5 && y >= 6 && y <= 9;
  const targetClass = floor === targetFloor
    && x >= 15 && x <= 22 && y >= 2
    && (y < 5 || x >= 18 && x <= 20);
  return horizontalHall || verticalHall || stairs || targetClass;
}

function isBlocked(position: Position, room: Room, floor: number, targetFloor: number) {
  const { x, y } = position;
  if (!tileAt(Math.floor(x), Math.floor(y), room, floor, targetFloor)) return true;

  if (room === 'school') {
    if (floor > 0) {
      return classmates.some((person) => Math.hypot(x - person.x, y - person.y) < PLAYER_RADIUS + 0.22);
    }
    return false;
  }

  const inDesk = deskPositions.some((desk) =>
    Math.abs(x - desk.x) < 0.84 + PLAYER_RADIUS && Math.abs(y - desk.y) < 0.47 + PLAYER_RADIUS);
  const inClassmate = seatedStudents.some((person) =>
    Math.hypot(x - person.x, y - person.y) < PLAYER_RADIUS + 0.23);
  const inTeacher = Math.hypot(x - 11, y - 2.15) < PLAYER_RADIUS + 0.28;
  const inTeacherDesk = Math.abs(x - 11) < 1.15 && Math.abs(y - 2.6) < 0.85;
  const againstWall = x < 1.2 || x > 22.8 || y < 1.15 || y > 14.8;
  return inDesk || inClassmate || inTeacher || inTeacherDesk || againstWall;
}

function floorColor(x: number, y: number, contrast: boolean) {
  if (y >= 6 && y <= 9 || x >= 10 && x <= 13 && y >= 1 && y <= 15 || x >= 1 && x <= 5 && y >= 6 && y <= 9) {
    return contrast ? ((x + y) % 2 ? '#f5e6bf' : '#ead5a9') : ((x + y) % 2 ? palette.hall[0] : palette.hall[1]);
  }
  if (x >= 1 && x <= 8 && y >= 1 && y <= 5) return (x + y) % 2 ? '#b5a3c2' : '#c1afce';
  if (x >= 15 && x <= 22 && y >= 1 && y <= 5) return (x + y) % 2 ? '#d9bd8f' : '#e3cda5';
  if (x >= 1 && x <= 8 && y >= 10 && y <= 14) return (x + y) % 2 ? '#bd9c8d' : '#cba99a';
  if (x >= 15 && x <= 22 && y >= 10 && y <= 14) return (x + y) % 2 ? '#d6ad75' : '#e2bd82';
  return (x + y) % 2 ? palette.floor[0] : palette.floor[1];
}

function drawTileFloor(ctx: CanvasRenderingContext2D, room: Room, floor: number, targetFloor: number, contrast: boolean) {
  for (let y = 0; y < MAP_HEIGHT; y += 1) {
    for (let x = 0; x < MAP_WIDTH; x += 1) {
      const left = x * TILE;
      const top = y * TILE;
      pixelRect(ctx, room === 'classroom'
        ? (x + y) % 2 ? '#c99f70' : '#d4aa78'
        : floorColor(x, y, contrast), left, top, TILE, TILE);
      if ((x * 3 + y * 7) % 9 === 0) pixelRect(ctx, '#ffffff12', left + 6, top + 8, 3, 3);
      if ((x + y) % 3 === 0) pixelRect(ctx, '#5d4c3813', left + 30, top + 26, 4, 3);
    }
  }
  if (room === 'school') drawSchoolFloor(ctx, floor, targetFloor);
  else drawClassroom(ctx);
}

function drawWall(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, color = palette.wall) {
  pixelRect(ctx, palette.wallEdge, x, y + height - 5, width, 5);
  pixelRect(ctx, color, x, y, width, height - 5);
  pixelRect(ctx, '#ffffff40', x + 3, y + 3, Math.max(0, width - 6), 3);
}

function drawSchoolFloor(ctx: CanvasRenderingContext2D, floor: number, targetFloor: number) {
  const border = palette.outline;
  const doorX = 19 * TILE;
  const doorY = 5 * TILE;
  drawWall(ctx, 0, 0, WORLD_WIDTH, 16, border);
  drawWall(ctx, 0, WORLD_HEIGHT - 16, 10 * TILE, 16, border);
  drawWall(ctx, 14 * TILE, WORLD_HEIGHT - 16, 10 * TILE, 16, border);
  drawWall(ctx, 0, 0, 16, WORLD_HEIGHT, border);
  drawWall(ctx, WORLD_WIDTH - 16, 0, 16, WORLD_HEIGHT, border);

  drawWall(ctx, 8 * TILE, TILE, 16, 5 * TILE);
  drawWall(ctx, 14 * TILE, TILE, 16, 5 * TILE);
  drawWall(ctx, TILE, 5 * TILE, 7 * TILE, 12);
  drawWall(ctx, 14 * TILE, 5 * TILE, 2 * TILE, 12);
  drawWall(ctx, 22 * TILE, 5 * TILE, 2 * TILE, 12);
  drawWall(ctx, TILE, 10 * TILE, 7 * TILE, 12);
  drawWall(ctx, 14 * TILE, 10 * TILE, 2 * TILE, 12);
  drawWall(ctx, 22 * TILE, 10 * TILE, 2 * TILE, 12);

  pixelRect(ctx, floor === targetFloor ? palette.blue : '#766f67', doorX, doorY + 9, TILE, TILE - 11);
  pixelRect(ctx, floor === targetFloor ? '#dfbd73' : '#b9a98e', doorX + 5, doorY + 12, 4, 21);
  pixelRect(ctx, '#f4ddb1', doorX + 29, doorY + 24, 4, 4);
  drawText(ctx, `${floor === targetFloor ? 'АНГИ' : 'АНГИУД'} · ${floor + 1}`, doorX + TILE / 2, doorY - 5, palette.ink, 10);

  pixelRect(ctx, '#947558', 1 * TILE, 6 * TILE, 4 * TILE, 4 * TILE);
  pixelRect(ctx, '#c6a37a', 1 * TILE + 5, 6 * TILE + 5, 4 * TILE - 10, 4 * TILE - 10);
  for (let step = 0; step < 7; step += 1) {
    const stairY = 6 * TILE + 3 + step * 19;
    pixelRect(ctx, step % 2 ? '#e5d0ae' : '#f1dfbf', 1 * TILE + 8, stairY, 4 * TILE - 16, 13);
    pixelRect(ctx, '#927a5e', 1 * TILE + 8, stairY + 13, 4 * TILE - 16, 4);
  }
  drawText(ctx, 'ШАТ', 3 * TILE, 6 * TILE + 15, '#463f36', 10);
  drawText(ctx, floor === 0 ? 'ДЭЭШ' : 'ДЭЭШ / ДООШ', 3 * TILE, 9.7 * TILE, '#574b3f', 8);

  pixelRect(ctx, '#bd9e75', 10 * TILE + 7, 14 * TILE + 5, 4 * TILE - 14, 14);
  pixelRect(ctx, '#725e49', 10 * TILE + 7, 14 * TILE + 19, 4 * TILE - 14, 4);
  drawText(ctx, 'ҮҮД', 12 * TILE, 14.5 * TILE, '#fff3d4', 9);

  if (floor === 0) {
    drawWall(ctx, 2 * TILE, 2 * TILE, 4 * TILE, 16, '#6d6080');
    for (let shelf = 0; shelf < 4; shelf += 1) {
      pixelRect(ctx, ['#db9862', '#7b9b70', '#e3c46e'][shelf % 3], 2 * TILE + 8 + shelf * 23, 2 * TILE + 6, 12, 5);
      pixelRect(ctx, ['#688aad', '#b86d67', '#7f9d6f'][shelf % 3], 2 * TILE + 8 + shelf * 23, 2 * TILE + 15, 12, 5);
    }
    drawText(ctx, 'НОМЫН САН', 4 * TILE, 4.3 * TILE, '#f8edda', 9);
    drawWall(ctx, 2 * TILE, 11 * TILE, 4 * TILE, 15, '#805d55');
    pixelRect(ctx, '#b88455', 3 * TILE, 12 * TILE, 2 * TILE, 22);
    pixelRect(ctx, '#f0d47a', 3 * TILE + 5, 12 * TILE + 5, 10, 7);
    drawText(ctx, 'УРЛАН', 4 * TILE, 13.8 * TILE, '#fff0d4', 9);
    drawWall(ctx, 16 * TILE, 11 * TILE, 6 * TILE, 15, '#816448');
    for (const x of [17, 20]) {
      pixelRect(ctx, '#a97a4e', x * TILE, 12 * TILE, 2 * TILE, 15);
      pixelRect(ctx, '#f3e5c7', x * TILE + 5, 12 * TILE + 4, 8, 7);
    }
    drawText(ctx, 'ХООЛНЫ ӨРӨӨ', 19 * TILE, 13.8 * TILE, '#fff0d4', 9);
  } else {
    drawWall(ctx, 2 * TILE, 2 * TILE, 4 * TILE, 16, '#887957');
    for (let shelf = 0; shelf < 4; shelf += 1) pixelRect(ctx, shelf % 2 ? '#d9a367' : '#6f9c84', 2 * TILE + 7 + shelf * 23, 2 * TILE + 10, 12, 9);
    drawText(ctx, 'НОМЫН САН', 4 * TILE, 4.3 * TILE, '#fff0d4', 9);
    for (const person of classmates) drawPixelPerson(ctx, person.x * TILE, person.y * TILE, person.clothes, person.hair, false, 0);
    pixelRect(ctx, '#b78455', 17 * TILE, 2.2 * TILE, 4 * TILE, 13);
    pixelRect(ctx, '#557b95', 17 * TILE, 2.2 * TILE + 13, 4 * TILE, 4);
    drawText(ctx, 'МЭДЭЭЛЛИЙН САМБАР', 19 * TILE, 4.3 * TILE, '#fff1db', 8);
  }

  pixelRect(ctx, '#fff6db', 10 * TILE + 5, 1 * TILE + 6, 4 * TILE - 10, 4);
  drawText(ctx, `${floor + 1}-Р ДАВХАР`, 12 * TILE, 1.3 * TILE, '#5b503f', 9);
}

function drawDesk(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const px = x * TILE;
  const py = y * TILE;
  pixelRect(ctx, '#624734', px - 18, py - 5, 36, 22);
  pixelRect(ctx, palette.wood, px - 18, py - 11, 36, 19);
  pixelRect(ctx, palette.woodLight, px - 15, py - 9, 30, 5);
  pixelRect(ctx, '#e5dfc6', px + 2, py - 6, 7, 8);
  pixelRect(ctx, '#536d87', px - 9, py - 5, 3, 7);
  pixelRect(ctx, palette.woodDark, px - 14, py + 11, 4, 12);
  pixelRect(ctx, palette.woodDark, px + 10, py + 11, 4, 12);
  pixelRect(ctx, '#28354a', px - 14, py + 21, 6, 3);
  pixelRect(ctx, '#28354a', px + 8, py + 21, 6, 3);
}

function drawClassroom(ctx: CanvasRenderingContext2D) {
  for (let x = 0; x < WORLD_WIDTH; x += TILE) {
    pixelRect(ctx, '#b8a183', x, 0, TILE, 6);
    pixelRect(ctx, '#e4d4b8', x + 4, 6, TILE - 8, 3);
  }
  drawWall(ctx, TILE, TILE, WORLD_WIDTH - 2 * TILE, 10);
  drawWall(ctx, TILE, TILE, 10, WORLD_HEIGHT - 2 * TILE);
  drawWall(ctx, WORLD_WIDTH - 2 * TILE - 10, TILE, 10, WORLD_HEIGHT - 2 * TILE);
  drawWall(ctx, TILE, WORLD_HEIGHT - TILE - 8, 9 * TILE, 8);
  drawWall(ctx, 14 * TILE, WORLD_HEIGHT - TILE - 8, 8 * TILE, 8);

  pixelRect(ctx, '#536b55', 8 * TILE, TILE + 7, 8 * TILE, 2 * TILE - 8);
  pixelRect(ctx, '#283e3b', 8 * TILE - 5, TILE + 2, 8 * TILE + 10, 5);
  pixelRect(ctx, '#d6a86a', 8 * TILE - 5, 3 * TILE - 5, 8 * TILE + 10, 5);
  drawText(ctx, 'ӨНӨӨДРИЙН ХИЧЭЭЛ', 12 * TILE, 1.65 * TILE, '#f3e8c8', 11);
  drawText(ctx, 'МЭДЛЭГ · БҮТЭЭЛЧ СЭТГЭЛГЭЭ', 12 * TILE, 2.35 * TILE, '#f3e8c8', 8);

  pixelRect(ctx, '#b47e50', 9 * TILE, 3 * TILE, 6 * TILE, 20);
  pixelRect(ctx, '#78543d', 9 * TILE + 5, 3 * TILE + 20, 6 * TILE - 10, 5);
  pixelRect(ctx, '#f1e0bb', 10 * TILE, 3 * TILE + 4, 12, 8);
  pixelRect(ctx, '#718baa', 13 * TILE, 3 * TILE + 4, 12, 8);

  pixelRect(ctx, '#b58a78', 7 * TILE, 7 * TILE, 10 * TILE, 3 * TILE);
  pixelRect(ctx, '#c29c88', 7 * TILE + 5, 7 * TILE + 5, 10 * TILE - 10, 3 * TILE - 10);
  pixelRect(ctx, '#eee0c2', 7 * TILE + 12, 7 * TILE + 12, 10 * TILE - 24, 3 * TILE - 24);
  for (const desk of deskPositions) drawDesk(ctx, desk.x, desk.y);
  for (const student of seatedStudents) drawPixelPerson(ctx, student.x * TILE, student.y * TILE, student.clothes, student.hair, false, 0);

  pixelRect(ctx, '#7b5c42', 11 * TILE - 28, 2.75 * TILE, 56, 8);
  pixelRect(ctx, '#bf935c', 11 * TILE - 26, 2.75 * TILE - 7, 52, 8);
  drawPixelPerson(ctx, 11 * TILE, 2.15 * TILE, palette.teacher, '#51414b', true, 0);

  pixelRect(ctx, '#f1e4c9', 10 * TILE, 15 * TILE - 8, 4 * TILE, 8);
  drawText(ctx, 'ГАРЦ', 12 * TILE, 15 * TILE - 4, '#685943', 8);
}

function drawPixelPerson(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  clothes: string,
  hair: string,
  teacher: boolean,
  frame: number,
  direction: Direction = 'down',
  selected = false,
) {
  const bob = selected && frame % 1 > 0.5 ? 2 : 0;
  pixelRect(ctx, `${palette.shadow}55`, x - 11, y + 13, 22, 6);
  pixelRect(ctx, '#222e3d', x - 8, y + 10 + bob, 6, 5);
  pixelRect(ctx, '#222e3d', x + 2, y + 10 + bob, 6, 5);
  pixelRect(ctx, '#e1c47f', x - 9, y + 13 + bob, 8, 3);
  pixelRect(ctx, '#e1c47f', x + 1, y + 13 + bob, 8, 3);
  pixelRect(ctx, '#314967', x - 10, y - 1 + bob, 20, 13);
  pixelRect(ctx, clothes, x - 9, y - 2 + bob, 18, 12);
  pixelRect(ctx, teacher ? '#e5bf72' : '#f0d49a', x - 2, y + bob, 4, 8);
  pixelRect(ctx, palette.skin, x - 8, y - 16 + bob, 16, 15);
  pixelRect(ctx, hair, x - 9, y - 19 + bob, 18, 8);
  pixelRect(ctx, hair, x - 11, y - 15 + bob, 4, 8);
  pixelRect(ctx, hair, x + 7, y - 15 + bob, 4, 8);
  if (direction !== 'up') {
    pixelRect(ctx, '#263449', x - 4, y - 10 + bob, 2, 3);
    pixelRect(ctx, '#263449', x + 2, y - 10 + bob, 2, 3);
  } else {
    pixelRect(ctx, hair, x - 8, y - 11 + bob, 16, 8);
  }
  if (teacher) {
    pixelRect(ctx, '#f0d49a', x - 10, y - 22 + bob, 20, 4);
    pixelRect(ctx, palette.accent, x - 9, y - 25 + bob, 18, 4);
  }
  if (selected) {
    pixelRect(ctx, '#f1c96e', x - 2, y - 28, 4, 4);
    pixelRect(ctx, '#f1c96e', x - 7, y - 24, 4, 4);
    pixelRect(ctx, '#f1c96e', x + 3, y - 24, 4, 4);
  }
}

function drawSchool(ctx: CanvasRenderingContext2D, room: Room, floor: number, targetFloor: number, position: Position, direction: Direction, frame: number, settings: Settings, avatarStyle: { clothes: string; hair: string }) {
  const contrast = settings.highContrast;
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  drawTileFloor(ctx, room, floor, targetFloor, contrast);
  if (settings.showGrid) {
    ctx.strokeStyle = contrast ? '#28364b80' : '#66584425';
    ctx.lineWidth = 1;
    for (let x = 0; x <= WORLD_WIDTH; x += TILE) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, WORLD_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += TILE) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(WORLD_WIDTH, y + 0.5);
      ctx.stroke();
    }
  }

  if (room === 'school' && floor > 0) {
    for (const person of classmates) {
      drawPixelPerson(ctx, person.x * TILE, person.y * TILE, person.clothes, person.hair, false, frame, 'down');
    }
  }
  if (room === 'classroom') {
    drawPixelPerson(ctx, 11 * TILE, 2.15 * TILE, palette.teacher, '#51414b', true, frame, 'down');
  }
  drawPixelPerson(
    ctx,
    position.x * TILE,
    position.y * TILE,
    avatarStyle.clothes,
    avatarStyle.hair,
    false,
    settings.reducedMotion ? 0 : frame,
    direction,
    true,
  );
}

export default function SchoolWorld({ avatar, className }: Props) {
  const targetFloor = classFloor(className);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const positionRef = useRef<Position>({ x: 12, y: 14.2 });
  const directionRef = useRef<Direction>('up');
  const pressedKeys = useRef(new Set<Direction>());
  const [room, setRoom] = useState<Room>('school');
  const [floor, setFloor] = useState(0);
  const [notice, setNotice] = useState('Орох хаалгаар орж, коридороор явна уу.');
  const [settings, setSettings] = useState(initialSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paused, setPaused] = useState(false);

  const moveDirection = useCallback((direction: Direction, pressed: boolean) => {
    if (pressed) {
      pressedKeys.current.add(direction);
      directionRef.current = direction;
    } else {
      pressedKeys.current.delete(direction);
    }
  }, []);

  const interact = useCallback(() => {
    const current = positionRef.current;
    if (room === 'classroom') {
      if (current.y > 13.45) {
        positionRef.current = { x: 12, y: 6.4 };
        setRoom('school');
        setNotice('Коридорт буцаж ирлээ. Сургуулийн байрны газрын зургийг үргэлжлүүлэн судлаарай.');
      } else if (Math.hypot(current.x - 11, current.y - 2.1) < 1.8) {
        setNotice('Багш: Сайн уу! Самбарын сэдэвтэй танилцаад даалгавраа эхлүүлээрэй.');
      } else if (deskPositions.some((desk) => Math.hypot(current.x - desk.x, current.y - desk.y) < 1.05)) {
        setNotice('Ширээний дэвтэр: хичээлийн даалгавруудаа Даалгавар цэснээс сонгоорой.');
      } else {
        setNotice('Багш эсвэл ширээнд ойртон E дарж харилцаарай.');
      }
      return;
    }

    if (Math.hypot(current.x - 3, current.y - 8) < 1.55) {
      const nextFloor = directionRef.current === 'down' ? Math.max(0, floor - 1) : Math.min(3, floor + 1);
      if (nextFloor === floor) {
        setNotice(floor === 0 ? 'Энэ бол доод давхар. Шатаар дээш гарахын тулд W эсвэл ↑ чиглүүлээд E дарна уу.' : 'Барилгын дээд давхарт байна.');
        return;
      }
      setFloor(nextFloor);
      positionRef.current = { x: 4.4, y: 8 };
      setNotice(nextFloor === targetFloor
        ? `${nextFloor}-р давхарт ирлээ. ${className} ангийн үүд рүү коридороор явна уу.`
        : `Шатаар ${nextFloor}-р давхарт гарлаа. ${className} анги ${targetFloor}-р давхарт байна.`);
      return;
    }

    if (Math.hypot(current.x - 19.5, current.y - 5.7) < 1.65) {
      if (floor !== targetFloor) {
        setNotice(`${className} анги ${targetFloor}-р давхарт байна. Шат ашиглан зөв давхартаа очно уу.`);
        return;
      }
      positionRef.current = { x: 12, y: 14.15 };
      setRoom('classroom');
      setNotice(`${className} ангид тавтай морил. Сурагчид болон тавилга нэвтрэхгүй.`);
      return;
    }

    if (floor === 0 && current.y > 13.2) {
      setNotice('Сургуулийн үүд · Коридороор өөрийн анги болон шат руу яваарай.');
      return;
    }
    setNotice('Хаалга эсвэл шатанд ойртож E дарна уу.');
  }, [className, floor, room, targetFloor]);

  useEffect(() => {
    function onBlur() {
      pressedKeys.current.clear();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
      const direction = keyDirections[event.key];
      if (direction) {
        event.preventDefault();
        if (!paused && !settingsOpen) moveDirection(direction, true);
      } else if ((event.key === 'e' || event.key === 'E') && !event.repeat && !paused && !settingsOpen) {
        event.preventDefault();
        interact();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        if (settingsOpen) setSettingsOpen(false);
        else setPaused((value) => !value);
      }
    }
    function onKeyUp(event: KeyboardEvent) {
      const direction = keyDirections[event.key];
      if (direction) moveDirection(direction, false);
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [interact, moveDirection, paused, settingsOpen]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const context: CanvasRenderingContext2D = ctx;
    let frameId = 0;
    let lastTime = 0;
    let elapsed = 0;
    const avatarStyle = avatarColors[avatar] ?? avatarColors['🦊'];

    function render(time: number) {
      const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.04) : 0;
      lastTime = time;
      if (!paused && !settingsOpen) {
        let dx = (pressedKeys.current.has('right') ? 1 : 0) - (pressedKeys.current.has('left') ? 1 : 0);
        let dy = (pressedKeys.current.has('down') ? 1 : 0) - (pressedKeys.current.has('up') ? 1 : 0);
        const magnitude = Math.hypot(dx, dy);
        if (magnitude > 0) {
          dx /= magnitude;
          dy /= magnitude;
          const current = positionRef.current;
          const distance = settings.movementSpeed * delta;
          const nextX = { x: current.x + dx * distance, y: current.y };
          if (!isBlocked(nextX, room, floor, targetFloor)) current.x = nextX.x;
          const nextY = { x: current.x, y: current.y + dy * distance };
          if (!isBlocked(nextY, room, floor, targetFloor)) current.y = nextY.y;
          elapsed += delta;
        }
      }

      context.imageSmoothingEnabled = false;
      drawSchool(context, room, floor, targetFloor, positionRef.current, directionRef.current, elapsed * 5, settings, avatarStyle);
      frameId = requestAnimationFrame(render);
    }

    frameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameId);
  }, [avatar, floor, paused, room, settings, settingsOpen, targetFloor]);

  const floorName = floor === 0 ? 'Үүдний давхар' : `${floor}-р давхар`;
  const avatarStyle = avatarColors[avatar] ?? avatarColors['🦊'];

  return (
    <section className="world-section pixel-game">
      <div className="world-heading">
        <div>
          <span className="step-label">OCTOLAND · СУРГУУЛИЙН ЕРТӨНЦ</span>
          <h2>{room === 'school' ? `Коридор · ${floorName}` : `${className} анги`}</h2>
        </div>
        <div className="pixel-game-toolbar">
          <span className="pixel-floor-badge">🏫 {className} · {floorName}</span>
          <button type="button" className="pixel-icon-button" aria-expanded={settingsOpen} onClick={() => setSettingsOpen((value) => !value)}>⚙ Тохиргоо</button>
          <button type="button" className="pixel-icon-button" aria-label={paused ? 'Үргэлжлүүлэх' : 'Тоглоом түр зогсоох'} onClick={() => setPaused((value) => !value)}>{paused ? '▶ Үргэлжлүүлэх' : 'Ⅱ Түр зогсоох'}</button>
        </div>
      </div>
      <div className={`pixel-game-stage ${settings.highContrast ? 'pixel-game-stage--contrast' : ''}`}>
        <canvas
          ref={canvasRef}
          className="pixel-game-canvas"
          width={WORLD_WIDTH}
          height={WORLD_HEIGHT}
          aria-label={`${className} анги байрлах сургуулийн pixel-art тоглоомын талбар`}
          role="img"
        />
        <div className="pixel-location-tag"><i />{room === 'school' ? `${floorName} · Коридор` : `${className} анги`}</div>
        <div className="pixel-quest-tag"><span>ӨНӨӨДРИЙН ЗОРИЛГО</span><strong>{room === 'school' ? `${className} ангидаа хүрэх` : 'Багштай уулзах'}</strong></div>
        <div className="pixel-game-notice" role="status">{notice}</div>
        <div className="pixel-game-controls" aria-label="Дүрийн удирдлага">
          <div className="pixel-direction-pad">
            {(['up', 'left', 'down', 'right'] as const).map((direction) => (
              <button
                type="button"
                key={direction}
                className={`pixel-direction pixel-direction--${direction}`}
                aria-label={{ up: 'Урагш алхах', left: 'Зүүн тийш алхах', down: 'Хойш алхах', right: 'Баруун тийш алхах' }[direction]}
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  moveDirection(direction, true);
                }}
                onPointerUp={() => moveDirection(direction, false)}
                onPointerCancel={() => moveDirection(direction, false)}
                onLostPointerCapture={() => moveDirection(direction, false)}
              >
                {{ up: '▲', left: '◀', down: '▼', right: '▶' }[direction]}
              </button>
            ))}
          </div>
          <button type="button" className="pixel-interact-button" onClick={interact}>E · Харилцах</button>
        </div>
        <div className="pixel-player-card"><span className="pixel-player-avatar" style={{ backgroundColor: avatarStyle.clothes }}>{avatar}</span><span><strong>Тоглогч</strong><small>{className} анги</small></span></div>
        {settingsOpen && (
          <section className="pixel-settings" aria-label="Тоглоомын тохиргоо">
            <header><strong>Тоглоомын тохиргоо</strong><button type="button" aria-label="Тохиргоо хаах" onClick={() => setSettingsOpen(false)}>×</button></header>
            <label><input type="checkbox" checked={settings.highContrast} onChange={(event) => setSettings((current) => ({ ...current, highContrast: event.target.checked }))} /> Өндөр ялгарал</label>
            <label><input type="checkbox" checked={settings.showGrid} onChange={(event) => setSettings((current) => ({ ...current, showGrid: event.target.checked }))} /> Pixel тор харуулах</label>
            <label><input type="checkbox" checked={settings.reducedMotion} onChange={(event) => setSettings((current) => ({ ...current, reducedMotion: event.target.checked }))} /> Хөдөлгөөний эффектийг багасгах</label>
            <label className="pixel-speed-setting" htmlFor="pixel-speed">Алхалтын хурд
              <select id="pixel-speed" value={settings.movementSpeed} onChange={(event) => setSettings((current) => ({ ...current, movementSpeed: Number(event.target.value) }))}>
                <option value={2.2}>Тайван</option><option value={3.2}>Ердийн</option><option value={4.5}>Хурдан</option>
              </select>
            </label>
          </section>
        )}
        {paused && <div className="pixel-pause-overlay"><div><span>Ⅱ</span><strong>Түр зогслоо</strong><small>ESC дарж үргэлжлүүлнэ</small><button type="button" onClick={() => setPaused(false)}>Үргэлжлүүлэх</button></div></div>}
      </div>
      <div className="pixel-game-footer">
        <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> эсвэл <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> Хөдлөх</span>
        <span><kbd>E</kbd> Хаалга / шат</span>
        <span><kbd>ESC</kbd> Түр зогсоох</span>
      </div>
    </section>
  );
}
