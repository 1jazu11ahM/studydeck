'use strict';
/* ========== feature switches ==========
   Turn a feature off by setting it to false. Its pages stop opening and its buttons and links disappear;
   your saved data is kept, so turning it back on brings everything back.
   How it works: featureOn('x') is checked in the code that starts a feature, and any element marked
   data-feature="x", or any link to a study mode or page that is off, is hidden (class "feature-off").
   tests/features.py checks every switch. */
const FEATURES = {
  // study modes (Flashcards and Review are always on)
  learn: true,
  write: true,
  test: true,
  match: true,
  gravity: true,
  timedExam: true,
  // extras
  ai: true, // AI feedback on typed answers, Explain more, AI-made multiple-choice options and card checks
  studySounds: true, // rain / fireplace / café sounds (headphones button)
  backgrounds: true, // picker for the animated Midnight backgrounds (Profile)
  weakSpots: true, // Weak spots report
  examPlan: true, // exam date and daily target on a set
  shareLinks: true, // share a set as a link
  folderTraining: true, // Start training on a folder page (off: the folder shows Review due instead)
};
const featureOn = f => FEATURES[f] !== false;
// route name (#/<name>/...) → feature
const ROUTE_FEATURE = {
  learn: 'learn',
  write: 'write',
  test: 'test',
  match: 'match',
  gravity: 'gravity',
  sim: 'timedExam',
  detective: 'weakSpots',
};
const routeOn = v => !ROUTE_FEATURE[v] || featureOn(ROUTE_FEATURE[v]);
function applyFeatures(root = document) {
  root
    .querySelectorAll('[data-feature]')
    .forEach(e => e.classList.toggle('feature-off', !featureOn(e.dataset.feature)));
  root.querySelectorAll('a[href^="#/"]').forEach(a => {
    const v = a.getAttribute('href').slice(2).split(/[/?]/)[0];
    a.classList.toggle('feature-off', !routeOn(v));
  });
}
new MutationObserver(() => applyFeatures()).observe(document.documentElement, { childList: true, subtree: true });
