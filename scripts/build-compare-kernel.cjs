// Install Zig 0.17.1 (e.g. `python3 -m pip install ziglang==0.17.1`).
// ZIG=/path/to/zig node scripts/build-compare-kernel.cjs
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const root = path.join(__dirname, '..');
execFileSync(process.env.ZIG || 'zig', [
    'cc', '-target', 'wasm32-freestanding', '-O3', '-mbulk-memory', '-msimd128',
    '-nostdlib', '-Wl,--no-entry', '-Wl,--export-memory', '-Wl,--strip-all',
    '-Wl,-z,stack-size=1048576', 'native/compare-count.c', '-o', 'native/compare-count.wasm',
], { cwd: root, stdio: 'inherit' });
