# Research files

Choose a project to find the figures, playback files and still previews.

| Project | Browse files |
| --- | --- |
| Hybrid finite element–neural operator solver | [Plate](hybrid/plate/) · [Cylinder](hybrid/cylinder/) · [Bracket](hybrid/bracket/) · [Fiber composite](hybrid/fiber/) · [Covers](hybrid/) |
| ConvLSTM | [Battery concentration and stress](convlstm/) |
| PINNs | [Burgers shocks](pinn/) |
| LLM | [Mechanics fine-tuning](llm/) |

Each animation has one active `.seek.mp4`. The [CV figures](../_pages/cv.md) link to it directly. The [project cards](../_data/projects.yml) play the same files in order, starting with `preview` and then `preview_next`. The indexes also list earlier versions. Each row groups files with the same base name. A label such as `640w` identifies a WebP preview 640 pixels wide.

For the previous GIF inputs and separate animated covers, see the [archived media tree](https://github.com/cyhcyh070126-bot/cyhcyh070126-bot.github.io/tree/a0883fac585075d855186a1d94f778c5743ba432/images/research). The current cards only need the shared movies and still posters.

## Adding research media

1. Keep the original filenames of published media. Put new figures, animations and videos in [images/research](../images/research/) and figure PDFs in [files/research](../files/research/).
2. Keep the editable drawing project and its inputs. Render the updated animation as a silent H.264 MP4 with a front-loaded index, e.g. `cylinder_transolver_workflow.seek.mp4`. Reuse the same file for all card sizes and the reader. Keep a small static `.poster.webp` or `.opening.webp` for the first paint.
3. After changing a movie, rebuild its seek data and timeline thumbnails with `python scripts/media/prepare-seek-index.py --previews cylinder_transolver_workflow` (replace the example stem). Check playback, a seek near the end and the card-to-reader transition. The [card script](../assets/js/section-images.js) controls preview speeds independently of the reader.
4. Stage the new files with Git, run `npm run index:research`, then review and stage the updated indexes. For a new project, add its filename rule in [the index script](../scripts/media/index-research.cjs) and a link above.

This directory is excluded from the website build. Its contents are still public on GitHub. Keep unpublished working files that may be shared publicly in their project folder, separate from the files served by the website.
