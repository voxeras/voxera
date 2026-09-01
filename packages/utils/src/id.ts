import { nanoid } from 'nanoid';
import { v4 as uuidv4 } from 'uuid';

export function generateId(): string {
  return nanoid();
}

export function generateUUID(): string {
  return uuidv4();
}

export function isValidObjectId(id: string): boolean {
  return /^[0-9a-fA-F]{24}$/.test(id);
}
