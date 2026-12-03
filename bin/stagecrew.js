#!/usr/bin/env node
import { manage } from '../src/installation.js';

const [command, scope, ...extra] = process.argv.slice(2);
if (!['install', 'update'].includes(command) || !['--local', '--global'].includes(scope) || extra.length) {
  console.error('Usage: stagecrew <install|update> <--local|--global>');
  process.exitCode = 2;
} else {
  try {
    console.log(manage(command, scope));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
