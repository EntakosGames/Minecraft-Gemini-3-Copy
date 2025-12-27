import React, { useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import * as THREE from 'three';
import { raycastVoxel } from '../utils/raycast';
import { WorldData } from '../types';

interface SelectionHighlightProps {
    isLocked: boolean;
    breakProgress: number;
    materials: any;
    worldDataRef: React.MutableRefObject<WorldData>;
}

const MAX_INTERACTION_DISTANCE = 6;

export const SelectionHighlight: React.FC<SelectionHighlightProps> = ({ isLocked, breakProgress, materials, worldDataRef }) => {
    const { camera } = useThree();
    const ref = useRef<THREE.Group>(null);
    const crackMeshRef = useRef<THREE.Mesh>(null);
    
    // Helper vector to avoid GC
    const dir = useRef(new THREE.Vector3());

    useFrame(() => {
        if (!ref.current) return;
        
        if (!isLocked) {
            ref.current.visible = false;
            return;
        }

        // Get direction from camera
        camera.getWorldDirection(dir.current);

        // Fast Voxel Raycast - Ignoring 'water' blocks so we can select blocks behind/under water
        const hit = raycastVoxel(
            camera.position, 
            dir.current, 
            MAX_INTERACTION_DISTANCE, 
            worldDataRef.current,
            ['water'] // Ignore water
        );

        if (hit) {
            ref.current.visible = true;
            ref.current.position.set(hit.position[0], hit.position[1], hit.position[2]);
            
            // Slightly offset crack mesh to avoid z-fighting
            if (crackMeshRef.current && materials && materials.cracks) {
                if (breakProgress > 0) {
                    crackMeshRef.current.visible = true;
                    const stage = Math.floor(breakProgress * 9);
                    const safeStage = Math.max(0, Math.min(9, stage));
                    crackMeshRef.current.material = materials.cracks[safeStage];
                } else {
                    crackMeshRef.current.visible = false;
                }
            }
        } else {
            ref.current.visible = false;
            if (crackMeshRef.current) crackMeshRef.current.visible = false;
        }
    });

    return (
        <group ref={ref}>
            {/* Selection Box */}
            <mesh userData={{ ignoreRaycast: true }}>
                 <boxGeometry args={[1.005, 1.005, 1.005]} />
                 <meshBasicMaterial color="black" wireframe transparent opacity={0.3} />
            </mesh>
            {/* Edges for extra visibility */}
            <mesh userData={{ ignoreRaycast: true }}>
                 <boxGeometry args={[1, 1, 1]} />
                 <Edges color="white" threshold={15} scale={1.002} />
                 <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            {/* Crack Overlay */}
            <mesh ref={crackMeshRef} userData={{ ignoreRaycast: true }} scale={[1.01, 1.01, 1.01]}>
                <boxGeometry args={[1, 1, 1]} />
                <meshBasicMaterial transparent opacity={0} /> 
            </mesh>
        </group>
    );
};
