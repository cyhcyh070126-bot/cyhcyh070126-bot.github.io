# Research files

Choose a project to find the figures, playback files and still previews.

| Project | Browse files |
| --- | --- |
| Hybrid finite element–neural operator solver | [Plate](hybrid/plate/) · [Cylinder](hybrid/cylinder/) · [Bracket](hybrid/bracket/) · [Fiber composite](hybrid/fiber/) · [Covers](hybrid/) |
| ConvLSTM | [Battery concentration and stress](convlstm/) |
| PINNs | [Burgers shocks](pinn/) |
| LLM | [Mechanics fine-tuning](llm/) |

Each animation has one active `.seek.mp4`. The [CV figures](../_pages/cv.md) link to it directly. The [project cards](../_data/projects.yml) play the same files in order, starting with `preview` and then `preview_next`. The indexes also list earlier versions. Each row groups files with the same base name. A label such as `640w` identifies a WebP preview 640 pixels wide.

Projects and CV share one looping `.card.gif` per movie for browsers that cannot autoplay the MP4. Its frame delays already include the card speed (FEM–NO 1.8×, ConvLSTM 1.6×, PINN and LLM 1.5×). During normal playback the browser skips the GIF. The full player always opens the MP4 at 1×. The [archived media tree](https://github.com/cyhcyh070126-bot/cyhcyh070126-bot.github.io/tree/a0883fac585075d855186a1d94f778c5743ba432/images/research) contains the earlier GIFs and separate covers.

## Adding research media

1. Keep the original filenames of published media. Put new figures, animations and videos in [images/research](../images/research/) and figure PDFs in [files/research](../files/research/).
2. Keep the editable drawing project and its inputs. Render the updated animation as a silent H.264 MP4 with a front-loaded index, e.g. `cylinder_transolver_workflow.seek.mp4`. Reuse the same file for all card sizes and the reader. Keep a small static `.poster.webp` or `.opening.webp` for the first paint.
3. After changing a movie, rebuild its seek data and timeline thumbnails with `python scripts/media/prepare-seek-index.py --previews cylinder_transolver_workflow` (replace the example stem). Check playback, a seek near the end and the card-to-reader transition. The [card script](../assets/js/section-images.js) controls preview speeds independently of the reader.
4. Run `python scripts/media/prepare-card-gifs.py cylinder_transolver_workflow` for the same stem with FFmpeg on PATH. Use `python scripts/media/prepare-card-gifs.py --check` to verify every loop and its timing. Keep `preview_seconds` in the Projects data in sync with the original movie durations, in playlist order.
5. Stage the new files with Git, run `npm run index:research`, then review and stage the updated indexes. For a new project, add its filename rule in [the index script](../scripts/media/index-research.cjs) and a link above.

This directory is excluded from the website build. Its contents are still public on GitHub. Keep unpublished working files that may be shared publicly in their project folder, separate from the files served by the website.
