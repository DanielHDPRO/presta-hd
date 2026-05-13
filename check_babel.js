const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        file = path.resolve(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            results = results.concat(walk(file));
        } else if (file.endsWith('.ts') || file.endsWith('.tsx')) {
            results.push(file);
        }
    });
    return results;
}

const files = walk(path.resolve(__dirname, 'src'));
console.log(`Checking ${files.length} files...`);

for (const file of files) {
    try {
        execSync(`npx babel "${file}" --presets=@babel/preset-react,@babel/preset-typescript`, { stdio: 'ignore' });
    } catch (e) {
        console.log(`ERROR in ${file}`);
        try {
            const output = execSync(`npx babel "${file}" --presets=@babel/preset-react,@babel/preset-typescript`, { encoding: 'utf8', stdio: 'pipe' });
        } catch (err) {
            console.log(err.message);
        }
    }
}
