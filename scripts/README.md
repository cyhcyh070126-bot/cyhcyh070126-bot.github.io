# Website maintenance

Run commands from the repository root unless a row specifies another folder. The site reads its content from [pages](../_pages/) and [data](../_data/).

| Task | Files and commands |
| --- | --- |
| Build browser assets | [build-js.cjs](build-js.cjs) runs through `npm run build:js`. [subset-icons.py](subset-icons.py) rebuilds the icon fonts when the glyph list changes. |
| Find project media | [media/index-research.cjs](media/index-research.cjs) groups Git-tracked files by project. Run `npm run index:research` after staging new media, or add `-- --check` to verify the existing indexes. |
| Prepare images | [media/](media/) contains the Sharp scripts for optimization, responsive images and small placeholders. They can update the CV markup and image metadata. |
| Prepare video | [prepare-reader-motion.py](media/prepare-reader-motion.py) builds seekable MP4s from the GIFs using FFmpeg and FFprobe. Run it with `--help` for options. |
| Draw research figures | [figures/](figures/) contains the PINN drawing, network repair and PDF export scripts. |
| Export CV data | [cv/](cv/) converts Markdown to the legacy JSON format. The [web CV](../_pages/cv.md) and [downloadable CV](../files/Yanghao_Chen_CV.pdf) are maintained separately. |
| Generate publication or talk records | Run the template tools inside [markdown_generator/](markdown_generator/). They expect the target collections at the repository root. |
| Rebuild the talk map | Run [talkmap.py](talkmap/talkmap.py) from the root or the [notebook](talkmap/talkmap.ipynb) from its own folder. The [workflow](../.github/workflows/scrape_talks.yml) reads `_talks/*.md` and updates the [published map](../talkmap/). |
| Test the website | `npm test` runs the [Node.js tests](../tests/), including the viewer, navigation and media tests. |

Keep new maintenance tools with the related scripts. Place test files in `tests/` using the `.test.cjs` suffix. The website build excludes both directories.
