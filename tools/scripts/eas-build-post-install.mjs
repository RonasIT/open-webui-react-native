/**
 * This script is used to patch the '@nx/expo' package to work with EAS Build.
 * It is run as a eas-build-post-install script in the 'package.json' of expo app.
 * It is executed as 'node tools/scripts/eas-build-post-install.mjs <workspace root> <project root>'
 * It will create a symlink from the project's node_modules to the workspace's node_modules.
 */

import { symlink, existsSync } from 'fs';
import { resolve } from 'path';

const [workspaceRoot, projectRoot] = process.argv.slice(2);

if (!workspaceRoot) {
  throw new Error('Missing workspace root');
}
if (!projectRoot) {
  throw new Error('Missing project root');
}

const workspaceNodeModules = resolve(workspaceRoot, 'node_modules');
const projectNodeModules = resolve(projectRoot, 'node_modules');

if (existsSync(workspaceNodeModules)) {
  console.log('Symlink already exists');
  process.exit(0);
}

symlink(projectNodeModules, workspaceNodeModules, 'dir', (err) => {
  if (err) {
    console.error(`Failed to create symlink at ${workspaceNodeModules}:`, err);
    process.exitCode = 1;
  } else {
    console.log('Symlink created');
  }
});
