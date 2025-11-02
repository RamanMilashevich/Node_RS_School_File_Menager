import os from 'os';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'zlib';
import { pipeline } from 'stream/promises';
import { createReadStream, createWriteStream } from 'fs';
import { readdir } from 'fs/promises';
import readline from 'readline';

class FileManager {
  constructor(username) {
    this.username = username;
    this.currentDir = os.homedir();
    this.shouldExit = false;
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
  }

  start() {
    console.log(`Welcome to the File Manager, ${this.username}!`);
    this.showCurrentDir();
    this.setupEventHandlers();
  }

  showCurrentDir() {
    console.log(`You are currently in ${this.currentDir}`);
  }

  async setupEventHandlers() {
    this.rl.on('line', async (input) => {
      if (input.trim() === '.exit') {
        console.log(`Thank you for using File Manager, ${this.username}, goodbye!`);
        this.rl.close();
        return;
      }

      try {
        await this.processCommand(input);
      } catch (error) {
        console.log('Operation failed');
      }
      
      this.showCurrentDir();
    });

    this.rl.on('close', () => {
      if (!this.shouldExit) {
        this.shouldExit = true;
      }
    });
  }

  async processCommand(input) {
    const args = input.trim().split(/\s+/);
    const command = args[0];

    switch (command) {
      case 'up':
        this.handleUp();
        break;
      case 'cd':
        if (args.length < 2) {
          console.log('Invalid input');
          return;
        }
        await this.handleCd(args[1]);
        break;
      case 'ls':
        await this.handleLs();
        break;
      case 'cat':
        if (args.length < 2) {
          console.log('Invalid input');
          return;
        }
        await this.handleCat(args[1]);
        break;
      case 'add':
        if (args.length < 2) {
          console.log('Invalid input');
          return;
        }
        await this.handleAdd(args[1]);
        break;
      case 'mkdir':
        if (args.length < 2) {
          console.log('Invalid input');
          return;
        }
        await this.handleMkdir(args[1]);
        break;
      case 'rn':
        if (args.length < 3) {
          console.log('Invalid input');
          return;
        }
        await this.handleRn(args[1], args[2]);
        break;
      case 'cp':
        if (args.length < 3) {
          console.log('Invalid input');
          return;
        }
        await this.handleCp(args[1], args[2]);
        break;
      case 'mv':
        if (args.length < 3) {
          console.log('Invalid input');
          return;
        }
        await this.handleMv(args[1], args[2]);
        break;
      case 'rm':
        if (args.length < 2) {
          console.log('Invalid input');
          return;
        }
        await this.handleRm(args[1]);
        break;
      case 'os':
        if (args.length < 2) {
          console.log('Invalid input');
          return;
        }
        this.handleOs(args[1]);
        break;
      case 'hash':
        if (args.length < 2) {
          console.log('Invalid input');
          return;
        }
        await this.handleHash(args[1]);
        break;
      case 'compress':
        if (args.length < 3) {
          console.log('Invalid input');
          return;
        }
        await this.handleCompress(args[1], args[2]);
        break;
      case 'decompress':
        if (args.length < 3) {
          console.log('Invalid input');
          return;
        }
        await this.handleDecompress(args[1], args[2]);
        break;
      default:
        console.log('Invalid input');
    }
  }

  handleUp() {
    const parentDir = path.resolve(this.currentDir, '..');
    // Prevent going above root directory
    if (parentDir !== this.currentDir) {
      this.currentDir = parentDir;
    }
  }

  async handleCd(pathToDir) {
    const targetPath = path.isAbsolute(pathToDir) 
      ? pathToDir 
      : path.resolve(this.currentDir, pathToDir);
    
    const stats = await fs.promises.stat(targetPath);
    if (stats.isDirectory()) {
      this.currentDir = targetPath;
    } else {
      throw new Error('Not a directory');
    }
  }

  async handleLs() {
    const entries = await readdir(this.currentDir, { withFileTypes: true });
    
    // Separate directories and files
    const dirs = entries.filter(entry => entry.isDirectory()).map(entry => ({
      name: entry.name,
      type: 'directory'
    }));
    const files = entries.filter(entry => entry.isFile()).map(entry => ({
      name: entry.name,
      type: 'file'
    }));

    // Sort alphabetically
    dirs.sort((a, b) => a.name.localeCompare(b.name));
    files.sort((a, b) => a.name.localeCompare(b.name));

    // Print directories first, then files
    const allEntries = [...dirs, ...files];
    allEntries.forEach(entry => {
      const typeColumn = entry.type.padEnd(20);
      console.log(`${typeColumn}${entry.name}`);
    });
  }

  async handleCat(filePath) {
    const fullPath = path.resolve(this.currentDir, filePath);
    const readStream = createReadStream(fullPath, 'utf8');
    
    for await (const chunk of readStream) {
      process.stdout.write(chunk);
    }
    console.log(); // New line after content
  }

  async handleAdd(fileName) {
    const fullPath = path.resolve(this.currentDir, fileName);
    await fs.promises.writeFile(fullPath, '');
  }

  async handleMkdir(dirName) {
    const fullPath = path.resolve(this.currentDir, dirName);
    await fs.promises.mkdir(fullPath);
  }

  async handleRn(oldPath, newFileName) {
    const fullOldPath = path.resolve(this.currentDir, oldPath);
    const newPath = path.resolve(this.currentDir, newFileName);
    await fs.promises.rename(fullOldPath, newPath);
  }

  async handleCp(sourcePath, destDirPath) {
    const fullSourcePath = path.resolve(this.currentDir, sourcePath);
    const fullDestDirPath = path.isAbsolute(destDirPath)
      ? destDirPath
      : path.resolve(this.currentDir, destDirPath);
    
    const fileName = path.basename(fullSourcePath);
    const destFilePath = path.join(fullDestDirPath, fileName);

    const readStream = createReadStream(fullSourcePath);
    const writeStream = createWriteStream(destFilePath);

    await pipeline(readStream, writeStream);
  }

  async handleMv(sourcePath, destDirPath) {
    await this.handleCp(sourcePath, destDirPath);
    const fullSourcePath = path.resolve(this.currentDir, sourcePath);
    await fs.promises.unlink(fullSourcePath);
  }

  async handleRm(filePath) {
    const fullPath = path.resolve(this.currentDir, filePath);
    await fs.promises.unlink(fullPath);
  }

  handleOs(flag) {
    switch (flag) {
      case '--EOL':
        console.log(JSON.stringify(os.EOL));
        break;
      case '--cpus':
        const cpus = os.cpus();
        console.log(`Overall amount of CPUs: ${cpus.length}`);
        cpus.forEach((cpu, index) => {
          console.log(`${index + 1}. Model: ${cpu.model}`);
          console.log(`   Clock rate: ${(cpu.speed / 1000).toFixed(2)} GHz`);
        });
        break;
      case '--homedir':
        console.log(os.homedir());
        break;
      case '--username':
        console.log(os.userInfo().username);
        break;
      case '--architecture':
        console.log(os.arch());
        break;
      default:
        throw new Error('Invalid OS flag');
    }
  }

  async handleHash(filePath) {
    const fullPath = path.resolve(this.currentDir, filePath);
    const hash = crypto.createHash('sha256');
    const readStream = createReadStream(fullPath);

    for await (const chunk of readStream) {
      hash.update(chunk);
    }

    console.log(hash.digest('hex'));
  }

  async handleCompress(sourcePath, destPath) {
    const fullSourcePath = path.resolve(this.currentDir, sourcePath);
    const fullDestPath = path.isAbsolute(destPath)
      ? destPath
      : path.resolve(this.currentDir, destPath);
    
    const readStream = createReadStream(fullSourcePath);
    const writeStream = createWriteStream(fullDestPath);
    const brotliStream = zlib.createBrotliCompress();

    await pipeline(readStream, brotliStream, writeStream);
  }

  async handleDecompress(sourcePath, destPath) {
    const fullSourcePath = path.resolve(this.currentDir, sourcePath);
    const fullDestPath = path.isAbsolute(destPath)
      ? destPath
      : path.resolve(this.currentDir, destPath);
    
    const readStream = createReadStream(fullSourcePath);
    const writeStream = createWriteStream(fullDestPath);
    const brotliDecompress = zlib.createBrotliDecompress();

    await pipeline(readStream, brotliDecompress, writeStream);
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
const usernameArg = args.find(arg => arg.startsWith('--username='));

if (!usernameArg) {
  console.error('Please provide --username argument');
  process.exit(1);
}

const username = usernameArg.split('=')[1];

if (!username) {
  console.error('Username cannot be empty');
  process.exit(1);
}

// Handle Ctrl+C gracefully
process.on('SIGINT', () => {
  console.log(`\nThank you for using File Manager, ${username}, goodbye!`);
  process.exit(0);
});

// Start the file manager
const fileManager = new FileManager(username);
fileManager.start();

