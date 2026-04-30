const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = path.resolve(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) { 
      results = results.concat(walk(file));
    } else { 
      if (file.endsWith('.ts') || file.endsWith('.tsx')) {
        results.push(file);
      }
    }
  });
  return results;
}

const files = walk(srcDir);
let modifiedCount = 0;

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let newContent = content
    .replace(/from ['"]firebase\/firestore['"]/g, 'from "@react-native-firebase/firestore"')
    .replace(/from ['"]firebase\/auth['"]/g, 'from "@react-native-firebase/auth"')
    .replace(/from ['"]firebase\/storage['"]/g, 'from "@react-native-firebase/storage"');
  
  if (content !== newContent) {
    fs.writeFileSync(file, newContent, 'utf8');
    modifiedCount++;
    console.log('Updated', file);
  }
});

console.log(`Updated ${modifiedCount} files.`);
