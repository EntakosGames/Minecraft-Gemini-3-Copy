
import * as THREE from 'three';

export const generateTextures = () => {
  const createCanvas = (size = 64) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    return { canvas, ctx };
  };

  const createNoise = (ctx: CanvasRenderingContext2D, size: number, color: string, noiseAlpha = 0.1) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < size * size * 2; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * noiseAlpha})`;
      ctx.fillRect(x, y, 2, 2);
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * noiseAlpha})`;
      ctx.fillRect(x, y, 2, 2);
    }
  };

  const textureLoader = new THREE.TextureLoader();
  const createMaterial = (imgData: string) => {
    const tex = textureLoader.load(imgData);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: tex });
  };

  const materials: Record<string, THREE.Material | THREE.Material[]> = {};
  const images: Record<string, string | string[]> = {};

  // --- BASIC BLOCKS ---

  // Dirt
  const { canvas: dirtC, ctx: dirtCtx } = createCanvas();
  createNoise(dirtCtx, 64, '#5d4037', 0.15);
  const dirtData = dirtC.toDataURL();
  materials.dirt = createMaterial(dirtData);
  images.dirt = dirtData;

  // Stone
  const { canvas: stoneC, ctx: stoneCtx } = createCanvas();
  createNoise(stoneCtx, 64, '#757575', 0.1);
  const stoneData = stoneC.toDataURL();
  materials.stone = createMaterial(stoneData);
  images.stone = stoneData;

  // Bedrock
  const { canvas: bedC, ctx: bedCtx } = createCanvas();
  createNoise(bedCtx, 64, '#212121', 0.3); // Very dark base
  // High contrast noise
  for(let i=0; i<40; i++) {
      bedCtx.fillStyle = Math.random() > 0.5 ? '#000000' : '#424242';
      const s = Math.random() * 10 + 5;
      bedCtx.fillRect(Math.random()*64, Math.random()*64, s, s);
  }
  const bedData = bedC.toDataURL();
  materials.bedrock = createMaterial(bedData);
  images.bedrock = bedData;

  // Cobblestone
  const { canvas: cobbleC, ctx: cobbleCtx } = createCanvas();
  createNoise(cobbleCtx, 64, '#616161', 0.1);
  cobbleCtx.fillStyle = '#424242'; // Darker lines
  cobbleCtx.lineWidth = 2;
  for(let i=0; i<10; i++) {
      const x = Math.random() * 50;
      const y = Math.random() * 50;
      cobbleCtx.strokeRect(x, y, 15, 15);
  }
  const cobbleData = cobbleC.toDataURL();
  materials.cobblestone = createMaterial(cobbleData);
  images.cobblestone = cobbleData;

  // Grass
  const { canvas: grassTopC, ctx: grassTopCtx } = createCanvas();
  createNoise(grassTopCtx, 64, '#4caf50', 0.1);
  for(let i=0; i<50; i++) {
      grassTopCtx.fillStyle = '#2e7d32';
      grassTopCtx.fillRect(Math.random() * 64, Math.random() * 64, 2, 4);
  }
  const grassTopData = grassTopC.toDataURL();

  const { canvas: grassSideC, ctx: grassSideCtx } = createCanvas();
  grassSideCtx.drawImage(dirtC, 0, 0);
  grassSideCtx.fillStyle = '#4caf50';
  grassSideCtx.fillRect(0, 0, 64, 20);
  for(let i=0; i<64; i+=4) {
      grassSideCtx.fillRect(i, 20, 4, Math.random() * 8);
  }
  const grassSideData = grassSideC.toDataURL();

  materials.grass = [
    createMaterial(grassSideData), // px
    createMaterial(grassSideData), // nx
    createMaterial(grassTopData),  // py
    createMaterial(dirtData),      // ny
    createMaterial(grassSideData), // pz
    createMaterial(grassSideData), // nz
  ];
  images.grass = [grassSideData, grassSideData, grassTopData, dirtData, grassSideData, grassSideData];

  // Sand
  const { canvas: sandC, ctx: sandCtx } = createCanvas();
  createNoise(sandCtx, 64, '#e1c699', 0.15);
  const sandData = sandC.toDataURL();
  materials.sand = createMaterial(sandData);
  images.sand = sandData;

  // Snow
  const { canvas: snowC, ctx: snowCtx } = createCanvas();
  createNoise(snowCtx, 64, '#ffffff', 0.05);
  const snowData = snowC.toDataURL();
  materials.snow = createMaterial(snowData);
  images.snow = snowData;

  // Wood (Oak)
  const { canvas: woodC, ctx: woodCtx } = createCanvas();
  woodCtx.fillStyle = '#a1887f';
  woodCtx.fillRect(0, 0, 64, 64);
  woodCtx.strokeStyle = '#5d4037';
  woodCtx.lineWidth = 2;
  woodCtx.strokeRect(0,0,64,64);
  const woodData = woodC.toDataURL();
  materials.wood = createMaterial(woodData);
  images.wood = woodData;

  // Plank
  const { canvas: plankC, ctx: plankCtx } = createCanvas();
  createNoise(plankCtx, 64, '#ccb98d', 0.1);
  plankCtx.fillStyle = 'rgba(0,0,0,0.1)';
  plankCtx.fillRect(0, 15, 64, 2);
  plankCtx.fillRect(0, 31, 64, 2);
  plankCtx.fillRect(0, 47, 64, 2);
  const plankData = plankC.toDataURL();
  materials.plank = createMaterial(plankData);
  images.plank = plankData;

  // Crafting Table
  const { canvas: ctSideC, ctx: ctSideCtx } = createCanvas();
  ctSideCtx.drawImage(plankC, 0, 0);
  ctSideCtx.fillStyle = '#3e2723';
  ctSideCtx.fillRect(16, 20, 32, 24); 
  ctSideCtx.fillStyle = '#8d6e63';
  ctSideCtx.fillRect(20, 24, 24, 16);
  const ctSideData = ctSideC.toDataURL();

  const { canvas: ctTopC, ctx: ctTopCtx } = createCanvas();
  ctTopCtx.drawImage(plankC, 0, 0);
  ctTopCtx.strokeStyle = '#3e2723';
  ctTopCtx.lineWidth = 3;
  ctTopCtx.strokeRect(0,0,64,64);
  ctTopCtx.beginPath();
  ctTopCtx.moveTo(21, 0); ctTopCtx.lineTo(21, 64);
  ctTopCtx.moveTo(42, 0); ctTopCtx.lineTo(42, 64);
  ctTopCtx.moveTo(0, 21); ctTopCtx.lineTo(64, 21);
  ctTopCtx.moveTo(0, 42); ctTopCtx.lineTo(64, 42);
  ctTopCtx.stroke();
  const ctTopData = ctTopC.toDataURL();

  materials.crafting_table = [
      createMaterial(ctSideData), createMaterial(ctSideData),
      createMaterial(ctTopData), createMaterial(plankData),
      createMaterial(ctSideData), createMaterial(ctSideData),
  ];
  images.crafting_table = [ctSideData, ctSideData, ctTopData, plankData, ctSideData, ctSideData];

  // Brick
  const { canvas: brickC, ctx: brickCtx } = createCanvas();
  brickCtx.fillStyle = '#8d6e63';
  brickCtx.fillRect(0,0,64,64);
  brickCtx.fillStyle = '#5d4037'; // mortar
  brickCtx.fillRect(0, 15, 64, 2);
  brickCtx.fillRect(0, 31, 64, 2);
  brickCtx.fillRect(0, 47, 64, 2);
  brickCtx.fillRect(30, 0, 2, 15);
  brickCtx.fillRect(10, 15, 2, 16);
  brickCtx.fillRect(40, 31, 2, 16);
  const brickData = brickC.toDataURL();
  materials.brick = createMaterial(brickData);
  images.brick = brickData;

  // Cactus
  const { canvas: cactusSideC, ctx: cactusSideCtx } = createCanvas();
  createNoise(cactusSideCtx, 64, '#43a047', 0.1);
  cactusSideCtx.fillStyle = '#1b5e20';
  for(let i=8; i<64; i+=16) cactusSideCtx.fillRect(i, 0, 4, 64);
  cactusSideCtx.fillStyle = '#000000';
  for(let i=0; i<20; i++) cactusSideCtx.fillRect(Math.random()*64, Math.random()*64, 2, 2);
  const cactusSideData = cactusSideC.toDataURL();

  const { canvas: cactusTopC, ctx: cactusTopCtx } = createCanvas();
  createNoise(cactusTopCtx, 64, '#43a047', 0.1);
  const cactusTopData = cactusTopC.toDataURL();

  materials.cactus = [
    createMaterial(cactusSideData), createMaterial(cactusSideData),
    createMaterial(cactusTopData), createMaterial(cactusTopData),
    createMaterial(cactusSideData), createMaterial(cactusSideData),
  ];
  images.cactus = [cactusSideData, cactusSideData, cactusTopData, cactusTopData, cactusSideData, cactusSideData];

  // Log
  const { canvas: logSideC, ctx: logSideCtx } = createCanvas();
  createNoise(logSideCtx, 64, '#4e342e', 0.2);
  logSideCtx.fillStyle = '#3e2723';
  for(let i=0; i<8; i++) logSideCtx.fillRect(Math.random() * 64, 0, 4, 64);
  const logSideData = logSideC.toDataURL();

  const { canvas: logTopC, ctx: logTopCtx } = createCanvas();
  createNoise(logTopCtx, 64, '#8d6e63', 0.1);
  logTopCtx.strokeStyle = '#4e342e';
  logTopCtx.lineWidth = 2;
  for(let i=6; i<30; i+=5) {
      logTopCtx.beginPath();
      logTopCtx.arc(32, 32, i, 0, Math.PI*2);
      logTopCtx.stroke();
  }
  const logTopData = logTopC.toDataURL();

  materials.log = [
    createMaterial(logSideData), createMaterial(logSideData),
    createMaterial(logTopData), createMaterial(logTopData),
    createMaterial(logSideData), createMaterial(logSideData),
  ];
  images.log = [logSideData, logSideData, logTopData, logTopData, logSideData, logSideData];

  // Leaves (FIXED: Opaque + AlphaTest)
  const { canvas: leafC, ctx: leafCtx } = createCanvas();
  leafCtx.clearRect(0,0,64,64); // Start transparent
  // Draw OPAQUE leaf blobs
  for(let i=0; i<60; i++) {
     leafCtx.fillStyle = Math.random() > 0.5 ? '#1b5e20' : '#4caf50'; // Opaque green shades
     const s = 6 + Math.random() * 8;
     leafCtx.fillRect(Math.random()*(64-s), Math.random()*(64-s), s, s);
  }
  const leafData = leafC.toDataURL();
  const leafMat = createMaterial(leafData) as THREE.MeshStandardMaterial;
  leafMat.transparent = false; // Disable transparency sorting (use Z-buffer)
  leafMat.alphaTest = 0.5;     // Discard transparent pixels (Cutout)
  leafMat.side = THREE.DoubleSide; 
  materials.leaves = leafMat;
  images.leaves = leafData;

  // Water & Glass
  const { canvas: waterC, ctx: waterCtx } = createCanvas();
  waterCtx.fillStyle = 'rgba(33, 150, 243, 0.6)';
  waterCtx.fillRect(0,0,64,64);
  const waterData = waterC.toDataURL();
  const waterMat = createMaterial(waterData);
  waterMat.transparent = true;
  waterMat.opacity = 0.6;
  materials.water = waterMat;
  images.water = waterData;

  const { canvas: glassC, ctx: glassCtx } = createCanvas();
  glassCtx.fillStyle = 'rgba(200, 240, 255, 0.3)';
  glassCtx.fillRect(0, 0, 64, 64);
  glassCtx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  glassCtx.lineWidth = 3;
  glassCtx.strokeRect(0, 0, 64, 64);
  const glassData = glassC.toDataURL();
  const glassMat = createMaterial(glassData);
  glassMat.transparent = true;
  glassMat.opacity = 0.5;
  materials.glass = glassMat;
  images.glass = glassData;

  // --- NEW BLOCKS & ITEMS ---

  // Ores Generator Helper
  const createOre = (color: string) => {
      const { canvas, ctx } = createCanvas();
      ctx.drawImage(stoneC, 0, 0); // Base Stone
      ctx.fillStyle = color;
      // Draw random ore chunks
      for(let i=0; i<8; i++) {
          const s = 6 + Math.random() * 8;
          ctx.fillRect(Math.random()*(64-s), Math.random()*(64-s), s, s);
      }
      return canvas.toDataURL();
  };

  const coalOreData = createOre('#212121');
  materials.coal_ore = createMaterial(coalOreData);
  images.coal_ore = coalOreData;

  const ironOreData = createOre('#d7ccc8');
  materials.iron_ore = createMaterial(ironOreData);
  images.iron_ore = ironOreData;

  const goldOreData = createOre('#ffeb3b');
  materials.gold_ore = createMaterial(goldOreData);
  images.gold_ore = goldOreData;

  // Diamond Ore
  const diaData = createOre('#00e5ff');
  materials.diamond = createMaterial(diaData);
  images.diamond = diaData;

  // Furnace
  const { canvas: furFrontC, ctx: furFrontCtx } = createCanvas();
  furFrontCtx.drawImage(stoneC, 0, 0); // Base Stone
  furFrontCtx.fillStyle = '#212121';
  furFrontCtx.fillRect(10, 10, 44, 44); // Opening
  furFrontCtx.fillStyle = '#424242';
  furFrontCtx.fillRect(14, 14, 36, 36); // Inner
  const furFrontData = furFrontC.toDataURL();
  
  const { canvas: furTopC, ctx: furTopCtx } = createCanvas();
  furTopCtx.drawImage(stoneC, 0, 0);
  furTopCtx.fillStyle = '#424242';
  furTopCtx.fillRect(4, 4, 56, 56); // Top hatch look
  const furTopData = furTopC.toDataURL();

  materials.furnace = [
      createMaterial(stoneData), createMaterial(stoneData),
      createMaterial(furTopData), createMaterial(stoneData),
      createMaterial(furFrontData), createMaterial(stoneData),
  ];
  images.furnace = [stoneData, stoneData, furTopData, stoneData, furFrontData, stoneData];

  // --- ITEMS (ICONS) ---
  const createIcon = (drawFn: (ctx: CanvasRenderingContext2D) => void) => {
      const { canvas, ctx } = createCanvas();
      // Transparent BG
      drawFn(ctx);
      return canvas.toDataURL();
  };

  // Stick
  const stickData = createIcon((ctx) => {
      ctx.strokeStyle = '#5d4037';
      ctx.lineWidth = 6;
      ctx.moveTo(10, 54);
      ctx.lineTo(54, 10);
      ctx.stroke();
  });
  materials.stick = createMaterial(stickData);
  images.stick = stickData;

  // Coal Item
  const coalData = createIcon((ctx) => {
    ctx.fillStyle = '#212121';
    ctx.beginPath();
    ctx.arc(32, 32, 16, 0, Math.PI*2);
    ctx.fill();
  });
  materials.coal = createMaterial(coalData);
  images.coal = coalData;

  // Ingots
  const createIngot = (color: string) => createIcon((ctx) => {
      ctx.fillStyle = color;
      ctx.fillRect(14, 24, 36, 16);
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.strokeRect(14, 24, 36, 16);
  });
  const ironIngotData = createIngot('#eeeeee');
  materials.iron_ingot = createMaterial(ironIngotData);
  images.iron_ingot = ironIngotData;
  const goldIngotData = createIngot('#ffca28');
  materials.gold_ingot = createMaterial(goldIngotData);
  images.gold_ingot = goldIngotData;


  // Tools Helper
  const createTool = (headColor: string, type: 'pick' | 'sword' | 'shovel') => createIcon((ctx) => {
      // Stick handle
      ctx.strokeStyle = '#5d4037';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(15, 60); // Bottom left
      ctx.lineTo(type === 'sword' ? 40 : 50, type === 'sword' ? 35 : 25); // Mid point
      ctx.stroke();

      ctx.fillStyle = headColor;
      
      if (type === 'pick') {
          // Pickaxe Head (Curved top)
          ctx.beginPath();
          ctx.arc(45, 20, 20, Math.PI * 0.8, Math.PI * 2.2);
          ctx.lineWidth = 6;
          ctx.strokeStyle = headColor;
          ctx.stroke();
      } else if (type === 'sword') {
          // Sword Blade
          ctx.beginPath();
          ctx.moveTo(35, 40);
          ctx.lineTo(60, 15);
          ctx.lineWidth = 6;
          ctx.strokeStyle = headColor;
          ctx.stroke();
          // Crossguard
          ctx.beginPath();
          ctx.moveTo(25, 50);
          ctx.lineTo(45, 30);
          ctx.lineWidth = 4;
          ctx.stroke();
      } else if (type === 'shovel') {
          ctx.beginPath();
          ctx.ellipse(50, 20, 10, 12, Math.PI/4, 0, Math.PI*2);
          ctx.fill();
      }
  });

  const toolMats: any = { wood: '#a1887f', stone: '#9e9e9e', iron: '#eeeeee', gold: '#ffca28', diamond: '#00e5ff' };
  ['wood', 'stone', 'iron', 'gold', 'diamond'].forEach((mat) => {
      const color = toolMats[mat];
      ['pickaxe', 'sword', 'shovel'].forEach((tool) => {
          const key = `${mat}_${tool}`;
          const type = tool === 'pickaxe' ? 'pick' : tool === 'sword' ? 'sword' : 'shovel';
          const data = createTool(color, type as any);
          materials[key] = createMaterial(data);
          images[key] = data;
      });
  });

  // Torch
  const torchData = createIcon((ctx) => {
      ctx.strokeStyle = '#5d4037';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(32, 60); ctx.lineTo(32, 30); ctx.stroke();
      // Flame
      ctx.fillStyle = '#ff9800';
      ctx.beginPath(); ctx.arc(32, 25, 6, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#ffeb3b';
      ctx.beginPath(); ctx.arc(32, 25, 3, 0, Math.PI*2); ctx.fill();
  });
  materials.torch = createMaterial(torchData);
  images.torch = torchData;


  // --- MOBS (Existing) ---
  const { canvas: cowC, ctx: cowCtx } = createCanvas();
  createNoise(cowCtx, 64, '#3e2723', 0.05); // Dark brown base
  cowCtx.fillStyle = '#eeeeee'; // White patches
  for(let i=0; i<6; i++) {
      const x = Math.random()*50;
      const y = Math.random()*50;
      const w = 15 + Math.random()*20;
      cowCtx.fillRect(x,y,w,w);
  }
  const cowData = cowC.toDataURL();
  const cowMat = createMaterial(cowData);
  materials.cow_skin = cowMat;
  images.cow_skin = cowData;

  const { canvas: cowFaceC, ctx: cowFaceCtx } = createCanvas();
  cowFaceCtx.drawImage(cowC, 0, 0); // Base skin
  // Eyes
  cowFaceCtx.fillStyle = 'white'; cowFaceCtx.fillRect(2, 26, 20, 12); cowFaceCtx.fillRect(42, 26, 20, 12);
  cowFaceCtx.fillStyle = 'black'; cowFaceCtx.fillRect(8, 28, 8, 8); cowFaceCtx.fillRect(48, 28, 8, 8);
  // Nostrils
  cowFaceCtx.fillStyle = '#5d4037'; cowFaceCtx.fillRect(14, 44, 36, 16);
  cowFaceCtx.fillStyle = 'black'; cowFaceCtx.fillRect(18, 50, 6, 6); cowFaceCtx.fillRect(40, 50, 6, 6);
  const cowFaceData = cowFaceC.toDataURL();
  const cowFaceMat = createMaterial(cowFaceData);
  materials.cow_head = [cowMat, cowMat, cowMat, cowMat, cowFaceMat, cowMat];


  // Pig
  const { canvas: pigC, ctx: pigCtx } = createCanvas();
  createNoise(pigCtx, 64, '#f06292', 0.1); // Pink
  const pigData = pigC.toDataURL();
  const pigMat = createMaterial(pigData);
  materials.pig_skin = pigMat;
  images.pig_skin = pigData;
  const { canvas: pigFaceC, ctx: pigFaceCtx } = createCanvas();
  pigFaceCtx.drawImage(pigC, 0, 0);
  pigFaceCtx.fillStyle = 'white'; pigFaceCtx.fillRect(2, 26, 20, 12); pigFaceCtx.fillRect(42, 26, 20, 12);
  pigFaceCtx.fillStyle = 'black'; pigFaceCtx.fillRect(8, 28, 8, 8); pigFaceCtx.fillRect(48, 28, 8, 8);
  pigFaceCtx.fillStyle = '#ec407a'; pigFaceCtx.fillRect(20, 42, 24, 14);
  pigFaceCtx.fillStyle = '#880e4f'; pigFaceCtx.fillRect(24, 46, 6, 6); pigFaceCtx.fillRect(34, 46, 6, 6);
  const pigFaceData = pigFaceC.toDataURL();
  const pigFaceMat = createMaterial(pigFaceData);
  materials.pig_head = [pigMat, pigMat, pigMat, pigMat, pigFaceMat, pigMat];

  // Sheep
  const { canvas: sheepC, ctx: sheepCtx } = createCanvas();
  createNoise(sheepCtx, 64, '#e0e0e0', 0.2); 
  sheepCtx.fillStyle = '#f5f5f5'; for(let i=0; i<20; i++) sheepCtx.fillRect(Math.random()*60, Math.random()*60, 4, 4);
  const sheepData = sheepC.toDataURL();
  materials.sheep_skin = createMaterial(sheepData);
  images.sheep_skin = sheepData;
  const { canvas: sheepHeadC, ctx: sheepHeadCtx } = createCanvas();
  createNoise(sheepHeadCtx, 64, '#d7ccc8', 0.05); 
  const sheepHeadData = sheepHeadC.toDataURL();
  const sheepHeadMat = createMaterial(sheepHeadData);
  materials.sheep_head_base = sheepHeadMat;
  images.sheep_head = sheepHeadData;
  const { canvas: sheepFaceC, ctx: sheepFaceCtx } = createCanvas();
  sheepFaceCtx.drawImage(sheepHeadC, 0, 0);
  sheepFaceCtx.fillStyle = 'white'; sheepFaceCtx.fillRect(2, 26, 20, 12); sheepFaceCtx.fillRect(42, 26, 20, 12);
  sheepFaceCtx.fillStyle = 'black'; sheepFaceCtx.fillRect(8, 28, 8, 8); sheepFaceCtx.fillRect(48, 28, 8, 8);
  sheepFaceCtx.fillStyle = '#f48fb1'; sheepFaceCtx.fillRect(24, 48, 16, 8);
  const sheepFaceData = sheepFaceC.toDataURL();
  const sheepFaceMat = createMaterial(sheepFaceData);
  materials.sheep_head_full = [sheepHeadMat, sheepHeadMat, sheepHeadMat, sheepHeadMat, sheepFaceMat, sheepHeadMat];

  // Cracks
  const crackMaterials: THREE.Material[] = [];
  for (let i = 0; i < 10; i++) {
      const { canvas, ctx } = createCanvas(64);
      ctx.clearRect(0, 0, 64, 64);
      if (i > 0) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(0, 0, 0, 0.8)`;
          ctx.lineWidth = 4;
          const branches = Math.ceil(i * 1.5);
          for(let b=0; b<branches; b++) {
             let cx = 32;
             let cy = 32;
             ctx.moveTo(cx, cy);
             const angle = (b / branches) * Math.PI * 2 + Math.random();
             const len = 10 + Math.random() * 20;
             ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
          }
          ctx.stroke();
      }
      const tex = textureLoader.load(canvas.toDataURL());
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      const mat = new THREE.MeshBasicMaterial({ 
          map: tex, 
          transparent: true,
          depthTest: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1, 
          polygonOffsetUnits: -1
      });
      crackMaterials.push(mat);
  }
  materials.cracks = crackMaterials;

  return { materials, images };
};
