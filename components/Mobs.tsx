
import React, { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Mob, WorldData } from '../types';

interface MobsProps {
    mobs: Mob[];
    materials: Record<string, THREE.Material | THREE.Material[]>;
    worldDataRef: React.MutableRefObject<WorldData>;
}

interface MobEntityProps {
    mob: Mob;
    materials: any;
    worldDataRef: React.MutableRefObject<WorldData>;
}

// Reusable vector to avoid GC
const _diff = new THREE.Vector3();

const MobEntity: React.FC<MobEntityProps> = ({ mob, materials, worldDataRef }) => {
    const group = useRef<THREE.Group>(null);
    const time = useRef(Math.random() * 100);
    const targetPos = useRef<THREE.Vector3 | null>(null);
    const isMoving = useRef(false);
    
    // AI Throttling
    const nextThinkTime = useRef(0);
    const { camera } = useThree();

    // Leg Refs
    const leg1 = useRef<THREE.Mesh>(null);
    const leg2 = useRef<THREE.Mesh>(null);
    const leg3 = useRef<THREE.Mesh>(null);
    const leg4 = useRef<THREE.Mesh>(null);

    useFrame((state, delta) => {
        if (!group.current) return;

        // Distance Culling: Don't update mobs far away
        const distToPlayerSq = camera.position.distanceToSquared(group.current.position);
        if (distToPlayerSq > 64 * 64) {
            return; // Skip update
        }

        time.current += delta;
        const now = state.clock.elapsedTime;

        // AI Logic Throttling: Only decide to change path every ~1.5 seconds
        if (now > nextThinkTime.current) {
            nextThinkTime.current = now + 1.0 + Math.random(); // Randomize to prevent sync stutter

             if (!targetPos.current) {
                if (Math.random() < 0.3) { // 30% chance to pick new target when idle
                    const r = 4;
                    const tx = group.current.position.x + (Math.random() - 0.5) * r * 2;
                    const tz = group.current.position.z + (Math.random() - 0.5) * r * 2;
                    targetPos.current = new THREE.Vector3(tx, group.current.position.y, tz);
                    isMoving.current = true;
                } else {
                    isMoving.current = false;
                }
            }
        }

        // Physics / Movement Update (Per Frame)
        if (targetPos.current) {
            const pos = group.current.position;
            
            _diff.subVectors(targetPos.current, pos);
            _diff.y = 0;
            const dist = _diff.length();

            if (dist < 0.2) {
                targetPos.current = null;
                isMoving.current = false;
            } else {
                _diff.normalize();
                
                // Collision Check (Look ahead)
                const nextX = Math.floor(pos.x + _diff.x * 0.6);
                const nextZ = Math.floor(pos.z + _diff.z * 0.6);
                const nextY = Math.floor(pos.y); // Foot level
                
                const blockInFront = worldDataRef.current[`${nextX},${nextY},${nextZ}`];
                const blockBelowFront = worldDataRef.current[`${nextX},${nextY-1},${nextZ}`];

                if ((blockInFront && blockInFront !== 'water' && blockInFront !== 'leaves') || !blockBelowFront) {
                    // Wall or cliff, stop immediately
                    targetPos.current = null;
                    isMoving.current = false;
                } else {
                    // Move
                    pos.addScaledVector(_diff, delta * 1.5); // Speed 1.5
                    group.current.lookAt(targetPos.current.x, pos.y, targetPos.current.z);
                }
            }
        }
        
        // Animation
        if (isMoving.current) {
            const speed = 10;
            const t = time.current * speed;
            if(leg1.current) leg1.current.rotation.x = Math.sin(t) * 0.5;
            if(leg2.current) leg2.current.rotation.x = Math.sin(t + Math.PI) * 0.5;
            if(leg3.current) leg3.current.rotation.x = Math.sin(t + Math.PI) * 0.5;
            if(leg4.current) leg4.current.rotation.x = Math.sin(t) * 0.5;
        } else {
            if(leg1.current) leg1.current.rotation.x = 0;
            if(leg2.current) leg2.current.rotation.x = 0;
            if(leg3.current) leg3.current.rotation.x = 0;
            if(leg4.current) leg4.current.rotation.x = 0;
        }
    });

    const bodyMat = useMemo(() => {
        if (mob.type === 'cow') return materials.cow_skin;
        if (mob.type === 'pig') return materials.pig_skin;
        if (mob.type === 'sheep') return materials.sheep_skin;
        return materials.dirt;
    }, [mob.type, materials]);

    const headMat = useMemo(() => {
        if (mob.type === 'cow') return materials.cow_head; 
        if (mob.type === 'pig') return materials.pig_head;
        if (mob.type === 'sheep') return materials.sheep_head_full;
        return bodyMat;
    }, [mob.type, bodyMat, materials]);

    const legMat = useMemo(() => {
         if (mob.type === 'sheep') return materials.sheep_head_base; // Sheep legs are skin colored usually
         if (mob.type === 'cow') return materials.cow_skin;
         if (mob.type === 'pig') return materials.pig_skin;
         return bodyMat;
    }, [mob.type, materials, bodyMat]);

    // Model Dimensions
    let bodySize = [0.9, 0.9, 1.3]; // w, h, l
    let headSize = [0.7, 0.7, 0.7];
    let legSize = [0.25, 0.8, 0.25];
    let legY = -0.6;
    let headY = 0.8;
    let headZ = 0.8;

    if (mob.type === 'pig') {
        bodySize = [0.7, 0.7, 1.1];
        legSize = [0.2, 0.5, 0.2];
        legY = -0.4;
        headY = 0.5;
        headZ = 0.7;
    }

    return (
        <group ref={group} position={mob.pos}>
            {/* Body */}
            <mesh material={bodyMat} position={[0, 0.2, 0]}>
                <boxGeometry args={[bodySize[0], bodySize[1], bodySize[2]] as [number, number, number]} />
            </mesh>
            {/* Head */}
            <mesh material={headMat} position={[0, headY, headZ]}>
                <boxGeometry args={[headSize[0], headSize[1], headSize[2]] as [number, number, number]} />
            </mesh>
            {/* Legs */}
            <mesh ref={leg1} material={legMat} position={[-0.25, legY, 0.4]}>
                <boxGeometry args={[legSize[0], legSize[1], legSize[2]] as [number, number, number]} />
            </mesh>
            <mesh ref={leg2} material={legMat} position={[0.25, legY, 0.4]}>
                 <boxGeometry args={[legSize[0], legSize[1], legSize[2]] as [number, number, number]} />
            </mesh>
            <mesh ref={leg3} material={legMat} position={[-0.25, legY, -0.4]}>
                 <boxGeometry args={[legSize[0], legSize[1], legSize[2]] as [number, number, number]} />
            </mesh>
            <mesh ref={leg4} material={legMat} position={[0.25, legY, -0.4]}>
                 <boxGeometry args={[legSize[0], legSize[1], legSize[2]] as [number, number, number]} />
            </mesh>
        </group>
    );
};

export const Mobs: React.FC<MobsProps> = ({ mobs, materials, worldDataRef }) => {
    return (
        <>
            {mobs.map(mob => (
                <MobEntity key={mob.id} mob={mob} materials={materials} worldDataRef={worldDataRef} />
            ))}
        </>
    );
};
