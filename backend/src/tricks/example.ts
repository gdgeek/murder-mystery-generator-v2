/**
 * Example usage of TrickLibrary and UsedTrickRecord
 * 
 * This file demonstrates how to use the trick library system
 * to select diverse trick types across multiple script generations.
 */

import { TrickLibrary } from './TrickLibrary';
import { UsedTrickRecord } from './UsedTrickRecord';

// Example 1: Browse all available tricks
console.log('=== All Available Tricks ===');
const allTricks = TrickLibrary.getAllTricks();
allTricks.forEach((trick) => {
  console.log(`\n${trick.name} (${trick.type})`);
  console.log(`描述: ${trick.description}`);
  console.log(`常见手法: ${trick.commonMethods.slice(0, 2).join(', ')}...`);
});

// Example 2: Get a specific trick by type
console.log('\n\n=== Get Specific Trick ===');
const lockedRoomTrick = TrickLibrary.getTrickByType('Locked_Room');
if (lockedRoomTrick) {
  console.log(`${lockedRoomTrick.name}: ${lockedRoomTrick.description}`);
}

// Example 3: Use UsedTrickRecord to ensure diversity
console.log('\n\n=== Diversity Management ===');
const record = new UsedTrickRecord();

console.log('Generating 10 scripts with diverse tricks:');
for (let i = 1; i <= 10; i++) {
  const selectedType = record.selectTrickType();
  const trickDef = TrickLibrary.getTrickByType(selectedType);
  console.log(`Script ${i}: ${trickDef?.name} (${selectedType})`);
  
  // Show reset when it happens
  if (i === 8) {
    console.log('  → All tricks used once!');
  }
  if (i === 9) {
    console.log('  → Reset occurred, starting new cycle');
  }
}

console.log(`\nUsed tricks: ${record.getUsedCount()}`);
console.log(`Remaining tricks: ${record.getRemainingCount()}`);
console.log(`Last reset: ${record.getLastResetAt()?.toISOString()}`);
