import { execSync } from 'child_process';
import { mkdirSync, writeFileSync, cpSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');

// Build with esbuild
console.log('Building with esbuild...');
execSync('npx esbuild api/handler.ts --bundle --platform=node --target=node20 --outfile=.vercel/output/functions/api/handler.func/index.js --format=esm --packages=external', {
    cwd: rootDir,
    stdio: 'inherit'
});

// Create .vc-config.json for the function
const vcConfig = {
    runtime: 'nodejs20.x',
    handler: 'index.js',
    launcherType: 'Nodejs'
};

const funcDir = join(rootDir, '.vercel/output/functions/api/handler.func');
writeFileSync(join(funcDir, '.vc-config.json'), JSON.stringify(vcConfig, null, 2));

// Copy node_modules that are needed (the externals)
console.log('Copying required node_modules...');
const nodeModulesDir = join(funcDir, 'node_modules');
mkdirSync(nodeModulesDir, { recursive: true });

// Copy @vercel/node types (not actually needed at runtime, but keep for safety)
// The function uses native node modules which are provided by Vercel

// Create config.json for the build output
const configJson = {
    version: 3,
    routes: [
        {
            src: '/(.*)',
            dest: '/api/handler'
        }
    ]
};

const outputDir = join(rootDir, '.vercel/output');
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'config.json'), JSON.stringify(configJson, null, 2));

console.log('Build completed successfully!');
