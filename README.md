# Сереге, 28

Сайт-поздравление: вопрос, тир, платформер, «приз» и настоящий подарок в конце. Статика без сборки, работает на GitHub Pages.

## Как подарить

1. Settings → Pages → Deploy from a branch → выбрать ветку и папку `/ (root)`.
2. Код Steam уже зашит в `js/gift.js` в зашифрованном виде. Отправить Сереге ссылку с ключом после `#`, целиком.
3. Если код понадобится заменить: открыть `make.html` на сайте, ввести новый код и отправить полученную ссылку.

Код нельзя добавлять в файлы репозитория: он публичный. Ключа в репозитории нет, он только в ссылке после `#`. Шифр AES-256-GCM.

## Что где

- `js/main.js` — сценарий и тексты
- `js/type.js` — анимация текста
- `js/shooter.js` — тир. `GOAL` и `TIME` вверху файла: сколько попаданий и секунд
- `js/platform-core.js` — уровень и физика, `js/platformer.js` — графика
- `js/prize.js` — показ одежды и воды, `js/water.js` — бутылка с ценником
- Правильные ответы заданы в `js/main.js` и `make.html`. Если их менять, то в обоих файлах, и потом сделать ссылку заново.

Локально: `python3 -m http.server`, затем `localhost:8000/?step=2` открывает нужный этап (0–6).

## Ассеты

- Пистолет, стол, ящики, бочки, лампа, текстуры и HDRI: [Poly Haven](https://polyhaven.com), CC0
- [Winter Jacket](https://sketchfab.com/3d-models/f77f7f7c14854173a60544dee5f7de0f), flowstudio, CC BY 4.0, упрощена и перекрашена
- [Beanie](https://sketchfab.com/3d-models/ff6dc83c818c4e2aa722cb89e6ada577), oluwaphemi, CC BY 4.0, перекрашена
- [Black jeans](https://sketchfab.com/3d-models/50fd334123164e3eaeb95fffd88f166b), assetfactory, CC BY 4.0
- Рука: [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles), MIT
- three.js (MIT), GSAP (Standard License), шрифты Unbounded и Sofia Sans Extra Condensed (OFL)

Ответ про стельки: патенты [DE 844198](https://patents.google.com/patent/DE844198C/de) и [DE 829638](https://patents.google.com/patent/DE829638C/de), оба выданы в 1952 году.
