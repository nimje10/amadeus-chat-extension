const fs = require('fs-extra');
const path = require('path');

async function copyNextBuild() {
  const sourceDir = path.join(__dirname, 'out');
  const targetDir = path.join(__dirname, 'extension/dist/next-app');

  try {
    // Ensure the target directory exists
    await fs.ensureDir(targetDir);

    // Copy the entire Next.js export
    await fs.copy(sourceDir, targetDir);

    console.log('Successfully copied Next.js build files to extension directory');
  } catch (err) {
    console.error('Error copying Next.js build files:', err);
    process.exit(1);
  }
}

copyNextBuild(); 