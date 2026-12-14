# Photo sources

The starter photos in `data/photos/` are for team testing only. Replace them with the farm's own photos as soon as the owner sends them.

- **Coffee:** RoCoLe, a Robusta coffee leaf image dataset. J. Parraga-Alava, K. Cusme, A. Loor, E. Santander (2019), Mendeley Data, doi:10.17632/c5yvn32dzg.2. Licence: CC BY 4.0. The files were downloaded from the Hugging Face copy `InriaXagriscienceFM/rocole_robusta_coffee_leaf_kaggle_classification`. Only the file names were changed.
- **Tomato and bell pepper:** PlantDoc. D. Singh et al. (2020), "PlantDoc: A Dataset for Visual Plant Disease Detection", https://github.com/pratikkayal/PlantDoc-Dataset. Licence: CC BY 4.0. Only the file names were changed.

PlantDoc's photos were collected from the web, and some carry stock-photo watermarks, so the original photographers' rights are unclear. Don't publish these photos on a public site. `.gitignore` excludes `data/photos/` for this reason. Run `node eval/fetch-photos.mjs` to download them again.

## Coffee benchmark

`data/coffee-benchmark/` (gitignored, about 390 MB) holds the other 1,544 RoCoLe photos: every photo in the set except the 16 starter photos. It is downloaded by `npm run fetch-coffee` from the same Hugging Face copy, under the same licence, and only the file names were changed. Each file name keeps the row number (`coffee-rust-1033.jpg` is row 1033). The photos aren't committed, to keep the repo small.

Bell pepper stands in for chili until the team photographs real chili plants at the farm.
