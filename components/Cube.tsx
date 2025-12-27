import React, { useState } from 'react';
import * as THREE from 'three';
import { Edges } from '@react-three/drei';

interface CubeProps {
  position: [number, number, number];
  material: THREE.Material | THREE.Material[];
}

// Optimization: We use React.memo to prevent re-renders of cubes that haven't changed.
// Since materials and positions are stable or handled by parent, this helps performance.
export const CubeWithEdges: React.FC<CubeProps> = React.memo(({ position, material }) => {
  const [hover, setHover] = useState(false);

  return (
    <mesh
      position={position}
      material={material}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
      onPointerOut={(e) => { e.stopPropagation(); setHover(false); }}
    >
      <boxGeometry args={[1, 1, 1]} />
      {hover && <Edges color="white" threshold={15} />}
    </mesh>
  );
});
