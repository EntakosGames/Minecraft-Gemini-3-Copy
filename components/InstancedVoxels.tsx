
import React, { useEffect, useRef, useMemo } from 'react';
import * as THREE from 'three';
import { Cube, TextureType, RenderData } from '../types';

interface InstancedVoxelsProps {
  renderData: RenderData;
  materials: Record<string, THREE.Material | THREE.Material[]>;
}

// Geometries for each face, pre-rotated to face the correct direction relative to block center (0,0,0)
const createFaceGeometries = () => {
    const geoPX = new THREE.PlaneGeometry(1, 1);
    geoPX.rotateY(Math.PI / 2);
    geoPX.translate(0.5, 0, 0);

    const geoNX = new THREE.PlaneGeometry(1, 1);
    geoNX.rotateY(-Math.PI / 2);
    geoNX.translate(-0.5, 0, 0);

    const geoPY = new THREE.PlaneGeometry(1, 1);
    geoPY.rotateX(-Math.PI / 2);
    geoPY.translate(0, 0.5, 0);

    const geoNY = new THREE.PlaneGeometry(1, 1);
    geoNY.rotateX(Math.PI / 2);
    geoNY.translate(0, -0.5, 0);

    const geoPZ = new THREE.PlaneGeometry(1, 1);
    geoPZ.translate(0, 0, 0.5);

    const geoNZ = new THREE.PlaneGeometry(1, 1);
    geoNZ.rotateY(Math.PI);
    geoNZ.translate(0, 0, -0.5);

    return [geoPX, geoNX, geoPY, geoNY, geoPZ, geoNZ];
};

const FaceGroup = React.memo(({ list, material, geometry }: { list: Cube[], material: THREE.Material, geometry: THREE.BufferGeometry }) => {
    const meshRef = useRef<THREE.InstancedMesh>(null);
    
    useEffect(() => {
        if (!meshRef.current) return;
        
        const count = list.length;
        if (count === 0) {
            meshRef.current.count = 0;
            return;
        }

        const mesh = meshRef.current;
        const array = mesh.instanceMatrix.array as Float32Array;

        // DIRECT BUFFER MANIPULATION
        // Bypassing THREE.Object3D, Matrix4, Vector3 overhead entirely.
        // We act like a C++ engine writing directly to memory.
        // Matrix4 structure is column-major:
        // 0  4  8  12 (tx)
        // 1  5  9  13 (ty)
        // 2  6  10 14 (tz)
        // 3  7  11 15 (1)
        
        // Since blocks have identity rotation (0,0,0) and scale (1,1,1),
        // the matrix is constant zeros and ones, except for positions.
        
        for (let i = 0; i < count; i++) {
            const offset = i * 16;
            const cube = list[i];
            
            // Rotation / Scale columns (Identity)
            array[offset] = 1;      array[offset+1] = 0;  array[offset+2] = 0;  array[offset+3] = 0;
            array[offset+4] = 0;    array[offset+5] = 1;  array[offset+6] = 0;  array[offset+7] = 0;
            array[offset+8] = 0;    array[offset+9] = 0;  array[offset+10] = 1; array[offset+11] = 0;
            
            // Position column (Translation)
            array[offset+12] = cube.pos[0];
            array[offset+13] = cube.pos[1];
            array[offset+14] = cube.pos[2];
            array[offset+15] = 1;
        }
        
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
        
    }, [list]); 

    if (list.length === 0) return null;

    return (
        <instancedMesh 
            ref={meshRef} 
            args={[geometry, undefined, list.length]}
            frustumCulled={true}
            material={material}
        />
    );
});

export const InstancedVoxels: React.FC<InstancedVoxelsProps> = React.memo(({ renderData, materials }) => {
  const geometries = useMemo(() => createFaceGeometries(), []);
  
  // Optimization: Memoize keys to avoid re-calculating on every render if materials don't change
  const textureKeys = useMemo(() => Object.keys(materials).filter(k => k !== 'cracks') as TextureType[], [materials]);

  return (
    <group>
      {textureKeys.map((tex) => {
          const faceLists = renderData[tex];
          if (!faceLists) return null;

          const mat = materials[tex];
          
          // 0: px, 1: nx, 2: py, 3: ny, 4: pz, 5: nz
          return geometries.map((geo, faceIndex) => {
             const list = faceLists[faceIndex];
             if (!list || list.length === 0) return null;

             // Handle multi-material (like grass) vs single material
             let faceMat: THREE.Material;
             if (Array.isArray(mat)) {
                 faceMat = mat[faceIndex]; // Use specific face material
             } else {
                 faceMat = mat; // Use global material
             }

             return (
                <FaceGroup 
                    key={`${tex}-${faceIndex}`} 
                    list={list} 
                    material={faceMat} 
                    geometry={geo}
                />
             );
          });
      })}
    </group>
  );
});
