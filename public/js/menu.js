// Ikonok és a közös fejléc. Nem modul, hogy a fejléc már az első kirajzoláskor a helyén legyen. A store.js után töltődik.
(() => {
  const P = {
    vissza: '<path d="m15 5-7 7 7 7"/>', csengo: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8M10 20.5h4"/>', ember: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6"/>',
    indit: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>', allj: '<path d="M8 5v14M16 5v14" stroke-width="3.6"/>', grafikon: '<path d="M3.8 20.5v-6h4.4v6zM9.8 20.5v-10h4.4v10zM15.8 20.5v-17h4.4v17z"/>',
    csapat: '<circle cx="12" cy="7.8" r="3.2"/><path d="M6 19.6c.2-3.9 2.4-5.9 6-5.9s5.8 2 6 5.9zM7.6 10a2.8 2.8 0 1 1 .4-5M16.4 10a2.8 2.8 0 1 0-.4-5M5.6 13.4C3 13.6 1.4 15.2 1.2 18.2h2.2M18.4 13.4c2.6.2 4.2 1.8 4.4 4.8h-2.2"/>',
    jatekosok: '<circle cx="7.6" cy="8" r="3.3"/><circle cx="16.4" cy="8" r="3.3"/><path d="M1.6 19.4c.2-3.7 2.3-5.6 6-5.6s5.8 1.9 6 5.6zM12.6 15.2c.9-.9 2.2-1.4 3.8-1.4 3.7 0 5.8 1.9 6 5.6h-6.2"/>',
    plusz: '<path d="M12 5v14M5 12h14"/>', undo: '<path d="M4 5v5h5"/><path d="M4.6 10A8 8 0 1 1 4 13.5"/>', zaszlo: '<path d="M5 21V4.5c4-2 8 2 13 0v10c-5 2-9-2-13 0"/>',
    beallitas: '<path fill="currentColor" stroke-width="1.2" fill-rule="evenodd" d="M10.1 4.9L10.3 2.3L13.7 2.3L13.9 4.9L15.7 5.6L17.6 4L20 6.4L18.4 8.3L19.1 10.1L21.7 10.3L21.7 13.7L19.1 13.9L18.4 15.7L20 17.6L17.6 20L15.7 18.4L13.9 19.1L13.7 21.7L10.3 21.7L10.1 19.1L8.3 18.4L6.4 20L4 17.6L5.6 15.7L4.9 13.9L2.3 13.7L2.3 10.3L4.9 10.1L5.6 8.3L4 6.4L6.4 4L8.3 5.6zM12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z"/>',
    pipa: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', tobb: '<path d="M4.5 12h.01M12 12h.01M19.5 12h.01" stroke-width="4.2"/>', kupa: '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.5c0 3 1.2 4.7 3.7 5M17 6h3.5c0 3-1.2 4.7-3.7 5M12 15v4M8 20.5h8"/>',
    villam: '<path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11.5h-6z"/>', meres: '<path d="M3.5 18A9 9 0 0 1 19.4 9.8M12 15l4.2-4.6M7 11.4l.7.6M12 8.9v.9M6 15.6h.9"/><path d="M19.4 9.8a9 9 0 0 1 1.1 8.2" stroke="#FF7A45"/>', kereses: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    teljes: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', kamera: '<path d="M3 7h12v10H3zM15 11l6-3.5v9L15 13"/>', ora: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>', fel: '<path d="M12 20V4.5M5.5 11 12 4.5l6.5 6.5"/>', lefele: '<path d="M12 4v15.5M5.5 13l6.5 6.5 6.5-6.5"/>', le: '<path d="m6 9 6 6 6-6"/>', uto: '<path fill="currentColor" stroke-width="1" d="M12 2.6a6.8 6.8 0 0 0-3 12.9l1.5-.5v4.8a1.5 1.5 0 0 0 3 0V15l1.5.5a6.8 6.8 0 0 0-3-12.9"/>', labda: '<circle cx="12" cy="12" r="7" fill="currentColor"/>',
  };
  pongo.ico = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
  // a jel: ütő és labda egyben
  const jel = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="19.5" cy="12" r="10.5"/><path d="m10.3 17.6 4 4-6.6 6.3a3 3 0 0 1-4.1-4.3z"/></svg><b>PONGO</b>';
  for (const h of document.querySelectorAll(".fejlec")) {
    h.insertAdjacentHTML("afterbegin", (h.dataset.back ? `<a class="ikon" id="vissza" href="${h.dataset.back}" aria-label="Vissza">${pongo.ico("vissza")}</a>` : "") + `<a class="jel" href="/" aria-label="Pongo, főmenü">${jel}</a>`);
  }
  for (const i of document.querySelectorAll("i[data-ico]")) i.outerHTML = pongo.ico(i.dataset.ico);
})();
