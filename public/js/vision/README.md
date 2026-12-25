Labdakövetés a [pingpong-vision](https://github.com/orientpine/pingpong-vision) 1.1.35-ből (MIT, © 2026 orientpine, lásd LICENSE).

Eltérések az eredetitől:
- `rally.js`: az ütésfajták kódja koreai helyett `serve`, `smash`, `lob`, `drive`, `push`, `fh`, `bh`
- `pose.js`: a MediaPipe és a modell helye `/vendor/`
- `camera-guide.js` (állványsegéd): magyar szövegek, és ide került a `phoneTilt` az eredeti `camera-guide-ui.js` fájlból; `guards.js` (lassulásvédelem, fényerő) változatlan
- `i18n.js`: saját, csak az angol szöveget adja
- nem vettük át: felület, versenykezelő, klipfelvevő, több kamera, hang

A MediaPipe Pose Landmarker modell és a `@mediapipe/tasks-vision` csomag Apache-2.0 (`public/vendor/LICENSE-mediapipe.txt`).
