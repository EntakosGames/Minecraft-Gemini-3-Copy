import { useEffect, useState } from 'react';

export const useKeyboard = () => {
  const [actions, setActions] = useState({
    moveForward: false,
    moveBackward: false,
    moveLeft: false,
    moveRight: false,
    jump: false,
    digit1: false,
    digit2: false,
    digit3: false,
    digit4: false,
    digit5: false,
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      switch (event.code) {
        case 'KeyW': setActions((prev) => ({ ...prev, moveForward: true })); break;
        case 'KeyS': setActions((prev) => ({ ...prev, moveBackward: true })); break;
        case 'KeyA': setActions((prev) => ({ ...prev, moveLeft: true })); break;
        case 'KeyD': setActions((prev) => ({ ...prev, moveRight: true })); break;
        case 'Space': setActions((prev) => ({ ...prev, jump: true })); break;
        case 'Digit1': setActions((prev) => ({ ...prev, digit1: true })); break;
        case 'Digit2': setActions((prev) => ({ ...prev, digit2: true })); break;
        case 'Digit3': setActions((prev) => ({ ...prev, digit3: true })); break;
        case 'Digit4': setActions((prev) => ({ ...prev, digit4: true })); break;
        case 'Digit5': setActions((prev) => ({ ...prev, digit5: true })); break;
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      switch (event.code) {
        case 'KeyW': setActions((prev) => ({ ...prev, moveForward: false })); break;
        case 'KeyS': setActions((prev) => ({ ...prev, moveBackward: false })); break;
        case 'KeyA': setActions((prev) => ({ ...prev, moveLeft: false })); break;
        case 'KeyD': setActions((prev) => ({ ...prev, moveRight: false })); break;
        case 'Space': setActions((prev) => ({ ...prev, jump: false })); break;
        case 'Digit1': setActions((prev) => ({ ...prev, digit1: false })); break;
        case 'Digit2': setActions((prev) => ({ ...prev, digit2: false })); break;
        case 'Digit3': setActions((prev) => ({ ...prev, digit3: false })); break;
        case 'Digit4': setActions((prev) => ({ ...prev, digit4: false })); break;
        case 'Digit5': setActions((prev) => ({ ...prev, digit5: false })); break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return actions;
};
