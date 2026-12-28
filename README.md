<p align="center">
  <a href="https://contactraghav.web.app/"><img src="./docs/header.svg" width="100%" alt="A still lake at first light, with my name standing in the water" /></a>
</p>

A cable car ride down into twelve places. Each one holds something I made, built from its own repository, and you can use it: shield a window, press the SOS button, drive the car through the tunnel, wipe the rain off the glass.

**[Take the ride](https://contactraghav.web.app/)**

## The places

| Place | What you can use there |
| --- | --- |
| A lake at dawn | My name, with a piece of every project built into the letters |
| A bright room at midday | [StreamShield](https://github.com/raghavatgit/StreamShield), and the second screen your viewers get |
| Hills at blue hour | [Aegis-Raksha](https://github.com/raghavatgit/Aegis-Raksha), the wearable and the relays behind it |
| A road tunnel | [NavDrishti](https://github.com/raghavatgit/NavDrishti), and where bare sensors think the car is |
| A field in late sun | [Agrostat](https://github.com/raghavatgit/Bitverse-Agrostat), a cut block of soil with the probe in it |
| Inside a PC | [AnxiouslyOptimized](https://github.com/raghavatgit/AnxiouslyOptimized), and the things being cleaned |
| A shelf in the evening | [YTM Player](https://github.com/raghavatgit/vencord-ytm-player) as a real device |
| A drive-in in the desert | Films of three client sites |
| A window in the rain | [Zenflow](https://github.com/raghavatgit/Zenflow), with glass to wipe and a timer to start |
| A reading room | [My notes](https://github.com/raghavatgit/til), in a drawer of index cards |
| A room at night | My desk, with live keys |
| The same lake at night | Lanterns you set afloat |

## Run it

```sh
npm install
npm run dev     # work on it
npm run build   # make the site in dist/
```

It's written in TypeScript with three.js. All the text is in [index.html](./index.html) and each place is a file in [src/sets](./src/sets). [DESIGN.md](./DESIGN.md) has the look and the rules. Without 3D graphics, the site shows still pictures instead.

`npm run deploy` publishes to my own Firebase project, so change [firebase.json](./firebase.json) and the project name before using it.

Skies, surfaces and most props come from [Poly Haven](https://polyhaven.com) (CC0). The fonts are BBH Hegarty and Host Grotesk, and the name on the first page is drawn from Carattere (all SIL Open Font License).

<p align="center">
  <a href="https://github.com/raghavatgit/StreamShield"><img src="./docs/next.svg" width="100%" alt="Next stop: StreamShield" /></a>
</p>

[Raghav Goyal](https://github.com/raghavatgit) · [Issues](https://github.com/raghavatgit/portfolio/issues)
