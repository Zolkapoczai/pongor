// A menü maga az asztal: négy mező, a labda azon áll, ahol vagy. Nem modul, hogy már az első kirajzoláskor ott legyen,
// különben oldalváltáskor a böngészőnek nem lenne hová átívelnie a labdát.
(() => {
  const at = document.body.dataset.menu; // melyik mezőn áll a labda
  const nav = document.createElement("nav");
  nav.className = "asztal";
  nav.setAttribute("aria-label", "Menü");
  nav.innerHTML = [["jatek", "/", "Játék"], ["meccsek", "/meccsek.html", "Meccsek"], ["kamera", "/kamera.html", "Kamera"], ["jatekosok", "/jatekosok.html", "Játékosok"]]
    .map(([k, href, t]) => `<a href="${href}" ${k === at ? 'aria-current="page"' : ""}>${k === at ? '<i class="labda"></i>' : ""}${t}</a>`).join("");
  document.body.append(nav);
})();
