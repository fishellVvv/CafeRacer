# Fuentes locales de CafeRacer

Se distribuyen los archivos variables originales de Antonio y Manrope, sin modificar, convertir ni recortar. Proceden del repositorio oficial [Google Fonts](https://github.com/google/fonts/tree/86aced91de05cd4f96a06838124cca45be337b2b/ofl), revisión `86aced91de05cd4f96a06838124cca45be337b2b`. No se requieren paquetes npm ni conexiones con Google Fonts desde el navegador.

| Familia | Archivo local | Pesos variables | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| Antonio | [Antonio-variable.ttf](antonio/Antonio-variable.ttf) | 100–700 | 74.104 | `9e95a2258ecdf3e45c72c5bbea1c4cd350e8f7bebc87c9dba53b29b1890b8903` |
| Manrope | [Manrope-variable.ttf](manrope/Manrope-variable.ttf) | 200–800 | 164.700 | `3ae11c49db0455a3cc33e37d380f20fdb8c7f8b41dc07625c177e3d87a9d6ae6` |

Ambas familias se publican bajo SIL Open Font License 1.1. Se conservan íntegros los avisos de copyright y las licencias [de Antonio](antonio/OFL.txt) y [de Manrope](manrope/OFL.txt). La licencia permite uso, incrustación y redistribución con el software bajo sus condiciones, conservando los avisos y el texto de licencia; las fuentes no se venden por separado ni se relicencian. Estos recursos tienen su propia licencia, independiente del código del proyecto.

Fuentes originales y metadatos verificables:

- Antonio: [binario original](https://raw.githubusercontent.com/google/fonts/86aced91de05cd4f96a06838124cca45be337b2b/ofl/antonio/Antonio%5Bwght%5D.ttf), [metadatos](https://github.com/google/fonts/blob/86aced91de05cd4f96a06838124cca45be337b2b/ofl/antonio/METADATA.pb) y [licencia original](https://github.com/google/fonts/blob/86aced91de05cd4f96a06838124cca45be337b2b/ofl/antonio/OFL.txt).
- Manrope: [binario original](https://raw.githubusercontent.com/google/fonts/86aced91de05cd4f96a06838124cca45be337b2b/ofl/manrope/Manrope%5Bwght%5D.ttf), [metadatos](https://github.com/google/fonts/blob/86aced91de05cd4f96a06838124cca45be337b2b/ofl/manrope/METADATA.pb) y [licencia original](https://github.com/google/fonts/blob/86aced91de05cd4f96a06838124cca45be337b2b/ofl/manrope/OFL.txt).

`src/styles/fonts.css` declara los rangos de peso reales con `@font-face` y `font-display: swap`; `index.html` precarga ambos archivos. Vite copia fuentes, licencias y esta procedencia al build mediante `public/`. Los hashes, los ejes de peso y 16 glifos españoles se han contrastado estáticamente, y el servidor Vite entrega los recursos originales por HTTP. La carga y sustitución visual de las fuentes, el rendimiento percibido y su efecto real sobre CLS requieren comprobación posterior en navegador.
