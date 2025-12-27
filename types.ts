
export type TextureType = 
  | 'dirt' | 'grass' | 'glass' | 'wood' | 'log' | 'leaves' | 'stone' | 'cobblestone' 
  | 'diamond' | 'sand' | 'snow' | 'cactus' | 'plank' | 'brick' | 'crafting_table' | 'water' 
  | 'cow_skin' | 'pig_skin' | 'sheep_skin' | 'sheep_head'
  // Ores & Materials
  | 'coal_ore' | 'iron_ore' | 'gold_ore' | 'coal' | 'iron_ingot' | 'gold_ingot' | 'stick'
  // Blocks
  | 'furnace' | 'furnace_front' | 'furnace_top' | 'torch' | 'bedrock'
  // Tools (Wood)
  | 'wood_pickaxe' | 'wood_sword' | 'wood_shovel'
  // Tools (Stone)
  | 'stone_pickaxe' | 'stone_sword' | 'stone_shovel'
  // Tools (Iron)
  | 'iron_pickaxe' | 'iron_sword' | 'iron_shovel'
  // Tools (Gold)
  | 'gold_pickaxe' | 'gold_sword' | 'gold_shovel'
  // Tools (Diamond)
  | 'diamond_pickaxe' | 'diamond_sword' | 'diamond_shovel';

export interface Cube {
  key: string;
  pos: [number, number, number];
  texture: TextureType;
}

export interface WorldData {
  [key: string]: TextureType; // key is "x,y,z"
}

// 0: px, 1: nx, 2: py, 3: ny, 4: pz, 5: nz
export type FaceIndex = 0 | 1 | 2 | 3 | 4 | 5;

// Render data is now grouped by Texture -> Face Direction -> List of Cubes
export type RenderData = Record<TextureType, Cube[][]>; 

export interface Drop {
  id: string;
  pos: [number, number, number];
  texture: TextureType;
  velocity: [number, number, number];
  creationTime: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  isThinking?: boolean;
}

export interface Particle {
  id: string;
  pos: [number, number, number];
  velocity: [number, number, number];
  color: string;
  life: number;
  scale: number;
}

export interface ItemStack {
    type: TextureType;
    count: number;
}

export type InventoryState = (ItemStack | null)[];

export interface Recipe {
    result: ItemStack;
    // Ingredients mapped by grid index (0-3 for 2x2)
    ingredients: Record<number, TextureType>;
}

// New 3x3 Recipe Interface
export interface GridRecipe {
    result: ItemStack;
    // Ingredients mapped by grid index (0-8 for 3x3)
    ingredients: Record<number, TextureType>;
}

export type MobType = 'cow' | 'pig' | 'sheep';

export interface Mob {
    id: string;
    type: MobType;
    pos: [number, number, number];
    rot: number; // Rotation Y
}
