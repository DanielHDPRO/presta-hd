const fs = require('fs');
const content = fs.readFileSync('src/screens/ClientsScreen.tsx', 'utf8');

const opening = (content.match(/<View/g) || []).length;
const closing = (content.match(/<\/View>/g) || []).length;
console.log(`View: ${opening} opening, ${closing} closing`);

const tOpening = (content.match(/<Text/g) || []).length;
const tClosing = (content.match(/<\/Text>/g) || []).length;
console.log(`Text: ${tOpening} opening, ${tClosing} closing`);

const oOpening = (content.match(/<TouchableOpacity/g) || []).length;
const oClosing = (content.match(/<\/TouchableOpacity>/g) || []).length;
console.log(`TouchableOpacity: ${oOpening} opening, ${oClosing} closing`);
