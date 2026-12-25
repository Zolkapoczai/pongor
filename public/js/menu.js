// Ikonok és a közös fejléc. Nem modul, hogy a fejléc már az első kirajzoláskor a helyén legyen. A store.js után töltődik.
(() => {
  const P = {
    vissza: '<path d="m15 5-7 7 7 7"/>', csengo: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8M10 20.5h4"/>', ember: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6"/>',
    indit: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>', allj: '<path d="M8 5v14M16 5v14" stroke-width="3.6"/>', grafikon: '<path d="M4 20v-5h3.5v5zM10.25 20V10h3.5v10zM16.5 20V4H20v16zM3 20h18"/>',
    csapat: '<circle cx="12" cy="8.5" r="3"/><circle cx="5.5" cy="8" r="2.3"/><circle cx="18.5" cy="8" r="2.3"/><path d="M6.5 19.5c.3-3.5 2.4-5.5 5.5-5.5s5.2 2 5.5 5.5zM1.8 17c.2-2.6 1.5-4.2 3.7-4.2M22.2 17c-.2-2.6-1.5-4.2-3.7-4.2"/>',
    jatekosok: '<circle cx="7.5" cy="8" r="3.2"/><circle cx="16.5" cy="8" r="3.2"/><path d="M1.8 19c.3-3.7 2.5-5.5 5.7-5.5 1.9 0 3.5.7 4.5 2 1-1.3 2.6-2 4.5-2 3.2 0 5.4 1.8 5.7 5.5z"/>',
    plusz: '<path d="M12 5v14M5 12h14"/>', undo: '<path d="M4 5v5h5"/><path d="M4.6 10A8 8 0 1 1 4 13.5"/>', zaszlo: '<path d="M5 21V4.5c4-2 8 2 13 0v10c-5 2-9-2-13 0"/>',
    beallitas: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.7M12 18.5v2.7M2.8 12h2.7M18.5 12h2.7M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M18.5 5.5l-1.9 1.9M7.4 16.6l-1.9 1.9"/><circle cx="12" cy="12" r="6.6"/>',
    pipa: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', tobb: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>', kupa: '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.5c0 3 1.2 4.7 3.7 5M17 6h3.5c0 3-1.2 4.7-3.7 5M12 15v4M8 20.5h8"/>',
    villam: '<path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11.5h-6z"/>', meres: '<path d="M4.2 18a9 9 0 1 1 15.6 0M12 14l4-5"/><circle cx="12" cy="14.5" r="1.3"/>', kereses: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    teljes: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', kamera: '<path d="M3 7h12v10H3zM15 11l6-3.5v9L15 13"/>', ora: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>', le: '<path d="m6 9 6 6 6-6"/>', labda: '<circle cx="12" cy="12" r="7" fill="currentColor"/>',
  };
  pongo.ico = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
  // a jel: ütő és labda egyben
  const jel = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="19.5" cy="12" r="10.5"/><path d="m10.3 17.6 4 4-6.6 6.3a3 3 0 0 1-4.1-4.3z"/></svg><b>PONGO</b>';
  for (const h of document.querySelectorAll(".fejlec")) {
    h.insertAdjacentHTML("afterbegin", (h.dataset.back ? `<a class="ikon" id="vissza" href="${h.dataset.back}" aria-label="Vissza">${pongo.ico("vissza")}</a>` : "") + `<a class="jel" href="/" aria-label="Pongo, főmenü">${jel}</a>`);
  }
  for (const i of document.querySelectorAll("i[data-ico]")) i.outerHTML = pongo.ico(i.dataset.ico);
})();
