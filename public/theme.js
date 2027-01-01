(() => {
  let themePref = 'system';
  let schemePref = 'skrih';
  let motionPref = 'expressive';
  try {
    themePref = localStorage.getItem('herd-theme') || 'system';
    schemePref = localStorage.getItem('skrih-color-scheme') || 'skrih';
    motionPref = localStorage.getItem('skrih-motion') || 'expressive';
  } catch {}
  const theme = ['light', 'dark'].includes(themePref) ? themePref : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const scheme = ['skrih', 'blue', 'sage', 'lavender', 'nordic'].includes(schemePref) ? schemePref : 'skrih';
  const motion = ['expressive', 'standard'].includes(motionPref) ? motionPref : 'expressive';
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.scheme = scheme;
  root.dataset.motion = motion;
})();
