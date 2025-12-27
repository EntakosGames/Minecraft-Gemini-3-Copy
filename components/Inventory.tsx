
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { InventoryState, ItemStack, Recipe, TextureType } from '../types';
import { Heart, Drumstick } from 'lucide-react';

interface InventoryProps {
    inventory: InventoryState;
    setInventory: (inv: InventoryState) => void;
    activeSlot: number;
    setActiveSlot: (slot: number) => void;
    isOpen: boolean;
    images: Record<string, string | string[]>;
    onClose: () => void;
    health: number; // 0-20
    hunger: number; // 0-20
}

// 2x2 Crafting Recipes
const CRAFTING_RECIPES: Recipe[] = [
    // Wood/Planks
    { result: { type: 'plank', count: 4 }, ingredients: { 0: 'log' } }, 
    { result: { type: 'plank', count: 4 }, ingredients: { 1: 'log' } },
    { result: { type: 'plank', count: 4 }, ingredients: { 2: 'log' } },
    { result: { type: 'plank', count: 4 }, ingredients: { 3: 'log' } },
    
    // Crafting Table
    { result: { type: 'crafting_table', count: 1 }, ingredients: { 0: 'plank', 1: 'plank', 2: 'plank', 3: 'plank' } },

    // Wood Block from Logs
    { result: { type: 'wood', count: 4 }, ingredients: { 0: 'log', 1: 'log', 2: 'log', 3: 'log' } },

    // Building Blocks
    { result: { type: 'brick', count: 1 }, ingredients: { 0: 'dirt', 1: 'stone' } },
    { result: { type: 'brick', count: 1 }, ingredients: { 0: 'dirt', 2: 'stone' } },
    { result: { type: 'cobblestone', count: 1 }, ingredients: { 0: 'stone' } },

    // Glass
    { result: { type: 'glass', count: 1 }, ingredients: { 0: 'sand' } },
    { result: { type: 'glass', count: 1 }, ingredients: { 1: 'sand' } },
    { result: { type: 'glass', count: 1 }, ingredients: { 2: 'sand' } },
    { result: { type: 'glass', count: 1 }, ingredients: { 3: 'sand' } },
];

const BlockIcon: React.FC<{ type: TextureType; images: Record<string, string | string[]>; scale?: number }> = ({ type, images, scale = 0.6 }) => {
    const img = images[type];
    
    let front, top, right;
    if (Array.isArray(img)) {
        right = img[0]; 
        top = img[2];   
        front = img[4]; 
    } else {
        front = top = right = img;
    }

    return (
        <div className="w-full h-full relative" style={{ transformStyle: 'preserve-3d', transform: `rotateX(-30deg) rotateY(45deg) scale3d(${scale}, ${scale}, ${scale})` }}>
            <div className="absolute w-full h-full bg-cover shadow-inner" style={{ backgroundImage: `url(${front})`, transform: 'translateZ(16px)', backfaceVisibility: 'hidden', boxShadow: 'inset 0 0 10px rgba(0,0,0,0.2)' }} />
            <div className="absolute w-full h-full bg-cover shadow-inner" style={{ backgroundImage: `url(${right})`, transform: 'rotateY(90deg) translateZ(16px)', backfaceVisibility: 'hidden', filter: 'brightness(0.8)', boxShadow: 'inset 0 0 10px rgba(0,0,0,0.2)' }} />
            <div className="absolute w-full h-full bg-cover shadow-inner" style={{ backgroundImage: `url(${top})`, transform: 'rotateX(90deg) translateZ(16px)', backfaceVisibility: 'hidden', filter: 'brightness(1.2)', boxShadow: 'inset 0 0 10px rgba(0,0,0,0.2)' }} />
        </div>
    );
};

export const Inventory: React.FC<InventoryProps> = ({ inventory, setInventory, activeSlot, setActiveSlot, isOpen, images, onClose, health, hunger }) => {
    const [cursorItem, setCursorItem] = useState<ItemStack | null>(null);
    const [craftingGrid, setCraftingGrid] = useState<(ItemStack | null)[]>([null, null, null, null]);
    const [craftOutput, setCraftOutput] = useState<ItemStack | null>(null);
    const mousePos = useRef({ x: 0, y: 0 });
    const [, forceUpdate] = useState(0);

    const [toastItem, setToastItem] = useState<{name: string, visible: boolean}>({name: '', visible: false});

    useEffect(() => {
        const move = (e: MouseEvent) => {
            mousePos.current = { x: e.clientX, y: e.clientY };
            if (cursorItem) forceUpdate(n => n + 1);
        };
        window.addEventListener('mousemove', move);
        return () => window.removeEventListener('mousemove', move);
    }, [cursorItem]);

    useEffect(() => {
        const item = inventory[activeSlot];
        if (item) {
            setToastItem({ name: item.type, visible: true });
            const timer = setTimeout(() => {
                setToastItem(prev => ({ ...prev, visible: false }));
            }, 2000);
            return () => clearTimeout(timer);
        } else {
            setToastItem({ name: '', visible: false });
        }
    }, [activeSlot, inventory]);

    useEffect(() => {
        let match: Recipe | undefined;
        for (const recipe of CRAFTING_RECIPES) {
            let possible = true;
            let ingCount = 0;
            for(const k in recipe.ingredients) ingCount++;

            let gridCount = 0;
            craftingGrid.forEach(i => { if(i) gridCount++ });

            if (ingCount !== gridCount) {
                possible = false;
            } else {
                for (let i = 0; i < 4; i++) {
                    const required = recipe.ingredients[i];
                    const present = craftingGrid[i]?.type;
                    if (required !== present) {
                        possible = false;
                        break;
                    }
                }
            }

            if (possible) {
                match = recipe;
                break;
            }
        }

        if (match) {
            setCraftOutput(match.result);
        } else {
            setCraftOutput(null);
        }

    }, [craftingGrid]);

    const handleSlotClick = (index: number, location: 'inventory' | 'crafting' | 'output', button: number) => {
        if (location === 'output') {
            if (button !== 0) return; 
            if (craftOutput) {
                // Determine if we can pick up the output
                if (!cursorItem || (cursorItem.type === craftOutput.type)) {
                    
                    // Consume Ingredients
                    const newGrid = craftingGrid.map(item => {
                         if (item) {
                             if (item.count > 1) return { ...item, count: item.count - 1 };
                             return null;
                         }
                         return null;
                    });
                    setCraftingGrid(newGrid);

                    // Add to cursor
                    if (!cursorItem) {
                        setCursorItem(craftOutput);
                    } else {
                        setCursorItem({ ...cursorItem, count: cursorItem.count + craftOutput.count });
                    }
                    
                    // The output itself will be recalculated by the useEffect, so we set it to null briefly to avoid double click glitch visually, 
                    // though strictly React state update batching handles logic.
                    // setCraftOutput(null); 
                }
            }
            return;
        }

        const list = location === 'inventory' ? inventory : craftingGrid;
        const setList = location === 'inventory' ? setInventory : setCraftingGrid;
        const item = list[index];

        if (button === 2) {
            if (!cursorItem && item) {
                const takeCount = Math.ceil(item.count / 2);
                const remainCount = item.count - takeCount;

                setCursorItem({ ...item, count: takeCount });
                
                const newList = [...list];
                if (remainCount > 0) {
                    newList[index] = { ...item, count: remainCount };
                } else {
                    newList[index] = null;
                }
                setList(newList);
            } else if (cursorItem && !item) {
                const newList = [...list];
                newList[index] = { ...cursorItem, count: 1 };
                setList(newList);

                if (cursorItem.count > 1) {
                    setCursorItem({ ...cursorItem, count: cursorItem.count - 1 });
                } else {
                    setCursorItem(null);
                }
            } else if (cursorItem && item) {
                if (cursorItem.type === item.type) {
                    const newList = [...list];
                    newList[index] = { ...item, count: item.count + 1 };
                    setList(newList);

                    if (cursorItem.count > 1) {
                        setCursorItem({ ...cursorItem, count: cursorItem.count - 1 });
                    } else {
                        setCursorItem(null);
                    }
                } 
            }
            return;
        }

        if (!cursorItem) {
            if (item) {
                setCursorItem(item);
                const newList = [...list];
                newList[index] = null;
                setList(newList);
            }
        } else {
            if (!item) {
                const newList = [...list];
                newList[index] = cursorItem;
                setList(newList);
                setCursorItem(null);
            } else {
                if (item.type === cursorItem.type) {
                    const newList = [...list];
                    newList[index] = { ...item, count: item.count + cursorItem.count };
                    setList(newList);
                    setCursorItem(null);
                } else {
                    const newList = [...list];
                    newList[index] = cursorItem;
                    setList(newList);
                    setCursorItem(item);
                }
            }
        }
    };

    const renderSlot = (item: ItemStack | null, idx: number, location: 'inventory' | 'crafting' | 'output', isSelected = false) => (
        <div 
            key={idx}
            onMouseDown={(e) => {
                e.preventDefault(); 
                e.stopPropagation();
                handleSlotClick(idx, location, e.button);
            }}
            onContextMenu={(e) => e.preventDefault()}
            className={`w-10 h-10 bg-gray-800/80 border-2 relative flex items-center justify-center cursor-pointer select-none
                ${isSelected ? 'border-yellow-400 bg-white/10' : 'border-gray-600 hover:bg-white/5'}
            `}
        >
            {item && (
                <div className="w-8 h-8 pointer-events-none">
                    <BlockIcon type={item.type} images={images} />
                    {item.count > 1 && (
                        <span className="absolute bottom-0 right-0 text-[10px] text-white font-bold bg-black/50 px-0.5 rounded">
                            {item.count}
                        </span>
                    )}
                </div>
            )}
        </div>
    );

    if (!isOpen) {
        return (
            <>
                {/* HUD Overlay */}
                <div className="absolute bottom-20 left-1/2 transform -translate-x-1/2 flex flex-col items-center pointer-events-none z-20 w-[400px]">
                    
                    <div 
                        className={`text-yellow-400 font-bold text-lg mb-2 transition-opacity duration-500 ease-out ${toastItem.visible ? 'opacity-100' : 'opacity-0'}`} 
                        style={{ textShadow: '2px 2px 0 #000' }}
                    >
                        {toastItem.name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                    </div>

                    {/* Stats Bars */}
                    <div className="w-full flex justify-between px-2 mb-1 bg-black/20 rounded p-1">
                        {/* Hearts */}
                        <div className="flex gap-0.5">
                             {Array(10).fill(0).map((_, i) => {
                                 // i=0 -> needs health 1 or 2
                                 // i=1 -> needs health 3 or 4
                                 const heartValue = (i + 1) * 2;
                                 const isFull = health >= heartValue;
                                 const isHalf = health === heartValue - 1;
                                 
                                 return (
                                     <div key={i} className="relative w-4 h-4">
                                          {/* Empty Heart Background */}
                                         <Heart className="w-4 h-4 text-black/50 absolute top-0 left-0" />
                                         
                                         {/* Full/Half Heart */}
                                         {(isFull || isHalf) && (
                                            <div className="overflow-hidden absolute top-0 left-0 w-full h-full">
                                                <Heart 
                                                    className={`w-4 h-4 text-red-600 fill-red-600 ${health <= 6 && 'animate-pulse'}`} 
                                                    style={{ clipPath: isHalf ? 'inset(0 50% 0 0)' : 'none' }}
                                                />
                                            </div>
                                         )}
                                     </div>
                                 );
                             })}
                        </div>
                        {/* Hunger */}
                        <div className="flex gap-0.5">
                             {Array(10).fill(0).map((_, i) => {
                                 const foodValue = (i + 1) * 2;
                                 const isFull = hunger >= foodValue;
                                 const isHalf = hunger === foodValue - 1;

                                 return (
                                    <div key={i} className="relative w-4 h-4">
                                        <Drumstick className="w-4 h-4 text-black/50 absolute top-0 left-0" />
                                        {(isFull || isHalf) && (
                                            <div className="overflow-hidden absolute top-0 left-0 w-full h-full">
                                                <Drumstick 
                                                    className={`w-4 h-4 text-orange-700 fill-orange-500 ${hunger <= 6 && 'animate-pulse'}`}
                                                    style={{ clipPath: isHalf ? 'inset(0 50% 0 0)' : 'none' }}
                                                />
                                            </div>
                                        )}
                                    </div>
                                 );
                             })}
                        </div>
                    </div>
                </div>

                {/* Hotbar */}
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-1 p-1 bg-gray-900/50 rounded-lg border border-gray-700 pointer-events-auto shadow-xl">
                    {inventory.slice(0, 9).map((item, i) => (
                        <div 
                            key={i} 
                            onMouseDown={() => setActiveSlot(i)}
                            className={`w-12 h-12 border-2 relative flex items-center justify-center cursor-pointer transition-colors ${activeSlot === i ? 'border-yellow-400 bg-white/10' : 'border-gray-600 hover:bg-white/5'} bg-gray-900/80 overflow-hidden`}
                        >
                            {item && (
                                <div className="w-8 h-8 pointer-events-none">
                                    <BlockIcon 
                                        type={item.type} 
                                        images={images} 
                                        scale={activeSlot === i ? 0.75 : 0.55}
                                    />
                                    {item.count > 1 && (
                                        <span className="absolute bottom-0 right-0 text-[10px] text-white font-bold bg-black/50 px-0.5 rounded z-10">
                                            {item.count}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </>
        );
    }

    return (
        <div className="absolute inset-0 bg-black/70 z-50 flex items-center justify-center pointer-events-auto" onContextMenu={(e) => e.preventDefault()}>
            <div className="bg-gray-800 p-6 rounded-lg shadow-2xl border border-gray-600 w-[500px]">
                <h2 className="text-white text-xl mb-4 font-bold">Crafting</h2>
                
                <div className="flex gap-8 mb-6 justify-center items-center">
                    <div className="grid grid-cols-2 gap-1 p-2 bg-gray-700 rounded">
                        {craftingGrid.map((item, i) => renderSlot(item, i, 'crafting'))}
                    </div>
                    <div className="text-white text-2xl">→</div>
                    <div className="p-2 bg-gray-700 rounded">
                         {renderSlot(craftOutput, 0, 'output')}
                    </div>
                </div>

                <h2 className="text-white text-xl mb-2 font-bold">Inventory</h2>
                
                <div className="bg-gray-700 p-3 rounded">
                    <div className="grid grid-cols-9 gap-1 mb-4">
                        {inventory.slice(9, 36).map((item, i) => renderSlot(item, i + 9, 'inventory'))}
                    </div>
                    
                    <div className="grid grid-cols-9 gap-1 pt-2 border-t border-gray-600">
                         {inventory.slice(0, 9).map((item, i) => renderSlot(item, i, 'inventory', activeSlot === i))}
                    </div>
                </div>

                <p className="text-gray-400 text-sm mt-4 text-center">Press 'E' to close</p>
            </div>

            {cursorItem && (
                <div 
                    className="fixed pointer-events-none z-[60]"
                    style={{ 
                        left: mousePos.current.x - 20, 
                        top: mousePos.current.y - 20,
                        width: '40px',
                        height: '40px'
                    }}
                >
                     <BlockIcon type={cursorItem.type} images={images} />
                     <span className="absolute bottom-0 right-0 text-xs text-white font-bold bg-black/50 px-0.5">{cursorItem.count}</span>
                </div>
            )}
        </div>
    );
};
