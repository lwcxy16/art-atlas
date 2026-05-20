// Minimal test file
console.log('Node version:', process.version);
console.log('process.type:', process.type);

// Test different ways of accessing electron
try {
  const e1 = require('electron');
  console.log('require(electron) type:', typeof e1);
  if (typeof e1 === 'string') console.log('  -> string value:', e1);
  if (typeof e1 === 'object') console.log('  -> keys:', Object.keys(e1).slice(0, 10));
} catch (e) {
  console.log('require(electron) error:', e.message);
}

// Try resolving the module
try {
  const resolved = require.resolve('electron');
  console.log('resolved to:', resolved);
} catch (e) {
  console.log('resolve error:', e.message);
}

process.exit(0);
