// Dans une soirée, un salon ne repose pas la même question tant qu'il en reste de nouvelles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tirer, reserve } from '../serveur/contenus/index.js';

test('pas de répétition avant d’avoir épuisé la réserve', () => {
  for (const cle of ['quiz', 'quiDeNous', 'phraseATrou', 'mime']) {
    const vus = new Map();
    const total = reserve(cle, 'tout-public').autres.length;
    const sortis = [];
    while (sortis.length + 5 <= total) sortis.push(...tirer(cle, 'tout-public', 5, vus));
    assert.equal(new Set(sortis).size, sortis.length, cle);
    assert.equal(tirer(cle, 'tout-public', 5, vus).length, 5, cle);
  }
});

test('ambiances plus osées : toujours le bon nombre, sans doublon dans un tirage', () => {
  const vus = new Map();
  for (let i = 0; i < 30; i++) {
    const t = tirer('quiDeNous', 'soiree', 8, vus);
    assert.equal(new Set(t).size, 8);
  }
});
