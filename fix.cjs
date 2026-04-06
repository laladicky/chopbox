const fs = require('fs');
let txt = fs.readFileSync('src/App.jsx', 'utf8');
txt = txt.replace(
  'import AccountWorkspaceShell from "./components/AccountWorkspaceShell.jsx";',
  'import AccountWorkspaceShell from "./components/AccountWorkspaceShell.jsx";\nimport ProfileAvatar from "./components/ProfileAvatar.jsx";'
);
fs.writeFileSync('src/App.jsx', txt);
console.log(txt.includes('import ProfileAvatar'));
