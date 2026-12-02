import Phaser from 'phaser';
import { SAVE_STORAGE_KEY, defaultLang, parseSave, type SaveData } from '../core/save';
import { RegistryKey } from '../types/registry-keys';

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(SAVE_STORAGE_KEY);
  } catch {
    return null; // storage disabled (private mode, sandboxed iframe)
  }
}

function writeStorage(save: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Keep playing without persistence
  }
}

/** Called once in Boot. */
export function loadSave(game: Phaser.Game): SaveData {
  const save = parseSave(readStorage(), defaultLang(navigator.language));
  game.registry.set(RegistryKey.Save, save);
  return save;
}

export function getSave(scene: Phaser.Scene): SaveData {
  const save: unknown = scene.registry.get(RegistryKey.Save);
  if (!save) throw new Error('Save not loaded; Boot must run first');
  return save as SaveData; // only ever written by loadSave / setSave
}

export function setSave(scene: Phaser.Scene, save: SaveData): void {
  scene.registry.set(RegistryKey.Save, save);
  writeStorage(save);
}
