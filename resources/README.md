# Research files

Choose a project to find the original figure or animation, the player video and the available preview sizes together.

| Project | Browse files |
| --- | --- |
| Hybrid finite element–neural operator solver | [Plate](hybrid/plate/) · [Cylinder](hybrid/cylinder/) · [Bracket](hybrid/bracket/) · [Fiber composite](hybrid/fiber/) · [Covers](hybrid/) |
| ConvLSTM | [Battery concentration and stress](convlstm/) |
| PINNs | [Burgers shocks](pinn/) |
| LLM | [Mechanics fine-tuning](llm/) |

The [CV figures](../_pages/cv.md) and [project cards](../_data/projects.yml) select the versions shown on the website. The indexes also list earlier versions. Each row groups files with the same base name. A label such as `640w` identifies a WebP preview 640 pixels wide.

## Adding research media

1. Keep the original filenames of published media. Put new figures, animations and videos in [images/research](../images/research/) and figure PDFs in [files/research](../files/research/).
2. Follow the prefix used for that project. Keep a shared base name for related files such as `cylinder_transolver_workflow.gif`, `.poster.webp` and `.seek.mp4`.
3. Stage the new files with Git, run `npm run index:research`, then review and stage the updated indexes. For a new project, add its filename rule in [the index script](../scripts/media/index-research.cjs) and a link above.

This directory is excluded from the website build. Its contents are still public on GitHub. Keep unpublished working files that may be shared publicly in their project folder, separate from the files served by the website.
