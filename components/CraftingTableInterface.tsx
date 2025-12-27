
import React, { useState, useEffect, useRef } from 'react';
import { InventoryState, ItemStack, GridRecipe, TextureType } from '../types';
import { Hammer, X } from 'lucide-react';

interface CraftingTableInterfaceProps {
    isOpen: boolean;
    onClose: () => void;
    inventory: InventoryState;
    setInventory: (inv: InventoryState) => void;
    images: Record<string, string | string[]>;
}

// 3x3 RECIPES
const TABLE_RECIPES: GridRecipe[] = [
    // --- STICK ---
    { 
        result: { type: 'stick', count: 4 }, 
        ingredients: { 4: 'plank', 7: 'plank' } // Vertical in middle
    },
    // --- TORCH ---
    { 
        result: { type: 'torch', count: 4 }, 
        ingredients: { 4: 'coal', 7: 'stick' }
    },
    // --- FURNACE ---
    {
        result: { type: 'furnace', count: 1 },
        ingredients: { 0: 'cobblestone', 1: 'cobblestone', 2: 'cobblestone', 3: 'cobblestone', 5: 'cobblestone', 6: 'cobblestone', 7: 'cobblestone', 8: 'cobblestone'}
    },
    // --- TOOLS (Generic pattern matching for logic, but hardcoded here for simplicity) ---
    // PICKAXES
    { result: { type: 'wood_pickaxe', count: 1 }, ingredients: { 0:'plank', 1:'plank', 2:'plank', 4:'stick', 7:'stick' } },
    { result: { type: 'stone_pickaxe', count: 1 }, ingredients: { 0:'cobblestone', 1:'cobblestone', 2:'cobblestone', 4:'stick', 7:'stick' } },
    { result: { type: 'iron_pickaxe', count: 1 }, ingredients: { 0:'iron_ingot', 1:'iron_ingot', 2:'iron_ingot', 4:'stick', 7:'stick' } },
    { result: { type: 'gold_pickaxe', count: 1 }, ingredients: { 0:'gold_ingot', 1:'gold_ingot', 2:'gold_ingot', 4:'stick', 7:'stick' } },
    { result: { type: 'diamond_pickaxe', count: 1 }, ingredients: { 0:'diamond', 1:'diamond', 2:'diamond', 4:'stick', 7:'stick' } },
    
    // SWORDS
    { result: { type: 'wood_sword', count: 1 }, ingredients: { 1:'plank', 4:'plank', 7:'stick' } },
    { result: { type: 'stone_sword', count: 1 }, ingredients: { 1:'cobblestone', 4:'cobblestone', 7:'stick' } },
    { result: { type: 'iron_sword', count: 1 }, ingredients: { 1:'iron_ingot', 4:'iron_ingot', 7:'stick' } },
    { result: { type: 'gold_sword', count: 1 }, ingredients: { 1:'gold_ingot', 4:'gold_ingot', 7:'stick' } },
    { result: { type: 'diamond_sword', count: 1 }, ingredients: { 1:'diamond', 4:'diamond', 7:'stick' } },

    // SHOVELS
    { result: { type: 'wood_shovel', count: 1 }, ingredients: { 1:'plank', 4:'stick', 7:'stick' } },
    { result: { type: 'stone_shovel', count: 1 }, ingredients: { 1:'cobblestone', 4:'stick', 7:'stick' } },
    { result: { type: 'iron_shovel', count: 1 }, ingredients: { 1:'iron_ingot', 4:'stick', 7:'stick' } },
    { result: { type: 'gold_shovel', count: 1 }, ingredients: { 1:'gold_ingot', 4:'stick', 7:'stick' } },
    { result: { type: 'diamond_shovel', count: 1 }, ingredients: { 1:'diamond', 4:'stick', 7:'stick' } },
];

const Icon: React.FC<{ type: TextureType; images: Record<string, string | string[]> }> = ({ type, images }) => {
    const img = images[type];
    let src = Array.isArray(img) ? img[4] : img; // Default to 'front' or single image
    return <div className="w-full h-full bg-cover" style={{ backgroundImage: `url(${src})` }} />;
};

export const CraftingTableInterface: React.FC<CraftingTableInterfaceProps> = ({ isOpen, onClose, inventory, setInventory, images }) => {
    // 9 Slots for Crafting Table
    const [grid, setGrid] = useState<(ItemStack | null)[]>(Array(9).fill(null));
    const [output, setOutput] = useState<ItemStack | null>(null);
    const [cursorItem, setCursorItem] = useState<ItemStack | null>(null);
    const mousePos = useRef({ x: 0, y: 0 });
    const [, forceUpdate] = useState(0);

    useEffect(() => {
        const move = (e: MouseEvent) => {
            mousePos.current = { x: e.clientX, y: e.clientY };
            if (cursorItem) forceUpdate(n => n + 1);
        };
        window.addEventListener('mousemove', move);
        return () => window.removeEventListener('mousemove', move);
    }, [cursorItem]);

    // Check Recipes
    useEffect(() => {
        let match: GridRecipe | undefined;
        
        for (const recipe of TABLE_RECIPES) {
            let matches = true;
            // Check every slot in the 9-grid
            for (let i = 0; i < 9; i++) {
                const required = recipe.ingredients[i];
                const present = grid[i]?.type;

                if (required && required !== present) {
                    matches = false; break;
                }
                if (!required && present) {
                    matches = false; break; // Slot should be empty
                }
            }
            if (matches) {
                match = recipe;
                break;
            }
        }
        setOutput(match ? match.result : null);
    }, [grid]);

    const handleSlotClick = (index: number, location: 'inv' | 'grid' | 'out', button: number) => {
        const list = location === 'inv' ? inventory : grid;
        const setList = location === 'inv' ? setInventory : setGrid;

        if (location === 'out') {
            if (output && (!cursorItem || (cursorItem.type === output.type))) {
                // Take item
                if (!cursorItem) setCursorItem(output);
                else setCursorItem({ ...cursorItem, count: cursorItem.count + output.count });
                
                // Decrement grid
                const newGrid = grid.map(i => i ? (i.count > 1 ? { ...i, count: i.count - 1 } : null) : null);
                setGrid(newGrid);
            }
            return;
        }

        const item = list[index];

        // Right Click Split
        if (button === 2) {
             if (!cursorItem && item) {
                 // Split half
                 const take = Math.ceil(item.count / 2);
                 setCursorItem({...item, count: take});
                 const newList = [...list];
                 if (item.count - take > 0) newList[index] = {...item, count: item.count - take};
                 else newList[index] = null;
                 setList(newList);
             } else if (cursorItem && !item) {
                 // Place one
                 const newList = [...list];
                 newList[index] = {...cursorItem, count: 1};
                 setList(newList);
                 if (cursorItem.count > 1) setCursorItem({...cursorItem, count: cursorItem.count - 1});
                 else setCursorItem(null);
             } else if (cursorItem && item && cursorItem.type === item.type) {
                 // Add one
                 const newList = [...list];
                 newList[index] = {...item, count: item.count + 1};
                 setList(newList);
                 if (cursorItem.count > 1) setCursorItem({...cursorItem, count: cursorItem.count - 1});
                 else setCursorItem(null);
             }
             return;
        }

        // Left Click Swap
        if (!cursorItem) {
            if (item) {
                setCursorItem(item);
                const l = [...list]; l[index] = null; setList(l);
            }
        } else {
            if (!item) {
                const l = [...list]; l[index] = cursorItem; setList(l);
                setCursorItem(null);
            } else if (item.type === cursorItem.type) {
                const l = [...list]; l[index] = {...item, count: item.count + cursorItem.count}; setList(l);
                setCursorItem(null);
            } else {
                const l = [...list]; l[index] = cursorItem; setList(l);
                setCursorItem(item);
            }
        }
    };

    if (!isOpen) return null;

    return (
        <div className="absolute inset-0 bg-black/70 z-50 flex items-center justify-center pointer-events-auto" onContextMenu={e => e.preventDefault()}>
            <div className="bg-gray-800 p-6 rounded-lg border-2 border-gray-600 shadow-2xl w-[600px] text-white select-none">
                 <div className="flex justify-between items-center mb-6 border-b border-gray-600 pb-2">
                    <div className="flex items-center gap-2">
                        <Hammer className="text-yellow-400" />
                        <h2 className="text-xl font-bold">Crafting Table</h2>
                    </div>
                    <button onClick={onClose}><X className="hover:text-red-400" /></button>
                 </div>

                 <div className="flex gap-8 justify-center items-center mb-8">
                     {/* 3x3 Grid */}
                     <div className="grid grid-cols-3 gap-1 bg-gray-700 p-2 rounded">
                         {grid.map((item, i) => (
                             <div 
                                key={i}
                                onMouseDown={(e) => handleSlotClick(i, 'grid', e.button)}
                                className="w-12 h-12 bg-gray-800 border border-gray-600 hover:bg-white/5 flex items-center justify-center cursor-pointer relative"
                             >
                                 {item && (
                                     <>
                                        <div className="w-8 h-8 pointer-events-none"><Icon type={item.type} images={images} /></div>
                                        {item.count > 1 && <span className="absolute bottom-0 right-0 text-xs bg-black/50 px-1">{item.count}</span>}
                                     </>
                                 )}
                             </div>
                         ))}
                     </div>
                     
                     <div className="text-4xl text-gray-500">→</div>

                     {/* Output */}
                     <div 
                        onMouseDown={(e) => handleSlotClick(0, 'out', e.button)}
                        className="w-16 h-16 bg-gray-700 border-2 border-yellow-500/50 hover:bg-white/5 flex items-center justify-center cursor-pointer relative"
                     >
                         {output && (
                             <>
                                <div className="w-10 h-10 pointer-events-none"><Icon type={output.type} images={images} /></div>
                                {output.count > 1 && <span className="absolute bottom-0 right-0 text-xs bg-black/50 px-1">{output.count}</span>}
                             </>
                         )}
                     </div>
                 </div>

                 <div className="bg-gray-700 p-4 rounded">
                    <h3 className="text-sm font-bold text-gray-400 mb-2">Inventory</h3>
                    <div className="grid grid-cols-9 gap-1">
                        {inventory.slice(9, 36).map((item, i) => (
                            <div 
                                key={i + 9}
                                onMouseDown={(e) => handleSlotClick(i + 9, 'inv', e.button)}
                                className="w-10 h-10 bg-gray-800 border border-gray-600 hover:bg-white/5 flex items-center justify-center cursor-pointer relative"
                            >
                                {item && (
                                     <>
                                        <div className="w-6 h-6 pointer-events-none"><Icon type={item.type} images={images} /></div>
                                        {item.count > 1 && <span className="absolute bottom-0 right-0 text-[10px] bg-black/50 px-0.5">{item.count}</span>}
                                     </>
                                 )}
                            </div>
                        ))}
                    </div>
                    <div className="mt-2 pt-2 border-t border-gray-600 grid grid-cols-9 gap-1">
                        {inventory.slice(0, 9).map((item, i) => (
                             <div 
                                key={i}
                                onMouseDown={(e) => handleSlotClick(i, 'inv', e.button)}
                                className="w-10 h-10 bg-gray-800 border border-gray-600 hover:bg-white/5 flex items-center justify-center cursor-pointer relative"
                            >
                                {item && (
                                     <>
                                        <div className="w-6 h-6 pointer-events-none"><Icon type={item.type} images={images} /></div>
                                        {item.count > 1 && <span className="absolute bottom-0 right-0 text-[10px] bg-black/50 px-0.5">{item.count}</span>}
                                     </>
                                 )}
                            </div>
                        ))}
                    </div>
                 </div>
            </div>

            {cursorItem && (
                <div 
                    className="fixed pointer-events-none z-[60] flex items-center justify-center"
                    style={{ left: mousePos.current.x - 20, top: mousePos.current.y - 20, width: 40, height: 40 }}
                >
                    <div className="w-8 h-8"><Icon type={cursorItem.type} images={images} /></div>
                    {cursorItem.count > 1 && <span className="absolute bottom-0 right-0 text-xs bg-black/50 text-white px-1">{cursorItem.count}</span>}
                </div>
            )}
        </div>
    );
};
