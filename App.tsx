
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { Sky, PointerLockControls } from '@react-three/drei';
import { nanoid } from 'nanoid';
import { Player } from './components/Player';
import { InstancedVoxels } from './components/InstancedVoxels';
import { SelectionHighlight } from './components/SelectionHighlight';
import { TextureType, Cube, Particle, WorldData, Drop, RenderData, InventoryState, Mob, MobType } from './types';
import { generateTextures } from './utils/textures';
import { noise } from './utils/noise';
import { raycastVoxel } from './utils/raycast';
import { Inventory } from './components/Inventory';
import { CraftingTableInterface } from './components/CraftingTableInterface';
import { Mobs } from './components/Mobs';
import * as THREE from 'three';

// --- Constants ---
const MAX_INTERACTION_DISTANCE = 6;
const PLACEMENT_COOLDOWN = 0.25;

const CHUNK_SIZE = 16;
const SECTION_HEIGHT = 16; // Reduced to 16 for granular vertical loading (Sub-chunks)
const RENDER_DISTANCE = 3; // Horizontal render distance
const VERTICAL_DISTANCE = 2; // Increased vertical range slightly since sections are smaller

// Static constant to avoid GC in render loop
const RAYCAST_IGNORE = ['water', 'torch'] as TextureType[];

const BLOCK_HARDNESS: Record<TextureType, number> = {
    'bedrock': Infinity, // Unbreakable
    'leaves': 0.2,
    'glass': 0.3,
    'dirt': 0.5,
    'grass': 0.6,
    'sand': 0.5,
    'snow': 0.3,
    'wood': 2.0,
    'plank': 2.0,
    'log': 2.0,
    'cactus': 0.4,
    'stone': 1.5,
    'brick': 2.0,
    'diamond': 3.0,
    'coal_ore': 1.5, 'iron_ore': 2.0, 'gold_ore': 2.5,
    'water': 0,
    'cobblestone': 2.0,
    'crafting_table': 2.5,
    'furnace': 3.5,
    'torch': 0.1,
    'cow_skin': 1, 'pig_skin': 1, 'sheep_skin': 1, 'sheep_head': 1,
    'stick': 0.1, 'coal': 0.1, 'iron_ingot': 0.1, 'gold_ingot': 0.1,
    'wood_pickaxe': 1, 'stone_pickaxe': 1, 'iron_pickaxe': 1, 'gold_pickaxe': 1, 'diamond_pickaxe': 1,
    'wood_sword': 1, 'stone_sword': 1, 'iron_sword': 1, 'gold_sword': 1, 'diamond_sword': 1,
    'wood_shovel': 1, 'stone_shovel': 1, 'iron_shovel': 1, 'gold_shovel': 1, 'diamond_shovel': 1,
    'furnace_front': 3.5, 'furnace_top': 3.5
};

// Blocks that don't occlude faces behind them
const TRANSPARENT_BLOCKS = new Set(['leaves', 'glass', 'water', 'cactus', 'torch']);

// Directions: px, nx, py, ny, pz, nz
const DIRS = [
    [1, 0, 0],  // 0: px
    [-1, 0, 0], // 1: nx
    [0, 1, 0],  // 2: py
    [0, -1, 0], // 3: ny
    [0, 0, 1],  // 4: pz
    [0, 0, -1]  // 5: nz
];

// Reusable vectors for internal logic
const _spawnPos = new THREE.Vector3();
const _dropDir = new THREE.Vector3();
const _minBox = new THREE.Vector3();
const _maxBox = new THREE.Vector3();
const _box = new THREE.Box3();

// --- Helper Functions ---
const getSectionKey = (cx: number, cy: number, cz: number) => `${cx},${cy},${cz}`;

const getSectionFromPos = (x: number, y: number, z: number) => ({
    cx: Math.floor(x / CHUNK_SIZE),
    cy: Math.floor(y / SECTION_HEIGHT),
    cz: Math.floor(z / CHUNK_SIZE)
});

const isFaceVisible = (nx: number, ny: number, nz: number, currentType: TextureType, worldData: WorldData) => {
    const key = `${nx},${ny},${nz}`;
    const nType = worldData[key];

    if (!nType) return true;
    if (TRANSPARENT_BLOCKS.has(currentType) && nType === currentType) return false;
    if (TRANSPARENT_BLOCKS.has(nType)) return true;
    return false;
};

// --- Render Components ---

const SkyFollower = ({ children }: { children?: React.ReactNode }) => {
    const { camera } = useThree();
    const ref = useRef<THREE.Group>(null);
    useFrame(() => {
        if (ref.current) {
            ref.current.position.copy(camera.position);
        }
    });
    return <group ref={ref}>{children}</group>;
};

const OptimizedStars = React.memo(({ time }: { time: number }) => {
    const ref = useRef<THREE.Points>(null);
    useFrame(() => {
        if(ref.current) {
            const sunHeight = Math.cos(time * Math.PI * 2);
            const opacity = Math.max(0, -sunHeight);
            if (Array.isArray(ref.current.material)) return;
            (ref.current.material as THREE.PointsMaterial).opacity = opacity;
        }
    });

  const points = useMemo(() => {
    const count = 1500; 
    const positions = new Float32Array(count * 3);
    for(let i=0; i<count; i++) {
        const r = 400; 
        const theta = 2 * Math.PI * Math.random();
        const phi = Math.acos(2 * Math.random() - 1);
        const x = r * Math.sin(phi) * Math.cos(theta);
        const y = r * Math.sin(phi) * Math.sin(theta);
        const z = r * Math.cos(phi);
        positions[i*3] = x;
        positions[i*3+1] = y;
        positions[i*3+2] = z;
    }
    return positions;
  }, []);

  return (
    <points ref={ref}>
        <bufferGeometry>
            <bufferAttribute attach="attributes-position" count={points.length / 3} array={points} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial size={1.5} sizeAttenuation={false} color="white" transparent opacity={0} fog={false} depthWrite={false} />
    </points>
  )
});

const ParticlesRenderer = ({ particles, setParticles }: { particles: Particle[], setParticles: React.Dispatch<React.SetStateAction<Particle[]>> }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  
  useFrame((state, delta) => {
    if (particles.length === 0) {
        if (meshRef.current) meshRef.current.count = 0;
        return;
    }

    const nextParticles: Particle[] = [];
    for(let i=0; i<particles.length; i++) {
        const p = particles[i];
        p.life -= delta;
        if (p.life > 0) {
            p.velocity[1] -= 15 * delta;
            p.pos[0] += p.velocity[0] * delta;
            p.pos[1] += p.velocity[1] * delta;
            p.pos[2] += p.velocity[2] * delta;
            nextParticles.push(p);
        }
    }

    if (nextParticles.length !== particles.length) {
        setParticles(nextParticles);
    }

    if (meshRef.current) {
        meshRef.current.count = nextParticles.length;
        const array = meshRef.current.instanceMatrix.array as Float32Array;
        for (let i = 0; i < nextParticles.length; i++) {
            const p = nextParticles[i];
            const scale = p.scale;
            const offset = i * 16;
            array[offset] = scale;    array[offset+1] = 0;    array[offset+2] = 0;    array[offset+3] = 0;
            array[offset+4] = 0;      array[offset+5] = scale;array[offset+6] = 0;    array[offset+7] = 0;
            array[offset+8] = 0;      array[offset+9] = 0;    array[offset+10]= scale;array[offset+11]= 0;
            array[offset+12]= p.pos[0];array[offset+13]=p.pos[1];array[offset+14]=p.pos[2];array[offset+15]=1;
        }
        meshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, 1000]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffffff" /> 
    </instancedMesh>
  );
};

const DropsRenderer = ({ drops, materials }: { drops: Drop[], materials: any }) => {
    const meshRef = useRef<THREE.Group>(null);
    useFrame((state) => {
        if (!meshRef.current) return;
        meshRef.current.children.forEach((child, i) => {
            child.rotation.y += 0.02;
        });
    });

    return (
        <group ref={meshRef}>
            {drops.map(drop => {
                const FLAT_ITEMS = ['stick', 'wood_pickaxe', 'wood_sword', 'wood_shovel', 'stone_pickaxe', 'stone_sword', 'stone_shovel', 'iron_pickaxe', 'iron_sword', 'iron_shovel', 'gold_pickaxe', 'gold_sword', 'gold_shovel', 'diamond_pickaxe', 'diamond_sword', 'diamond_shovel', 'coal', 'iron_ingot', 'gold_ingot'];
                const isFlat = FLAT_ITEMS.includes(drop.texture);
                return (
                    <mesh key={drop.id} position={drop.pos} scale={isFlat ? [0.5, 0.5, 0.1] : [0.3, 0.3, 0.3]} userData={{ type: 'drop' }}>
                        <boxGeometry args={[1, 1, 1]} />
                        <primitive object={materials[drop.texture] instanceof Array ? materials[drop.texture][0] : materials[drop.texture]} attach="material" />
                    </mesh>
                )
            })}
        </group>
    );
};

const SpawnController = () => {
    const { camera } = useThree();
    const initialized = useRef(false);

    useFrame(() => {
        if (!initialized.current) {
            const n = noise.noise2D(0, 0);
            const y = Math.floor(n * 20) + 40 + 5; 
            camera.position.set(0, y, 0);
            initialized.current = true;
        }
    });
    return null;
}

// --- Generator Function (VERTICAL SECTIONS) ---
function* chunkGenerator(cx: number, cy: number, cz: number, worldDataRef: React.MutableRefObject<WorldData>) {
    let loopStartTime = performance.now();
    const YIELD_THRESHOLD = 4.0;

    const chunkData: any = {}; 

    const biomeNoise = noise.noise2D(cx * CHUNK_SIZE * 0.002, cz * CHUNK_SIZE * 0.002);
    let biome: 'plains' | 'desert' | 'snow' = 'plains';
    if (biomeNoise > 0.3) biome = 'snow';
    else if (biomeNoise < -0.2) biome = 'desert';

    // Vertical Boundaries for this section
    const startY = cy * SECTION_HEIGHT;
    const endY = (cy + 1) * SECTION_HEIGHT;

    // Fast skip for sky sections (Optimization)
    // Roughly calculate max possible height in this chunk column
    const maxPossibleHeight = 40 + 30; // Base + Noise variation approx
    if (startY > maxPossibleHeight + 10) { 
        return chunkData as RenderData; // Empty sky section
    }

    for (let bx = 0; bx < CHUNK_SIZE; bx++) {
        for (let bz = 0; bz < CHUNK_SIZE; bz++) {
            
            if ((bx & 3) === 0 && (performance.now() - loopStartTime > YIELD_THRESHOLD)) {
                yield;
                loopStartTime = performance.now();
            }

            const wx = cx * CHUNK_SIZE + bx;
            const wz = cz * CHUNK_SIZE + bz;

            // Calculate terrain height (Surface level)
            const n = noise.noise2D(wx * 0.02, wz * 0.02);
            let heightMod = 20; 
            let baseHeight = 40; 
            
            if (biome === 'desert') { heightMod = 10; baseHeight = 35; }
            if (biome === 'snow') { heightMod = 30; baseHeight = 50; }

            const h = Math.floor(n * heightMod) + baseHeight; 

            // Only loop through Y values relevant to this section
            // We clamp the loop range to the intersection of [startY, endY]
            
            for(let y = startY; y < endY; y++) {
                const key = `${wx},${y},${wz}`;
                
                // Cave Generation Logic
                let isCave = false;
                if (y > 0 && y < h) {
                     const caveVal = noise.noise3D(wx * 0.06, y * 0.08, wz * 0.06);
                     if (caveVal > 0.6) {
                         isCave = true;
                     }
                }

                if (isCave) continue; 

                let type = worldDataRef.current[key];
                
                if (!type) {
                    if (y === 0) {
                        type = 'bedrock';
                    } else if (y < h) {
                        // Underground / Terrain Body
                        type = 'stone';
                        if (y < h - 4) {
                             const rand = Math.random();
                             if (y < 12 && rand < 0.006) type = 'diamond';
                             else if (y < 30 && rand < 0.008) type = 'gold_ore';
                             else if (y < 50 && rand < 0.03) type = 'iron_ore';
                             else if (rand < 0.05) type = 'coal_ore';
                        }
                        if (y >= h - 3) {
                            if (biome === 'desert') type = 'sand';
                            else if (biome === 'snow') type = 'snow';
                            else type = 'dirt';
                        }
                    } else if (y === h) {
                        // Surface Block
                        if (h < 25) { // Underwater floor
                             type = 'sand';
                        } else {
                            if (biome === 'desert') type = 'sand';
                            else if (biome === 'snow') type = 'snow';
                            else type = 'grass';
                        }
                    } else if (y > h && y <= 25) {
                        // Water level
                        type = 'water';
                    }

                    if (type) worldDataRef.current[key] = type;
                }

                if (y === h + 1 && h >= 25) {
                     if (Math.random() > 0.985) {
                        if (biome === 'plains') {
                            const treeHeight = 4;
                            // Trunk
                            for(let ly = 0; ly < treeHeight; ly++) {
                                const ty = y + ly;
                                const tKey = `${wx},${ty},${wz}`;
                                worldDataRef.current[tKey] = 'log';
                                if (ty >= startY && ty < endY) type = 'log';
                            }
                            // Leaves
                            for(let lx = -2; lx <= 2; lx++) {
                                for(let lz = -2; lz <= 2; lz++) {
                                    for(let ly = 2; ly <= 4; ly++) {
                                        if (Math.abs(lx) + Math.abs(lz) + Math.abs(ly-3) < 4) {
                                            const ty = y + ly;
                                            const tx = wx + lx;
                                            const tz = wz + lz;
                                            const lKey = `${tx},${ty},${tz}`;
                                            if (!worldDataRef.current[lKey]) worldDataRef.current[lKey] = 'leaves';
                                        }
                                    }
                                }
                            }
                        } else if (biome === 'desert') {
                            const cactusH = Math.floor(Math.random() * 3) + 2;
                            for(let cy = 0; cy < cactusH; cy++) {
                                const ty = y + cy;
                                const cKey = `${wx},${ty},${wz}`;
                                worldDataRef.current[cKey] = 'cactus';
                                if (ty >= startY && ty < endY) type = 'cactus';
                            }
                        }
                    }
                }

                const finalType = worldDataRef.current[key];
                
                if (finalType && finalType !== 'water') { 
                     if(!chunkData[finalType]) chunkData[finalType] = [[],[],[],[],[],[]];
                     for(let face=0; face<6; face++) {
                        const nx = wx + DIRS[face][0];
                        const ny = y + DIRS[face][1];
                        const nz = wz + DIRS[face][2];
                        if (isFaceVisible(nx, ny, nz, finalType, worldDataRef.current)) {
                            chunkData[finalType][face].push({ key: '', pos: [wx, y, wz], texture: finalType });
                        }
                     }
                } else if (finalType === 'water') {
                     if(!chunkData['water']) chunkData['water'] = [[],[],[],[],[],[]];
                     for(let face=0; face<6; face++) {
                         const nx = wx + DIRS[face][0];
                         const ny = y + DIRS[face][1];
                         const nz = wz + DIRS[face][2];
                         if (isFaceVisible(nx, ny, nz, 'water', worldDataRef.current)) {
                             chunkData['water'][face].push({ key: '', pos: [wx, y, wz], texture: 'water' });
                         }
                     }
                }
            }
        }
    }

    return chunkData as RenderData;
}

// --- Logic Components ---

const GameLogic = ({ 
  worldDataRef, 
  setRenderData, 
  activeSlot, 
  isLocked,
  setIsLocked,
  addParticles,
  addDrop,
  inventory,
  setInventory,
  drops,
  setDrops,
  setBreakProgress,
  isInventoryOpen,
  setIsCraftingTableOpen,
  chunkCacheRef,
  spawnMob,
  health,
  setHealth,
  hunger,
  setHunger,
  isUnderwater,
  mobs,
  setMobs
}: { 
  worldDataRef: React.MutableRefObject<WorldData>, 
  setRenderData: React.Dispatch<React.SetStateAction<RenderData>>, 
  activeSlot: number,
  isLocked: boolean,
  setIsLocked: (v: boolean) => void,
  addParticles: (pos: THREE.Vector3, color: string) => void,
  addDrop: (pos: THREE.Vector3, type: TextureType) => void,
  inventory: InventoryState,
  setInventory: React.Dispatch<React.SetStateAction<InventoryState>>,
  drops: Drop[],
  setDrops: React.Dispatch<React.SetStateAction<Drop[]>>,
  setBreakProgress: (val: number) => void,
  isInventoryOpen: boolean,
  setIsCraftingTableOpen: (val: boolean) => void,
  chunkCacheRef: React.MutableRefObject<Record<string, RenderData>>,
  spawnMob: (pos: THREE.Vector3) => void,
  health: number,
  setHealth: React.Dispatch<React.SetStateAction<number>>,
  hunger: number,
  setHunger: React.Dispatch<React.SetStateAction<number>>,
  isUnderwater: boolean,
  mobs: Mob[],
  setMobs: React.Dispatch<React.SetStateAction<Mob[]>>
}) => {
  const { camera } = useThree();
  
  const breakingRef = useRef<{ x: number, y: number, z: number, time: number } | null>(null);
  const leftMouseDownRef = useRef(false);
  const rightMouseDownRef = useRef(false);
  const placementTimer = useRef(0);
  
  const currentSectionRef = useRef<{cx: number, cy: number, cz: number}>({cx: 99999, cy: 99999, cz: 99999});
  const loadedSectionsRef = useRef<Set<string>>(new Set());
  const processingQueueRef = useRef<{cx: number, cy: number, cz: number}[]>([]);
  const activeGeneratorRef = useRef<Generator | null>(null);
  const currentGeneratingKeyRef = useRef<string | null>(null);

  const frustum = useMemo(() => new THREE.Frustum(), []);
  const projScreenMatrix = useMemo(() => new THREE.Matrix4(), []);

  const camDir = useRef(new THREE.Vector3());
  const hungerTimer = useRef(0);
  const damageTimer = useRef(0);
  const mobSpawnTimer = useRef(0);

  // Q Key - Drop Item Logic
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        if (!isLocked) return;
        if (e.code === 'KeyQ') {
            const item = inventory[activeSlot];
            if (item) {
                camera.getWorldDirection(_dropDir);
                _spawnPos.copy(camera.position).add(_dropDir.multiplyScalar(1.0));
                
                setDrops(prev => [...prev, {
                    id: nanoid(),
                    pos: [_spawnPos.x, _spawnPos.y - 0.5, _spawnPos.z] as [number, number, number],
                    texture: item.type,
                    velocity: [_dropDir.x * 6, 4, _dropDir.z * 6] as [number, number, number], 
                    creationTime: Date.now()
                }]);

                setInventory(prev => {
                    const newInv = [...prev];
                    const current = newInv[activeSlot];
                    if (current) {
                        if (current.count > 1) {
                            newInv[activeSlot] = { ...current, count: current.count - 1 };
                        } else {
                            newInv[activeSlot] = null;
                        }
                    }
                    return newInv;
                });
            }
        }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSlot, inventory, isLocked, camera, setDrops, setInventory]);


  // 1. Chunk & Section Loader
  useFrame((state, delta) => {
      hungerTimer.current += delta;
      if (hungerTimer.current > 15) { 
          setHunger(h => Math.max(0, h - 1));
          hungerTimer.current = 0;
      }
      
      damageTimer.current += delta;
      if (damageTimer.current > 1) {
          if (isUnderwater) {
               setHealth(h => Math.max(0, h - 2)); 
          } else {
              if (hunger >= 18 && health < 20) {
                  setHealth(h => Math.min(20, h + 1)); 
              } else if (hunger === 0) {
                  setHealth(h => Math.max(0, h - 1)); 
              }
          }
          damageTimer.current = 0;
      }

      mobSpawnTimer.current += delta;
      // SLOWER SPAWN RATE (5s) and LOWER CAP (15)
      if (mobSpawnTimer.current > 5.0) { 
          if (mobs.length < 15) {
              if (Math.random() < 0.3) { 
                  const r = 15;
                  const angle = Math.random() * Math.PI * 2;
                  const sx = Math.floor(camera.position.x + Math.cos(angle) * r);
                  const sz = Math.floor(camera.position.z + Math.sin(angle) * r);
                  const sy = Math.floor(camera.position.y); 
                  
                  // Don't spawn too close
                  const dist = Math.sqrt(Math.pow(sx - camera.position.x, 2) + Math.pow(sz - camera.position.z, 2));
                  if (dist > 8) {
                      let foundY = -1;
                      for(let y = sy + 5; y > sy - 5; y--) {
                          const key = `${sx},${y},${sz}`;
                          const block = worldDataRef.current[key];
                          if (block === 'grass' || block === 'sand' || block === 'snow') { 
                              if (!worldDataRef.current[`${sx},${y+1},${sz}`]) { 
                                  foundY = y + 1;
                                  break;
                              }
                          }
                      }

                      if (foundY !== -1) {
                          _spawnPos.set(sx, foundY, sz);
                          spawnMob(_spawnPos);
                      }
                  }
              }
          }
          mobSpawnTimer.current = 0;
      }

      const { cx, cy, cz } = getSectionFromPos(camera.position.x, camera.position.y, camera.position.z);
      
      if (cx !== currentSectionRef.current.cx || cy !== currentSectionRef.current.cy || cz !== currentSectionRef.current.cz) {
          currentSectionRef.current = { cx, cy, cz };
          
          const targetSections = new Set<string>();
          const queue: {cx: number, cy: number, cz: number}[] = [];

          camera.updateMatrixWorld();
          projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
          frustum.setFromProjectionMatrix(projScreenMatrix);

          // Horizontal loop
          for (let d = 0; d <= RENDER_DISTANCE; d++) {
             for (let x = cx - d; x <= cx + d; x++) {
                 for (let z = cz - d; z <= cz + d; z++) {
                     // Vertical loop - load sections around player height
                     for (let y = cy - VERTICAL_DISTANCE; y <= cy + VERTICAL_DISTANCE; y++) {
                         if (y < 0) continue; 

                         if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) === d) {
                             const key = getSectionKey(x, y, z);
                             targetSections.add(key);
                             
                             if (!loadedSectionsRef.current.has(key)) {
                                 _minBox.set(x * CHUNK_SIZE, y * SECTION_HEIGHT, z * CHUNK_SIZE);
                                 _maxBox.set((x+1) * CHUNK_SIZE, (y+1) * SECTION_HEIGHT, (z+1) * CHUNK_SIZE);
                                 _box.set(_minBox, _maxBox);
                                 
                                 const isVeryClose = Math.abs(x - cx) <= 1 && Math.abs(z - cz) <= 1 && Math.abs(y - cy) <= 1;

                                 if (isVeryClose || frustum.intersectsBox(_box)) {
                                     queue.push({cx: x, cy: y, cz: z});
                                 }
                             }
                         }
                     }
                 }
             }
          }
          
          processingQueueRef.current = queue;
      }

      const TIME_BUDGET_MS = 3.0; 
      const startTime = performance.now();

      while (performance.now() - startTime < TIME_BUDGET_MS) {
          if (!activeGeneratorRef.current) {
              if (processingQueueRef.current.length > 0) {
                  const next = processingQueueRef.current.shift();
                  if (next) {
                      const key = getSectionKey(next.cx, next.cy, next.cz);
                      
                      if (chunkCacheRef.current[key]) {
                          const cachedData = chunkCacheRef.current[key];
                          setRenderData(prev => {
                              const newData = { ...prev };
                              for(const tKey in cachedData) {
                                  const t = tKey as TextureType;
                                  if(!newData[t]) newData[t] = [[],[],[],[],[],[]];
                                  else newData[t] = [...newData[t]]; 
                                  newData[t] = newData[t].map((arr, i) => [...arr, ...cachedData[t][i]]);
                              }
                              return newData;
                          });
                          loadedSectionsRef.current.add(key);
                      } else {
                          // Start generator for this SECTION
                          activeGeneratorRef.current = chunkGenerator(next.cx, next.cy, next.cz, worldDataRef);
                          currentGeneratingKeyRef.current = key;
                      }
                  }
              } else {
                  break; 
              }
          }

          if (activeGeneratorRef.current) {
              const result = activeGeneratorRef.current.next();
              
              if (result.done) {
                  const chunkData = result.value as RenderData;
                  const key = currentGeneratingKeyRef.current!;
                  
                  chunkCacheRef.current[key] = chunkData;
                  
                  setRenderData(prev => {
                      const newData = { ...prev };
                      for(const tKey in chunkData) {
                          const t = tKey as TextureType;
                          if(!newData[t]) newData[t] = [[],[],[],[],[],[]];
                          else newData[t] = [...newData[t]];
                          newData[t] = newData[t].map((arr, i) => [...arr, ...chunkData[t][i]]);
                      }
                      return newData;
                  });
                  
                  loadedSectionsRef.current.add(key);
                  activeGeneratorRef.current = null;
                  currentGeneratingKeyRef.current = null;
              }
          }
      }
  });

  // 2. Drop Physics & Collection
  useFrame(() => {
    const playerPos = camera.position;
    
    setDrops(currentDrops => {
        if (currentDrops.length === 0) return currentDrops;

        const nextDrops: Drop[] = [];
        const itemsToCollect: TextureType[] = [];
        let hasChanges = false;

        const dt = Math.min(0.05, 0.016); 

        for (const drop of currentDrops) {
             let [x, y, z] = drop.pos;
             let [vx, vy, vz] = drop.velocity;

             vy -= 25 * dt;
             vy = Math.max(vy, -20);

             const nextX = x + vx * dt;
             const nextY = y + vy * dt;
             const nextZ = z + vz * dt;

             const bx = Math.floor(nextX);
             const by = Math.floor(nextY);
             const bz = Math.floor(nextZ);
             
             const block = worldDataRef.current[`${bx},${by},${bz}`];
             
             let finalX = nextX;
             let finalY = nextY;
             let finalZ = nextZ;

             if (block && block !== 'water') {
                 if (vy < 0) {
                     finalY = by + 0.65; 
                     vy = 0;
                     vx *= 0.5; 
                     vz *= 0.5;
                     if (Math.abs(vx) < 0.05) vx = 0;
                     if (Math.abs(vz) < 0.05) vz = 0;
                 } else {
                     vx = 0;
                     vz = 0;
                     finalX = x; finalZ = z; 
                 }
             }

             vx *= 0.98;
             vz *= 0.98;

             const dx = finalX - playerPos.x;
             const dy = finalY - (playerPos.y - 1);
             const dz = finalZ - playerPos.z;
             const distSq = dx*dx + dy*dy + dz*dz;

             if (distSq < 4.0) {
                 itemsToCollect.push(drop.texture);
                 hasChanges = true;
             } else {
                 if (finalX !== x || finalY !== y || finalZ !== z || vx !== drop.velocity[0]) {
                     hasChanges = true;
                 }
                 nextDrops.push({ 
                     ...drop, 
                     pos: [finalX, finalY, finalZ] as [number, number, number], 
                     velocity: [vx, vy, vz] as [number, number, number]
                 });
             }
        }

        if (itemsToCollect.length > 0) {
            setInventory(prevInv => {
                let newInv = [...prevInv];
                itemsToCollect.forEach(type => {
                    let added = false;
                    for(let j=0; j<36; j++) {
                        if (newInv[j] && newInv[j]!.type === type) {
                            newInv[j] = { ...newInv[j]!, count: newInv[j]!.count + 1 };
                            added = true;
                            break;
                        }
                    }
                    if (!added) {
                        for(let j=0; j<36; j++) {
                            if (!newInv[j]) {
                                newInv[j] = { type, count: 1 };
                                added = true;
                                break;
                            }
                        }
                    }
                });
                return newInv;
            });
        }

        return hasChanges ? nextDrops : currentDrops;
    });
  });

  // 3. Interaction Logic
  useFrame((state, delta) => {
    if (!isLocked || isInventoryOpen) {
        breakingRef.current = null;
        setBreakProgress(0);
        return;
    }

    if (placementTimer.current > 0) {
        placementTimer.current -= delta;
    }

    camera.getWorldDirection(camDir.current);
    // Optimized Raycast Call: Passing static array to avoid allocation
    const hit = raycastVoxel(camera.position, camDir.current, MAX_INTERACTION_DISTANCE, worldDataRef.current, RAYCAST_IGNORE);

    const invalidateChunkCache = (bx: number, bz: number) => {
        const { cx, cy, cz } = getSectionFromPos(bx, 0, bz);
        // Note: For now we only clear cache for the entire column's relevant section if needed.
        // Actually breaking a block only affects the section it is in.
        const { cy: bcy } = getSectionFromPos(bx, hit ? hit.position[1] : 0, bz); 
        // We might want to invalidate all sections of this column or just one.
        // For simplicity in this logic, we rely on React state updates.
    };

    // BREAKING
    if (leftMouseDownRef.current && hit) {
        const [x, y, z] = hit.position;
        const key = `${x},${y},${z}`;
        const blockType = worldDataRef.current[key];

        if (blockType && blockType !== 'water') {
            
            // Unbreakable Block Check
            if (BLOCK_HARDNESS[blockType] === Infinity) {
                return;
            }

            if (breakingRef.current && (breakingRef.current.x !== x || breakingRef.current.y !== y || breakingRef.current.z !== z)) {
                breakingRef.current = null;
            }
            if (!breakingRef.current) breakingRef.current = { x, y, z, time: 0 };

            breakingRef.current.time += delta;
            const hard = BLOCK_HARDNESS[blockType] || 1;
            // Tool Logic check could go here (e.g. speed up if holding pickaxe)
            setBreakProgress(Math.min(breakingRef.current.time / hard, 1));

            if (breakingRef.current.time >= hard) {
                delete worldDataRef.current[key];
                
                // Optimization: Efficient state update
                const removeBlockFromRender = (bx: number, by: number, bz: number, type: TextureType) => {
                     setRenderData(prev => {
                        const newData = { ...prev };
                        if (newData[type]) {
                            // Only update the specific texture array
                            newData[type] = [...newData[type]];
                            for(let f=0; f<6; f++) {
                                // Filter creates a new array, that's unavoidable here, but we scoped it
                                newData[type][f] = newData[type][f].filter(c => !(c.pos[0]===bx && c.pos[1]===by && c.pos[2]===bz));
                            }
                        }
                        return newData;
                     });
                };

                removeBlockFromRender(x, y, z, blockType);
                // invalidateChunkCache(x, z); 

                // Reveal hidden faces
                setRenderData(prev => {
                    const newData = { ...prev };
                    let changed = false;

                    for(let f=0; f<6; f++) {
                        const nx = x + DIRS[f][0];
                        const ny = y + DIRS[f][1];
                        const nz = z + DIRS[f][2];
                        const nKey = `${nx},${ny},${nz}`;
                        const nType = worldDataRef.current[nKey];

                        if (nType) {
                            if (nType === 'water') {
                                const faceToReveal = f % 2 === 0 ? f + 1 : f - 1;
                                if (faceToReveal !== 2) continue;
                            }
                            const faceToReveal = f % 2 === 0 ? f + 1 : f - 1;
                            const newFace: Cube = { key: '', pos: [nx, ny, nz], texture: nType };
                            
                            if (!newData[nType]) newData[nType] = [[],[],[],[],[],[]];
                            else newData[nType] = [...newData[nType]]; // Shallow copy the texture array wrapper

                            newData[nType][faceToReveal] = [...newData[nType][faceToReveal], newFace];
                            changed = true;
                        }
                    }
                    return changed ? newData : prev;
                });

                const blockCenter = new THREE.Vector3(x, y, z);
                addParticles(blockCenter, '#ffffff');
                
                // --- CUSTOM DROPS ---
                let dropType = blockType;
                if (blockType === 'stone') dropType = 'cobblestone';
                else if (blockType === 'coal_ore') dropType = 'coal';
                else if (blockType === 'iron_ore') dropType = 'iron_ingot'; // Simple mechanics: drop ingot directly
                else if (blockType === 'gold_ore') dropType = 'gold_ingot';
                // --------------------

                addDrop(blockCenter, dropType);
                breakingRef.current = null;
                setBreakProgress(0);
            }
        }
    } else {
        breakingRef.current = null;
        setBreakProgress(0);
    }

    // INTERACTING (Placing or Opening)
    if (rightMouseDownRef.current && hit && placementTimer.current <= 0) {
        
        const [tx, ty, tz] = hit.position;
        const targetBlock = worldDataRef.current[`${tx},${ty},${tz}`];

        // 1. Check if interacting with functional block
        if (targetBlock === 'crafting_table') {
            document.exitPointerLock();
            setIsLocked(false);
            setIsCraftingTableOpen(true);
            placementTimer.current = 0.5; // Debounce
            return;
        }

        // 2. Placing Logic
        const item = inventory[activeSlot];
        if (!item) return;

        // Prevent placing items that aren't blocks
        const NON_PLACEABLE = new Set([
            'stick', 'coal', 'iron_ingot', 'gold_ingot', 'diamond', 
            'wood_pickaxe', 'stone_pickaxe', 'iron_pickaxe', 'gold_pickaxe', 'diamond_pickaxe',
            'wood_sword', 'stone_sword', 'iron_sword', 'gold_sword', 'diamond_sword',
            'wood_shovel', 'stone_shovel', 'iron_shovel', 'gold_shovel', 'diamond_shovel'
        ]);

        if (NON_PLACEABLE.has(item.type)) return;

        const nx = hit.position[0] + hit.normal[0];
        const ny = hit.position[1] + hit.normal[1];
        const nz = hit.position[2] + hit.normal[2];
        const key = `${nx},${ny},${nz}`;

        const px = camera.position.x;
        const py = camera.position.y;
        const pz = camera.position.z;
        if (Math.abs(nx - px) < 0.8 && Math.abs(nz - pz) < 0.8 && (py - 1.6 < ny + 0.5) && (py + 0.2 > ny - 0.5)) {
             return;
        }

        const targetType = worldDataRef.current[key];
        
        if (!targetType || targetType === 'water') {
            if (targetType === 'water') {
                setRenderData(prev => {
                    const newData = { ...prev };
                    if (newData.water) {
                        newData.water = [...newData.water];
                        for(let f=0; f<6; f++) {
                            newData.water[f] = newData.water[f].filter(c => !(c.pos[0]===nx && c.pos[1]===ny && c.pos[2]===nz));
                        }
                    }
                    return newData;
                });
            }

            const typeToPlace = item.type;
            worldDataRef.current[key] = typeToPlace;
            // invalidateChunkCache(nx, nz); 
            
            const visibleFaces: Cube[][] = [[],[],[],[],[],[]];
            for(let f=0; f<6; f++) {
                if (typeToPlace === 'water' && f !== 2) continue;

                const nnx = nx + DIRS[f][0];
                const nny = ny + DIRS[f][1];
                const nnz = nz + DIRS[f][2];
                if (isFaceVisible(nnx, nny, nnz, typeToPlace, worldDataRef.current)) {
                     visibleFaces[f].push({ key: '', pos: [nx, ny, nz], texture: typeToPlace });
                }
            }

            setRenderData(prev => {
                const newData = { ...prev };
                if (!newData[typeToPlace]) newData[typeToPlace] = [[],[],[],[],[],[]];
                else newData[typeToPlace] = [...newData[typeToPlace]];

                for(let f=0; f<6; f++) {
                    if (visibleFaces[f].length > 0) {
                        newData[typeToPlace][f] = [...newData[typeToPlace][f], visibleFaces[f][0]];
                    }
                }
                return newData;
            });
            
            setInventory(prev => {
                const newInv = [...prev];
                const currentItem = newInv[activeSlot];
                if (currentItem) {
                    if (currentItem.count > 1) {
                        newInv[activeSlot] = { ...currentItem, count: currentItem.count - 1 };
                    } else {
                        newInv[activeSlot] = null;
                    }
                }
                return newInv; 
            });

            placementTimer.current = PLACEMENT_COOLDOWN;
        }
    }
  });

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
        if (!isLocked) return;
        if (e.button === 0) leftMouseDownRef.current = true;
        if (e.button === 2) rightMouseDownRef.current = true;
    };
    const onMouseUp = (e: MouseEvent) => {
        if (e.button === 0) leftMouseDownRef.current = false;
        if (e.button === 2) rightMouseDownRef.current = false;
    };
    const onContextMenu = (e: MouseEvent) => isLocked && e.preventDefault();

    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);
    return () => {
        window.removeEventListener('mousedown', onMouseDown);
        window.removeEventListener('mouseup', onMouseUp);
        window.removeEventListener('contextmenu', onContextMenu);
    }
  }, [isLocked]);

  return null;
};

// ... DayNightManager remains same ...
const DayNightManager = ({ gameTime, setGameTime, fogColor }: { gameTime: number, setGameTime: any, fogColor: THREE.Color }) => {
    const { scene } = useThree();
    useFrame((state, delta) => {
        const dayLength = 1800; 
        setGameTime((t: number) => (t + delta / dayLength) % 1);
        
        if(scene.fog) {
            (scene.fog as THREE.Fog).color.copy(fogColor);
        }
        scene.background = fogColor;
    });
    return null;
}

const App = () => {
    const [isLocked, setIsLocked] = useState(false);
    const [renderData, setRenderData] = useState<RenderData>({
      dirt: [[],[],[],[],[],[]], grass: [[],[],[],[],[],[]], stone: [[],[],[],[],[],[]],
      wood: [[],[],[],[],[],[]], log: [[],[],[],[],[],[]], leaves: [[],[],[],[],[],[]],
      glass: [[],[],[],[],[],[]], diamond: [[],[],[],[],[],[]], sand: [[],[],[],[],[],[]],
      snow: [[],[],[],[],[],[]], cactus: [[],[],[],[],[],[]], plank: [[],[],[],[],[],[]],
      brick: [[],[],[],[],[],[]], water: [[],[],[],[],[],[]],
      cobblestone: [[],[],[],[],[],[]], crafting_table: [[],[],[],[],[],[]],
      cow_skin: [[],[],[],[],[],[]], pig_skin: [[],[],[],[],[],[]], sheep_skin: [[],[],[],[],[],[]], sheep_head: [[],[],[],[],[],[]],
      // New Blocks
      coal_ore: [[],[],[],[],[],[]], iron_ore: [[],[],[],[],[],[]], gold_ore: [[],[],[],[],[],[]],
      furnace: [[],[],[],[],[],[]], torch: [[],[],[],[],[],[]], bedrock: [[],[],[],[],[],[]],
      // Items (just in case they need render arrays, though handled by inventory mostly)
      coal: [[],[],[],[],[],[]], iron_ingot: [[],[],[],[],[],[]], gold_ingot: [[],[],[],[],[],[]], stick: [[],[],[],[],[],[]],
      wood_pickaxe: [[],[],[],[],[],[]], stone_pickaxe: [[],[],[],[],[],[]], iron_pickaxe: [[],[],[],[],[],[]], gold_pickaxe: [[],[],[],[],[],[]], diamond_pickaxe: [[],[],[],[],[],[]],
      wood_sword: [[],[],[],[],[],[]], stone_sword: [[],[],[],[],[],[]], iron_sword: [[],[],[],[],[],[]], gold_sword: [[],[],[],[],[],[]], diamond_sword: [[],[],[],[],[],[]],
      wood_shovel: [[],[],[],[],[],[]], stone_shovel: [[],[],[],[],[],[]], iron_shovel: [[],[],[],[],[],[]], gold_shovel: [[],[],[],[],[],[]], diamond_shovel: [[],[],[],[],[],[]],
      furnace_front: [[],[],[],[],[],[]], furnace_top: [[],[],[],[],[],[]]
    });
    const worldDataRef = useRef<WorldData>({});
    const chunkCacheRef = useRef<Record<string, RenderData>>({}); 
    
    // Inventory State - Empty Start
    const [inventory, setInventory] = useState<InventoryState>(Array(36).fill(null));

    const [activeSlot, setActiveSlot] = useState(0);
    const activeItem = inventory[activeSlot];
    const activeTexture = activeItem ? activeItem.type : null;
  
    const [materials, setMaterials] = useState<Record<string, THREE.Material | THREE.Material[]> | null>(null);
    const [textureImages, setTextureImages] = useState<Record<string, string | string[]> | null>(null);

    const [isUnderwater, setIsUnderwater] = useState(false);
    
    const [particles, setParticles] = useState<Particle[]>([]);
    const [drops, setDrops] = useState<Drop[]>([]);
    const [mobs, setMobs] = useState<Mob[]>([]);

    // Health & Hunger System
    const [health, setHealth] = useState(20); 
    const [hunger, setHunger] = useState(20); 
    
    // Day Night Cycle
    const [gameTime, setGameTime] = useState(0);
    
    const [breakProgress, setBreakProgress] = useState(0);
  
    const [isInventoryOpen, setIsInventoryOpen] = useState(false);
    const [isCraftingTableOpen, setIsCraftingTableOpen] = useState(false);
  
    useEffect(() => {
      const { materials: mats, images: imgs } = generateTextures();
      setMaterials(mats);
      setTextureImages(imgs);
    }, []);
  
    const addParticles = useCallback((pos: THREE.Vector3, color: string) => {
      // Create new particles and append to state
      const newParticles: Particle[] = [];
      for(let i=0; i<5; i++) {
        newParticles.push({
          id: nanoid(),
          pos: [pos.x, pos.y, pos.z] as [number, number, number],
          velocity: [(Math.random()-0.5)*5, Math.random()*5, (Math.random()-0.5)*5] as [number, number, number],
          color: color,
          life: 1.0,
          scale: Math.random() * 0.2 + 0.1
        });
      }
      setParticles(prev => [...prev, ...newParticles]);
    }, []);
  
    const addDrop = useCallback((pos: THREE.Vector3, type: TextureType) => {
        setDrops(prev => [...prev, {
            id: nanoid(),
            pos: [pos.x, pos.y, pos.z] as [number, number, number],
            texture: type,
            velocity: [(Math.random()-0.5)*2, 3, (Math.random()-0.5)*2] as [number, number, number],
            creationTime: Date.now()
        }]);
    }, []);

    const spawnMob = useCallback((pos: THREE.Vector3) => {
        if (mobs.length >= 15) return; // Hard Cap at 15
        const types: MobType[] = ['cow', 'pig', 'sheep'];
        const type = types[Math.floor(Math.random() * types.length)];
        setMobs(prev => [...prev, {
            id: nanoid(),
            type,
            pos: [pos.x, pos.y, pos.z] as [number, number, number],
            rot: Math.random() * Math.PI * 2
        }]);
    }, [mobs.length]);
  
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.code === 'KeyE') {
                if (isCraftingTableOpen) {
                    setIsCraftingTableOpen(false);
                    return;
                }
                setIsInventoryOpen(prev => {
                    const newState = !prev;
                    if (newState) {
                        document.exitPointerLock();
                        setIsLocked(false);
                    }
                    return newState;
                });
            }
            if (e.code === 'Escape') {
                setIsInventoryOpen(false);
                setIsCraftingTableOpen(false);
            }
            
            if (!isInventoryOpen && !isCraftingTableOpen) {
                if (e.code.startsWith('Digit') && e.code.length === 6) {
                    const num = parseInt(e.code[5]);
                    if (num >= 1 && num <= 9) setActiveSlot(num - 1);
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isInventoryOpen, isCraftingTableOpen]);
  
    if (!materials || !textureImages) return <div className="w-full h-screen bg-black text-white flex items-center justify-center">Loading Assets...</div>;
  
    const playerInventoryShim: Record<TextureType, number> = {} as any;
    if (activeTexture) {
        playerInventoryShim[activeTexture] = 1;
    }

    const angle = gameTime * Math.PI * 2; 
    const sunPos = new THREE.Vector3(Math.sin(angle) * 100, Math.cos(angle) * 100, 0);
    const sunHeight = Math.cos(angle); 
    const dayIntensity = Math.max(0, sunHeight) + 0.05; 
    const dayColor = new THREE.Color('#87CEEB');
    const nightColor = new THREE.Color('#050510');
    const fogColor = new THREE.Color().lerpColors(nightColor, dayColor, Math.max(0, sunHeight));

    return (
      <>
        <Canvas
          camera={{ fov: 75, near: 0.1, far: 1000 }}
          onClick={() => {
              if (!isInventoryOpen && !isCraftingTableOpen && !isLocked) {
                  const canvas = document.querySelector('canvas');
                  canvas?.requestPointerLock();
              }
          }}
          onCreated={({ gl, scene }) => {
              scene.background = fogColor;
              scene.fog = new THREE.Fog(fogColor, 10, 50); 
          }}
        >
          <DayNightManager 
             gameTime={gameTime} 
             setGameTime={setGameTime} 
             fogColor={fogColor} 
          />

          <SkyFollower>
             <Sky 
                distance={450000} 
                sunPosition={sunPos} 
                inclination={0} 
                azimuth={0.25} 
             />
             <OptimizedStars time={gameTime} />
          </SkyFollower>

          <ambientLight intensity={dayIntensity * 0.4} />
          <pointLight position={[100, 100, 100]} intensity={dayIntensity * 0.8} />
          {sunHeight < 0 && <directionalLight position={[0, 20, 0]} intensity={0.1} color="#1a237e" />}

          <SpawnController />
          <GameLogic 
            worldDataRef={worldDataRef}
            setRenderData={setRenderData}
            activeSlot={activeSlot}
            isLocked={isLocked}
            setIsLocked={setIsLocked}
            addParticles={addParticles}
            addDrop={addDrop}
            inventory={inventory}
            setInventory={setInventory}
            drops={drops}
            setDrops={setDrops}
            setBreakProgress={setBreakProgress}
            isInventoryOpen={isInventoryOpen}
            setIsCraftingTableOpen={setIsCraftingTableOpen}
            chunkCacheRef={chunkCacheRef}
            spawnMob={spawnMob}
            health={health}
            setHealth={setHealth}
            hunger={hunger}
            setHunger={setHunger}
            isUnderwater={isUnderwater}
            mobs={mobs}
            setMobs={setMobs}
          />
          <Player 
            worldDataRef={worldDataRef}
            inventory={playerInventoryShim}
            activeTexture={activeTexture}
            materials={materials}
            setIsUnderwater={setIsUnderwater}
          />
          <InstancedVoxels renderData={renderData} materials={materials} />
          <SelectionHighlight 
            isLocked={isLocked} 
            breakProgress={breakProgress}
            materials={materials} 
            worldDataRef={worldDataRef}
          />
          <ParticlesRenderer particles={particles} setParticles={setParticles} />
          <DropsRenderer drops={drops} materials={materials} />
          <Mobs mobs={mobs} materials={materials} worldDataRef={worldDataRef} />
  
          {!isInventoryOpen && !isCraftingTableOpen && (
              <PointerLockControls 
                  onLock={() => setIsLocked(true)} 
                  onUnlock={() => setIsLocked(false)}
                  selector="#root"
              />
          )}
        </Canvas>
  
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
          {!isInventoryOpen && !isCraftingTableOpen && (
              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-4 h-4 z-10 opacity-70">
                  <div className="crosshair" />
              </div>
          )}
  
          <Inventory 
             inventory={inventory} 
             setInventory={setInventory} 
             activeSlot={activeSlot} 
             setActiveSlot={setActiveSlot} 
             isOpen={isInventoryOpen}
             onClose={() => setIsInventoryOpen(false)}
             images={textureImages}
             health={health}
             hunger={hunger}
          />

          <CraftingTableInterface
              isOpen={isCraftingTableOpen}
              onClose={() => setIsCraftingTableOpen(false)}
              inventory={inventory}
              setInventory={setInventory}
              images={textureImages}
          />
          
          {isUnderwater && (
              <div className="absolute inset-0 bg-blue-900/40 pointer-events-none z-0" />
          )}

          {health <= 0 && (
              <div className="absolute inset-0 bg-red-900/80 z-50 flex items-center justify-center flex-col pointer-events-auto">
                  <h1 className="text-5xl font-bold text-white mb-4">YOU DIED</h1>
                  <button 
                    onClick={() => {
                        setHealth(20);
                        setHunger(20);
                    }}
                    className="px-6 py-3 bg-gray-200 text-black font-bold rounded hover:bg-white"
                  >
                      Respawn
                  </button>
              </div>
          )}
        </div>
      </>
    );
  };
  
export default App;
