import * as THREE from 'three';
import { WorldData, TextureType } from '../types';

interface HitResult {
    position: [number, number, number]; // The integer coordinates of the hit block
    normal: [number, number, number];   // The normal of the face hit
    distance: number;
}

/**
 * Fast Voxel Raycasting using DDA (Digital Differential Analyzer) algorithm.
 * Checks purely against the world data grid, avoiding expensive mesh intersections.
 * 
 * @param ignoreTypes - List of texture types to pass through (e.g. ['water'])
 */
export const raycastVoxel = (
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  maxDistance: number,
  worldData: WorldData,
  ignoreTypes: TextureType[] = []
): HitResult | null => {
  // Blocks are centered at integer coordinates (e.g., 0,0,0).
  // This means their boundaries are at -0.5, 0.5, 1.5, etc.
  // Standard DDA works on a grid starting at 0, 1, 2.
  // We offset the origin by 0.5 to map the block boundaries to the integer grid lines used by DDA.
  const startX = origin.x + 0.5;
  const startY = origin.y + 0.5;
  const startZ = origin.z + 0.5;

  let t = 0.0;
  
  // Voxel coordinates in the shifted grid (which correspond exactly to World Integer Coordinates)
  let ix = Math.floor(startX);
  let iy = Math.floor(startY);
  let iz = Math.floor(startZ);

  const stepX = direction.x > 0 ? 1 : -1;
  const stepY = direction.y > 0 ? 1 : -1;
  const stepZ = direction.z > 0 ? 1 : -1;

  // Direction vector components (avoid division by zero)
  const dx = direction.x === 0 ? 1e-10 : direction.x;
  const dy = direction.y === 0 ? 1e-10 : direction.y;
  const dz = direction.z === 0 ? 1e-10 : direction.z;

  const txDelta = Math.abs(1 / dx);
  const tyDelta = Math.abs(1 / dy);
  const tzDelta = Math.abs(1 / dz);

  // Distance to nearest voxel boundary
  const xDist = stepX > 0 ? (ix + 1 - startX) : (startX - ix);
  const yDist = stepY > 0 ? (iy + 1 - startY) : (startY - iy);
  const zDist = stepZ > 0 ? (iz + 1 - startZ) : (startZ - iz);

  let txMax = (txDelta < Infinity) ? txDelta * xDist : Infinity;
  let tyMax = (tyDelta < Infinity) ? tyDelta * yDist : Infinity;
  let tzMax = (tzDelta < Infinity) ? tzDelta * zDist : Infinity;

  let steppedIndex = -1;

  const ignoreSet = new Set(ignoreTypes);

  while (t <= maxDistance) {
    // Check if current voxel exists in world data
    const key = `${ix},${iy},${iz}`;
    const type = worldData[key];
    
    if (type && !ignoreSet.has(type)) {
      return {
        position: [ix, iy, iz],
        normal: [
          steppedIndex === 0 ? -stepX : 0,
          steppedIndex === 1 ? -stepY : 0,
          steppedIndex === 2 ? -stepZ : 0,
        ],
        distance: t
      };
    }

    // Advance to next voxel
    if (txMax < tyMax) {
      if (txMax < tzMax) {
        ix += stepX;
        t = txMax;
        txMax += txDelta;
        steppedIndex = 0;
      } else {
        iz += stepZ;
        t = tzMax;
        tzMax += tzDelta;
        steppedIndex = 2;
      }
    } else {
      if (tyMax < tzMax) {
        iy += stepY;
        t = tyMax;
        tyMax += tyDelta;
        steppedIndex = 1;
      } else {
        iz += stepZ;
        t = tzMax;
        tzMax += tzDelta;
        steppedIndex = 2;
      }
    }
  }

  return null;
};
