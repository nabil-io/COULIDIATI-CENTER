#!/usr/bin/env node
// ============================================================
// COULIDIATI CENTER — génère le hachage scrypt du mot de passe admin
// Usage : node tools/make-hash.js
//   (demande le mot de passe, écrit le hachage dans
//    netlify/functions/_config.js — JAMAIS le mot de passe en clair)
// Ou :  node tools/make-hash.js --hash-only   (affiche sans écrire)
// ============================================================

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const CONFIG_PATH = path.join(__dirname, '..', 'netlify', 'functions', '_config.js');
const SCRYPT_KEYLEN = 64;
const N = 16384;
const r = 8;
const p = 1;

function makeHash(password) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(Buffer.from(String(password), 'utf8'), salt, SCRYPT_KEYLEN, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString('base64')}$${derived.toString('base64')}`;
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => { rl.close(); resolve(answer); }));
}

async function main() {
  const hashOnly = process.argv.includes('--hash-only');
  console.log('Choisissez un mot de passe admin : long (16 caractères minimum, recommandé), impossible à deviner,');
  console.log('sans lien avec le nom de la boutique. Il ne sera JAMAIS écrit en clair.');

  let pwd, again;
  if (!process.stdin.isTTY) {
    // mode pipe / non interactif : lire tout le stdin, 1er champ = mdp, 2e = confirmation
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    const lines = Buffer.concat(chunks).toString('utf8').split(/\r?\n/);
    pwd = (lines[0] || '').trim();
    again = ((lines[1] != null ? lines[1] : lines[0]) || '').trim();
    process.stdout.write('Mot de passe : Confirmation : ');
  } else {
    pwd = (await ask('Mot de passe : ')).trim();
    if (!pwd) { console.error('Mot de passe vide : abandon.'); process.exit(1); }
    if (pwd.length < 12) { console.error('Mot de passe trop court (minimum 12, recommandé 16+). Abandon.'); process.exit(1); }
    again = (await ask('Confirmez le mot de passe : ')).trim();
  }

  if (!pwd) { console.error('Mot de passe vide : abandon.'); process.exit(1); }
  if (pwd.length < 12) { console.error('Mot de passe trop court (minimum 12, recommandé 16+). Abandon.'); process.exit(1); }
  if (pwd !== again) { console.error('Les deux saisies diffèrent. Abandon.'); process.exit(1); }

  const hash = makeHash(pwd);
  if (hashOnly) {
    console.log('\nHachage scrypt :\n' + hash);
    return;
  }
  let content = fs.readFileSync(CONFIG_PATH, 'utf8');
  if (/ADMIN_CODE_HASH:\s*'[^']*'/.test(content)) {
    content = content.replace(/ADMIN_CODE_HASH:\s*'[^']*'/, `ADMIN_CODE_HASH: '${hash}'`);
  } else {
    console.error('Impossible de trouver ADMIN_CODE_HASH dans _config.js'); process.exit(1);
  }
  fs.writeFileSync(CONFIG_PATH, content, 'utf8');
  console.log('\nHachage scrypt écrit dans netlify/functions/_config.js (ADMIN_CODE_HASH).');
  console.log('Le mot de passe en clair n’a pas été enregistré. Ne commitez pas de mot de passe.');
}

main().catch((e) => { console.error(e); process.exit(1); });
