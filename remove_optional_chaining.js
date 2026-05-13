const fs = require('fs');
const files = [
  'src/screens/DashboardScreen.tsx',
  'src/screens/PaymentsScreen.tsx',
  'src/screens/OverdueLoansScreen.tsx',
  'src/screens/ClientsScreen.tsx',
  'src/screens/CardListScreen.tsx',
  'src/components/LoanReceipt.tsx'
];

files.forEach(file => {
  if (!fs.existsSync(file)) return;
  let content = fs.readFileSync(file, 'utf8');
  
  // Replace a.b?.c() with (a.b ? a.b.c() : undefined)
  content = content.replace(/([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\?\.([a-zA-Z0-9_]+)\(\)/g, '($1.$2 ? $1.$2.$3() : undefined)');
  
  // Replace a.b?.c with (a.b ? a.b.c : undefined)
  content = content.replace(/([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\?\.([a-zA-Z0-9_]+)/g, '($1.$2 ? $1.$2.$3 : undefined)');

  // Replace a?.b with (a ? a.b : undefined)
  content = content.replace(/([a-zA-Z0-9_]+)\?\.([a-zA-Z0-9_]+)/g, '($1 ? $1.$2 : undefined)');

  // Special cases for route.params
  content = content.replace(/route\?\.params/g, '(route ? route.params : undefined)');
  content = content.replace(/\(route \? route\.params : undefined\)\?\.loanId/g, '(route && route.params ? route.params.loanId : undefined)');

  fs.writeFileSync(file, content);
  console.log(`Processed ${file}`);
});
