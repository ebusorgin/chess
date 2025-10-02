const fs = require('fs');
const path = require('path');
const ignore = require('ignore');

const GITIGNORE_PATH = path.join(__dirname, '.gitignore');
const OUTPUT_FILE = path.join(__dirname, 'output.txt');

// Читаем .gitignore
let gitignoreRules = [];
if (fs.existsSync(GITIGNORE_PATH)) {
    gitignoreRules = fs.readFileSync(GITIGNORE_PATH, 'utf8')
        .split('\n')
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('#'));
}
const ig = ignore().add(gitignoreRules);

// Расширения файлов, которые нужно включить
const allowedExtensions = ['.ts',  '.conf', '.sh', '.sql'];

// Папки, которые нужно игнорировать
const ignoredFolders = ['node_modules', 'dist', 'build', 'logs','.git'];

function scanDirectory(dir) {
    let files = [];
    const items = fs.readdirSync(dir, { withFileTypes: true });

    for (const item of items) {
        const fullPath = path.join(dir, item.name);
        const relativePath = path.relative(__dirname, fullPath);

        // Проверяем, игнорируется ли путь
        if (ig.ignores(relativePath) || ignoredFolders.includes(item.name)) continue;
        console.log("item",item);
        if (item.isDirectory()) {
            files = files.concat(scanDirectory(fullPath));
        } else if (allowedExtensions.includes(path.extname(item.name))) {
            files.push(fullPath);
        }
    }
    return files;
}

function writeToFile(files) {
    const outputStream = fs.createWriteStream(OUTPUT_FILE, { flags: 'w' });

    files.forEach(file => {
        try {
            const content = fs.readFileSync(file, 'utf8');
            outputStream.write(`\n=== ${file} ===\n${content}\n`);
        } catch (err) {
            console.error(`File reading error ${file}:`, err.message);
        }
    });

    outputStream.end();
}

const allFiles = scanDirectory(__dirname);
writeToFile(allFiles);

console.log(`Files are saved in ${OUTPUT_FILE}`);
