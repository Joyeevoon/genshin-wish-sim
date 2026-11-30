/* 元素与货币图标（矢量，原神风格） */
(function () {
  const P = (cx, cy, r, deg) => { const a = (deg - 90) * Math.PI / 180; return [+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)]; };

  let mid = 0;
  function electro() {
    const id = 'em' + (++mid);
    let cuts = '';
    for (let i = 0; i < 3; i++) {
      const t = i * 120, a = P(50, 50, 9, t), c = P(50, 50, 34, t - 25), e = P(50, 50, 50, t + 40);
      cuts += `<path d="M${a}Q${c} ${e}" fill="none" stroke="#000" stroke-width="6.5" stroke-linecap="round"/>`;
    }
    return `<mask id="${id}"><circle cx="50" cy="50" r="45" fill="#fff"/>${cuts}<circle cx="50" cy="50" r="9" fill="#000"/></mask><circle cx="50" cy="50" r="45" mask="url(#${id})"/><circle cx="50" cy="50" r="4"/>`;
  }
  function anemo() {
    const id = 'am' + (++mid);
    return `<mask id="${id}"><rect width="100" height="100" fill="#fff"/><path d="M50 52c0-4 3-6 6-6 5 0 8 4 8 9 0 8-7 14-15 14-11 0-19-9-19-20 0-14 12-25 26-25 18 0 31 15 31 32" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round"/></mask>
      <g mask="url(#${id})"><circle cx="50" cy="52" r="40"/></g>
      <path d="M62 12c14 2 26 10 32 22-8-6-18-9-28-9z M70 6c10-1 20 3 26 10-8-3-16-3-24-1z"/>`;
  }
  function geo() {
    return `<path d="M50 4l13 17h21L72 38l12 22H63L50 96 37 60H16l12-22L16 21h21z" />
            <path d="M50 26l14 24-14 24-14-24z" fill="rgba(0,0,0,.28)"/>
            <path d="M50 33l9.6 17L50 67 40.4 50z"/>`;
  }
  function dendro() {
    return `<path d="M50 94c-1.6-14 .6-27 8-38 8.8-12.8 22.4-18.6 36-18.6-2.4 15.2-10 27.6-22.6 34.6-6.8 3.8-13.8 5-19 4.8 2.6-8 8.2-15.6 15.6-21.4-9.6 4.4-16.6 13-19.4 23.6-.8 4.2-1 8.6 1.4 15z"/>
            <path d="M44 72c-10.6.6-21-3.6-27.8-12C9.6 51.8 7 41.6 8 31.6c11.8.4 22.6 6.4 28.8 16 2.6 4 4 8.4 4.4 12.4-5.4-6.6-12.6-11-20.6-12.4 7.6 4.4 13.4 11.6 16 20.2z"/>
            <circle cx="47" cy="17" r="10"/>`;
  }
  function hydro() {
    return `<path d="M50 4c10 16 32 34 32 56a32 32 0 0 1-64 0C18 38 40 20 50 4z"/>
            <path d="M34 60c0 9.4 7.6 17 17 17 6 0 11.4-3.2 14.4-8-4 1.6-8.6 1.6-12.4-.6-6-3.4-8-11-4.4-17 2-3.4 5.6-5.4 9.4-5.6-7-2.2-14.8 0-19.4 6-3 3.6-4.6 7.6-4.6 8.2z" fill="rgba(0,0,0,.3)"/>`;
  }
  function pyro() {
    return `<path d="M52 4c4 14-2 22-8 30 10-4 14-12 14-18 14 10 24 26 24 42 0 19-14 34-32 34S18 81 18 62c0-14 8-24 14-30-1 8 1 14 6 18-2-18 4-34 14-46z"/>
            <path d="M50 52c6 6 14 12 14 22 0 8-6 14-14 14s-14-6-14-14c0-6 3-10 6-12 0 4 2 7 5 8-1-7 0-13 3-18z" fill="rgba(0,0,0,.28)"/>`;
  }
  function cryo() {
    let d = '';
    for (let i = 0; i < 6; i++) {
      const t = i * 60, O = P(50, 50, 7, t), L = P(50, 50, 26, t - 13), T = P(50, 50, 46, t), R = P(50, 50, 26, t + 13);
      d += `M${O}L${L}L${T}L${R}Z`;
      const a = P(50, 50, 30, t + 30), b = P(50, 50, 22, t + 22), c = P(50, 50, 22, t + 38);
      d += `M${a}L${b}L${P(50, 50, 16, t + 30)}L${c}Z`;
    }
    return `<path d="${d}"/>`;
  }

  const ELEMENTS = {
    anemo:   { name: '风', c1: '#c8fff0', c2: '#4ccfac', glow: '#5fd3b5', draw: anemo },
    geo:     { name: '岩', c1: '#fff1b8', c2: '#e3a52c', glow: '#f0bb45', draw: geo },
    electro: { name: '雷', c1: '#f1dcff', c2: '#a35fe0', glow: '#ad73ea', draw: electro },
    dendro:  { name: '草', c1: '#eaffc2', c2: '#7ab92f', glow: '#95cf45', draw: dendro },
    hydro:   { name: '水', c1: '#d6f2ff', c2: '#2f95e8', glow: '#4cb0f5', draw: hydro },
    pyro:    { name: '火', c1: '#ffe0c2', c2: '#ef5a2c', glow: '#f37440', draw: pyro },
    cryo:    { name: '冰', c1: '#effcff', c2: '#7ccbe6', glow: '#9ddcf2', draw: cryo },
  };
  let uid = 0;
  function elementSVG(key) {
    const e = ELEMENTS[key] || ELEMENTS.electro, id = 'eg' + (++uid);
    return `<svg viewBox="0 0 100 100" class="el-svg"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${e.c1}"/><stop offset="1" stop-color="${e.c2}"/></linearGradient></defs>` +
      `<g fill="url(#${id})" stroke="rgba(40,20,60,.35)" stroke-width="1.2" stroke-linejoin="round">${e.draw()}</g></svg>`;
  }

  const CUR = {
    glitter: `<svg viewBox="0 0 40 40"><defs><radialGradient id="cg1" cx=".5" cy=".4"><stop offset="0" stop-color="#fff6d8"/><stop offset="1" stop-color="#c9a65a"/></radialGradient></defs><circle cx="20" cy="20" r="17" fill="url(#cg1)" stroke="#8a6d34" stroke-width="1.5"/><path d="M20 6l3.6 10.4L34 20l-10.4 3.6L20 34l-3.6-10.4L6 20l10.4-3.6z" fill="#3f3aa8"/><path d="M20 11l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" fill="#b8c4ff"/></svg>`,
    dust: `<svg viewBox="0 0 40 40"><path d="M20 3l5 12 12 5-12 5-5 12-5-12L3 20l12-5z" fill="#e7e0ff" stroke="#4b3f8f" stroke-width="2"/><path d="M20 10l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#4a3fa6"/></svg>`,
    primo: `<svg viewBox="0 0 40 40"><defs><linearGradient id="cg3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#9fe4ff"/><stop offset="1" stop-color="#e7b8ff"/></linearGradient></defs><path d="M20 2l5.4 12.6L38 20l-12.6 5.4L20 38l-5.4-12.6L2 20l12.6-5.4z" fill="url(#cg3)" stroke="#5f86b8" stroke-width="1.2"/><path d="M20 2v36M2 20h36" stroke="rgba(255,255,255,.7)" stroke-width=".8"/></svg>`,
    fate: `<svg viewBox="0 0 40 40"><defs><radialGradient id="cg4" cx=".4" cy=".35"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#ff9ad6"/><stop offset="1" stop-color="#6a4fd8"/></radialGradient></defs><circle cx="20" cy="20" r="16" fill="url(#cg4)" stroke="#3a3a7a" stroke-width="1.4"/><path d="M8 22c6-8 18-10 24-4M10 14c8 2 14 8 16 18" stroke="#fff" stroke-width="1.6" fill="none" opacity=".85"/></svg>`,
  };

  window.GI = { ELEMENTS, elementSVG, CUR };
})();
