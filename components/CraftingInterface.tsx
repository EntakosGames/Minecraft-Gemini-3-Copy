import React from 'react';
import { TextureType } from '../types';
import { X, Hammer } from 'lucide-react';

// Define the shape of recipes used in this specific interface (List-based crafting)
interface SimpleRecipe {
    result: TextureType;
    count: number;
    ingredients: Partial<Record<TextureType, number>>;
}

interface CraftingInterfaceProps {
    isOpen: boolean;
    onClose: () => void;
    inventory: Record<TextureType, number>;
    onCraft: (recipe: SimpleRecipe) => void;
}

const RECIPES: SimpleRecipe[] = [
    { result: 'plank', count: 4, ingredients: { log: 1 } },
    { result: 'wood', count: 4, ingredients: { log: 1 } },
    { result: 'brick', count: 1, ingredients: { dirt: 2, stone: 1 } },
    { result: 'glass', count: 1, ingredients: { sand: 1 } },
    { result: 'diamond', count: 1, ingredients: { stone: 8, wood: 1 } }, // Cheat recipe for fun
];

export const CraftingInterface: React.FC<CraftingInterfaceProps> = ({ isOpen, onClose, inventory, onCraft }) => {
    if (!isOpen) return null;

    const canCraft = (recipe: SimpleRecipe) => {
        for (const [ing, count] of Object.entries(recipe.ingredients)) {
            if ((inventory[ing as TextureType] || 0) < (count || 0)) return false;
        }
        return true;
    };

    return (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 z-50">
            <div className="bg-gray-800 rounded-xl border-2 border-gray-600 p-6 w-[400px] text-white shadow-2xl">
                <div className="flex justify-between items-center mb-6 pb-2 border-b border-gray-600">
                    <div className="flex items-center gap-2 text-yellow-400">
                        <Hammer className="w-5 h-5" />
                        <h2 className="font-bold text-xl">Crafting</h2>
                    </div>
                    <button onClick={onClose} className="hover:bg-gray-700 p-1 rounded">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="grid gap-2">
                    {RECIPES.map((recipe, idx) => {
                        const craftable = canCraft(recipe);
                        return (
                            <button
                                key={idx}
                                disabled={!craftable}
                                onClick={() => onCraft(recipe)}
                                className={`flex justify-between items-center p-3 rounded border border-gray-700 transition-all ${
                                    craftable 
                                    ? 'bg-gray-700 hover:bg-gray-600 hover:border-yellow-500 cursor-pointer' 
                                    : 'bg-gray-900/50 opacity-50 cursor-not-allowed'
                                }`}
                            >
                                <div className="flex items-center gap-3">
                                    <div 
                                        className="w-8 h-8 rounded border border-gray-500 bg-cover"
                                        style={{ 
                                            backgroundColor: recipe.result === 'leaves' ? '#2e7d32' : undefined, 
                                            background: recipe.result === 'grass' ? '#4caf50' : 
                                                        recipe.result === 'dirt' ? '#5d4037' : 
                                                        recipe.result === 'stone' ? '#757575' : 
                                                        recipe.result === 'wood' ? '#a1887f' : 
                                                        recipe.result === 'plank' ? '#ccb98d' : 
                                                        recipe.result === 'sand' ? '#e1c699' : 
                                                        recipe.result === 'brick' ? '#8d6e63' : 
                                                        '#333'
                                        }}
                                    />
                                    <span className="font-bold capitalize">{recipe.result} <span className="text-gray-400 text-xs">x{recipe.count}</span></span>
                                </div>
                                <div className="flex gap-1 text-xs text-gray-400">
                                    {Object.entries(recipe.ingredients).map(([ing, count]) => (
                                        <span key={ing} className={inventory[ing as TextureType] >= (count || 0) ? 'text-green-400' : 'text-red-400'}>
                                            {count} {ing}
                                        </span>
                                    ))}
                                </div>
                            </button>
                        );
                    })}
                </div>
                
                <p className="mt-4 text-xs text-center text-gray-500">Press 'E' to close</p>
            </div>
        </div>
    );
};