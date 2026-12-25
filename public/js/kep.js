// Fénykép és címer feltöltése. A böngésző kicsinyít, így a nyilvános kép kicsi, és a fotó rejtett adatai (hely, telefon) sem kerülnek fel.
import { COUNTRIES, avatar, esc, face } from "./ui.js";

// square: arcképnél a kép közepe, felülről; címernél az egész kép, átlátszó háttérrel
async function shrink(file, size, square) {
  const im = await createImageBitmap(file), side = Math.min(im.width, im.height), k = square ? size / side : Math.min(1, size / Math.max(im.width, im.height));
  const w = square ? size : Math.round(im.width * k), h = square ? size : Math.round(im.height * k), c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const x = square ? (im.width - side) / 2 : 0, y = square ? (im.height - side) / 4 : 0;
  c.getContext("2d").drawImage(im, x, y, square ? side : im.width, square ? side : im.height, 0, 0, w, h);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("ez a kép nem olvasható"))), square ? "image/jpeg" : "image/png", 0.88));
}
export async function setCrest(team, file) {
  let photo = "";
  if (file) { const b = await shrink(file, 192, false); ({ id: photo } = await pongo.send("POST", "/api/blobs", b, b.type)); }
  return pongo.send("PUT", "/api/face", { kind: "teams", name: team, photo });
}

// a játékos fényképe, országa és klubja egy ablakban; box: a <dialog>
export function editFace(box, name) {
  const f = face("players", name);
  let photo = f.photo ?? "", file = null;
  box.innerHTML = `<form class="arc"><h2>${esc(name)}</h2><div class="elonezet">${avatar(name)}<div class="sor"><label class="btn">Fénykép választása<input type="file" accept="image/*" class="rejtett"></label><button class="btn" type="button" data-nincs ${photo ? "" : "hidden"}>Fénykép törlése</button></div></div>
    <label>Ország<select name="country"><option value="">Nincs megadva</option>${COUNTRIES.map(([k, n]) => `<option value="${k}" ${k === f.country ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <label>Klub<input name="club" maxlength="40" autocomplete="off" value="${esc(f.club ?? "")}"></label>
    <p class="apro">A fényképet mindenki látja, aki megnyitja az oldalt, ezért csak a játékos beleegyezésével tölts fel képet.</p>
    <p class="hiba" role="alert" hidden></p><div class="sor"><button class="btn fo">Mentés</button><button class="btn" type="button" data-megse>Mégse</button></div></form>`;
  const form = box.firstElementChild, face_ = form.querySelector(".avatar"), clear = form.querySelector("[data-nincs]"), err = form.querySelector(".hiba"), plain = face_.innerHTML;
  form.querySelector("[type=file]").onchange = async (e) => {
    err.hidden = true;
    try { file = await shrink(e.target.files[0], 320, true); face_.innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`; clear.hidden = false; }
    catch { file = null; face_.innerHTML = plain; err.textContent = "Ezt a képet nem tudom megnyitni. Válassz JPG vagy PNG fájlt."; err.hidden = false; }
  };
  clear.onclick = () => { file = null; photo = ""; face_.textContent = ""; clear.hidden = true; };
  form.querySelector("[data-megse]").onclick = () => box.close();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const go = form.querySelector(".fo"); go.disabled = true; err.hidden = true;
    try {
      if (file) photo = (await pongo.send("POST", "/api/blobs", file, file.type)).id;
      await pongo.send("PUT", "/api/face", { kind: "players", name, photo, country: form.country.value, club: form.club.value });
      box.close();
    } catch (x) { err.textContent = `Nem mentettem el: ${x.code}.`; err.hidden = false; }
    go.disabled = false;
  };
  box.showModal();
}
