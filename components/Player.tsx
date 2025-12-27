
import React, { useRef, useEffect, useState } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useKeyboard } from '../hooks/useKeyboard';
import { WorldData, TextureType } from '../types';

const WALKING_SPEED = 5.0;
const JUMP_FORCE = 7.0;
const GRAVITY = 20.0;

// Underwater Constants
const WATER_SPEED_MULTIPLIER = 0.5;
const WATER_GRAVITY_MULTIPLIER = 0.2;
const SWIM_FORCE = 8.0;

const PLAYER_RADIUS = 0.25;

// List of items that should render as tools/flat items instead of blocks
const FLAT_ITEMS: TextureType[] = [
    'wood_pickaxe', 'stone_pickaxe', 'iron_pickaxe', 'gold_pickaxe', 'diamond_pickaxe',
    'wood_sword', 'stone_sword', 'iron_sword', 'gold_sword', 'diamond_sword',
    'wood_shovel', 'stone_shovel', 'iron_shovel', 'gold_shovel', 'diamond_shovel',
    'stick', 'coal', 'iron_ingot', 'gold_ingot'
];

interface PlayerProps {
  worldDataRef: React.MutableRefObject<WorldData>;
  inventory: Record<TextureType, number>;
  activeTexture: TextureType | null;
  materials: Record<string, THREE.Material | THREE.Material[]> | null;
  setIsUnderwater: (val: boolean) => void;
}

// Reusable vectors to prevent GC
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _inputDir = new THREE.Vector3();
const _pos = new THREE.Vector3();

export const Player: React.FC<PlayerProps> = ({ worldDataRef, inventory, activeTexture, materials, setIsUnderwater }) => {
  const { camera } = useThree();
  const { moveForward, moveBackward, moveLeft, moveRight, jump } = useKeyboard();
  
  const velocity = useRef(new THREE.Vector3(0, 0, 0));
  const isGrounded = useRef(false);
  const isUnderwaterRef = useRef(false);
  const bobbingTime = useRef(0);
  const handRef = useRef<THREE.Group>(null);
  const itemMeshRef = useRef<THREE.Mesh>(null);
  const isMouseDown = useRef(false);
  
  const swingProgress = useRef(0);
  const isSwinging = useRef(false);
  
  useEffect(() => {
      const onMouseDown = () => { isMouseDown.current = true; };
      const onMouseUp = () => { isMouseDown.current = false; };
      
      window.addEventListener('mousedown', onMouseDown);
      window.addEventListener('mouseup', onMouseUp);
      
      return () => {
          window.removeEventListener('mousedown', onMouseDown);
          window.removeEventListener('mouseup', onMouseUp);
      };
  }, []);

  const checkCollision = (newPos: THREE.Vector3, ignoreY = false) => {
    const pMinX = newPos.x - PLAYER_RADIUS;
    const pMaxX = newPos.x + PLAYER_RADIUS;
    const pMinZ = newPos.z - PLAYER_RADIUS;
    const pMaxZ = newPos.z + PLAYER_RADIUS;
    
    const pMinY = newPos.y - 1.6 + (ignoreY ? 0.1 : 0); 
    const pMaxY = newPos.y + 0.1;

    const startX = Math.floor(pMinX - 0.5) + 1;
    const endX = Math.ceil(pMaxX + 0.5) - 1;
    const startY = Math.floor(pMinY - 0.5) + 1;
    const endY = Math.ceil(pMaxY + 0.5) - 1;
    const startZ = Math.floor(pMinZ - 0.5) + 1;
    const endZ = Math.ceil(pMaxZ + 0.5) - 1;

    for (let x = startX; x <= endX; x++) {
      for (let y = startY; y <= endY; y++) {
        for (let z = startZ; z <= endZ; z++) {
            const block = worldDataRef.current[`${x},${y},${z}`];
            if (block && block !== 'water' && block !== 'torch') {
                return true;
            }
        }
      }
    }
    return false;
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);

    const headX = Math.floor(camera.position.x + 0.5);
    const headY = Math.floor(camera.position.y - 0.2 + 0.5);
    const headZ = Math.floor(camera.position.z + 0.5);
    const headBlock = worldDataRef.current[`${headX},${headY},${headZ}`];
    
    const isUnderwater = headBlock === 'water';
    if (isUnderwater !== isUnderwaterRef.current) {
        isUnderwaterRef.current = isUnderwater;
        setIsUnderwater(isUnderwater);
    }

    const currentGravity = isUnderwater ? GRAVITY * WATER_GRAVITY_MULTIPLIER : GRAVITY;
    const currentSpeed = isUnderwater ? WALKING_SPEED * WATER_SPEED_MULTIPLIER : WALKING_SPEED;

    velocity.current.y -= currentGravity * dt;
    
    if (isUnderwater) {
        velocity.current.y *= 0.9;
        velocity.current.x *= 0.9; 
        velocity.current.z *= 0.9;
    }

    // Optimization: Use set/copy/normalize to avoid GC
    _forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _forward.y = 0;
    _forward.normalize();
    
    _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    _right.y = 0;
    _right.normalize();

    _inputDir.set(0,0,0);
    if (moveForward) _inputDir.add(_forward);
    if (moveBackward) _inputDir.sub(_forward);
    if (moveRight) _inputDir.add(_right);
    if (moveLeft) _inputDir.sub(_right);

    const isMoving = _inputDir.lengthSq() > 0;

    if (isMoving) {
      _inputDir.normalize();
      velocity.current.x = _inputDir.x * currentSpeed;
      velocity.current.z = _inputDir.z * currentSpeed;
      
      if (isGrounded.current || isUnderwater) {
        bobbingTime.current += dt * (isUnderwater ? 8 : 15);
        camera.position.y += Math.sin(bobbingTime.current) * 0.005;
      }
    } else {
      if (!isUnderwater) {
          velocity.current.x = 0;
          velocity.current.z = 0;
      }
    }

    if (jump) {
        if (isUnderwater) {
             velocity.current.y = SWIM_FORCE;
        } else if (isGrounded.current) {
             velocity.current.y = JUMP_FORCE;
             isGrounded.current = false;
        }
    }

    _pos.copy(camera.position);
    
    _pos.x += velocity.current.x * dt;
    if (checkCollision(_pos, true)) {
      _pos.x -= velocity.current.x * dt;
      velocity.current.x = 0;
    }

    _pos.z += velocity.current.z * dt;
    if (checkCollision(_pos, true)) {
      _pos.z -= velocity.current.z * dt;
      velocity.current.z = 0;
    }

    _pos.y += velocity.current.y * dt;
    if (checkCollision(_pos, false)) {
      _pos.y -= velocity.current.y * dt;
      if (velocity.current.y < 0) {
        isGrounded.current = true;
      }
      velocity.current.y = 0;
    } else {
      isGrounded.current = false;
    }

    if (_pos.y < -30) {
        _pos.y = 20;
        _pos.x = 0;
        _pos.z = 0;
        velocity.current.y = 0;
    }

    camera.position.copy(_pos);

    // --- Hand Animation ---
    if (handRef.current) {
        // Reset base position relative to camera
        handRef.current.position.copy(camera.position);
        handRef.current.quaternion.copy(camera.quaternion);
        
        const isFlatItem = activeTexture && FLAT_ITEMS.includes(activeTexture);

        // Base offset
        if (isFlatItem) {
            // Tool position
            handRef.current.translateZ(-0.5);
            handRef.current.translateX(0.4);
            handRef.current.translateY(-0.35);
            
            // Initial tool rotation to look like holding a sword/pickaxe
            handRef.current.rotateX(0); 
            handRef.current.rotateY(-0.2);
            handRef.current.rotateZ(0.2);
        } else {
            // Block position
            handRef.current.translateZ(-0.5);
            handRef.current.translateX(0.35);
            handRef.current.translateY(-0.4);
        }
        
        // Bobbing
        const bobOffset = ((isGrounded.current || isUnderwater) && isMoving) ? Math.sin(bobbingTime.current) * 0.02 : 0;
        handRef.current.translateY(bobOffset);
        
        // Swing
        if (isMouseDown.current && !isSwinging.current) {
            isSwinging.current = true;
            swingProgress.current = 0;
        }

        let swingRot = 0;
        if (isSwinging.current) {
            swingProgress.current += dt * (isUnderwater ? 8 : 15);
            const s = swingProgress.current;
            swingRot = Math.sin(s) * 0.8; 
            
            if (s > Math.PI) {
                if (isMouseDown.current) {
                    swingProgress.current = 0;
                } else {
                    isSwinging.current = false;
                    swingProgress.current = 0;
                    swingRot = 0;
                }
            }
        }

        // Apply movement bobbing rotation
        if ((isGrounded.current || isUnderwater) && isMoving) {
           handRef.current.rotateZ(Math.sin(bobbingTime.current) * 0.05);
           handRef.current.rotateX(Math.sin(bobbingTime.current * 2) * 0.05);
        } else {
           handRef.current.rotateZ(Math.sin(state.clock.elapsedTime) * 0.02);
        }

        // Apply Swing Rotation
        if (isFlatItem) {
             // Tool chop animation
             handRef.current.rotateX(-swingRot); 
             handRef.current.rotateZ(-swingRot * 0.5);
        } else {
             // Block punch animation
             handRef.current.rotateX(-swingRot);
        }
    }
  });

  const isItem = activeTexture !== null;
  const isFlat = activeTexture && FLAT_ITEMS.includes(activeTexture);
  
  // Choose material
  let activeMat: THREE.Material | undefined;
  if (isItem && materials && activeTexture) {
      const matOrArr = materials[activeTexture];
      activeMat = Array.isArray(matOrArr) ? matOrArr[0] : matOrArr;
      // Ensure transparency for tools
      if (activeMat) {
          activeMat.transparent = true;
          activeMat.side = THREE.DoubleSide;
      }
  }

  return (
      <group ref={handRef}>
          <mesh 
            ref={itemMeshRef}
            scale={isFlat ? [0.6, 0.6, 1] : isItem ? [0.3, 0.3, 0.3] : [0.2, 0.2, 0.6]}
            // Adjust rotation if flat to face camera properly
            rotation={isFlat ? [0, Math.PI/2, 0] : [0,0,0]} 
            material={activeMat}
          >
            {isFlat ? (
                // Thin plane/box for tools
                <boxGeometry args={[0.05, 1, 1]} /> 
            ) : isItem ? (
                // Cube for blocks
                <boxGeometry args={[1, 1, 1]} />
            ) : (
                // Arm
                <boxGeometry args={[1, 1, 1]} />
            )}
            
            {!isItem && <meshStandardMaterial color="#e0aa89" />} 
          </mesh>
      </group>
  );
};
