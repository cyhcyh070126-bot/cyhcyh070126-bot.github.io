---
layout: archive
title: "CV"
permalink: /cv/
author_profile: false
cv_page: true
redirect_from:
  - /resume
---

{% include base_path %}
{% include cv-pdf-url.html %}

<p><a href="{{ cv_pdf_url }}" target="_blank" rel="noopener noreferrer">View CV (PDF)</a> <span class="cv-links__separator">|</span> <a href="{{ '/files/Yanghao_Chen_Research_Statement.pdf' | relative_url | append: '?v=' | append: cv_pdf_version }}" target="_blank" rel="noopener noreferrer">Research Overview (PDF)</a> <span class="cv-links__separator">|</span> <a href="{{ '/files/Yanghao_Chen_Personal_Statement.pdf' | relative_url | append: '?v=' | append: cv_pdf_version }}" target="_blank" rel="noopener noreferrer">Personal Statement (PDF)</a> <span class="cv-links__separator">|</span> <a href="{{ '/projects/' | relative_url }}">Project repositories</a></p>

Academic Background
======
{: #academic-background}

<div class="cv-school">
  <img class="cv-school__seal" src="{{ '/images/schools/tongji-university-seal-128.png' | relative_url }}" alt="Tongji University seal" width="128" height="128" decoding="async" fetchpriority="high" srcset="/images/schools/tongji-university-seal-128.png 128w, /images/schools/tongji-university-seal-256.png 256w, /images/schools/tongji-university-seal.png 1280w" sizes="40px">
  <span>Tongji University, Shanghai, China</span>
</div>

- B.Eng. in Engineering Mechanics, School of Aerospace Engineering and Applied Mechanics
- Sep. 2023 - Present <span style="margin-inline-start: min(4px, 0.7vw); white-space: nowrap">(Expected Jun. 2027)</span>
- GPA: 87.22/100

<div class="cv-school">
  <img class="cv-school__seal" src="{{ '/images/schools/johns-hopkins-university-shield.svg' | relative_url }}" alt="Johns Hopkins University shield" width="128" height="128" decoding="async" fetchpriority="high">
  <span>Johns Hopkins University, Baltimore, MD, USA</span>
</div>

- Visiting Research Intern, Department of Civil and Systems Engineering
- Jan. 2026 – Present <span style="margin-inline-start: min(4px, 0.7vw); white-space: nowrap">(On-site: Jul–Sep 2026)</span>
- Research Focus: Operator Learning for Solid Mechanics

Research Interests
======

- Computational Mechanics
- Scientific Machine Learning
- Neural Operators and Surrogate Modeling
- GPU-accelerated Scientific Computing
- Differentiable Programming and Simulation

Current Research
======

- Hybrid Finite Element–Neural Operator Solvers based on Non-Overlapping Domain Decomposition
- Neural Operator Learning for Subdomain Stress Prediction
- Iterative Exchange of Interface Forces and Displacements
- Shared Neural Operators for 3D Fiber-Reinforced Composites

<h1 id="research-projects"><span id="research-experience">Research Projects</span></h1>

<div class="cv-project">
  <div class="cv-project__header">
    <div class="cv-project__title" id="fem-neural-operator">1. Hybrid Finite Element–Neural Operator Solver for Solid Mechanics (Ongoing)</div>
    <div class="cv-project__term">Jan. 2026 - Present</div>
  </div>
  <div class="cv-project__meta">
    <span><em>Research Intern<span class="cv-project__separator">|</span>Advisor: <a href="https://engineering.jhu.edu/case/faculty/somdatta-goswami/" target="_blank" rel="noopener noreferrer">Prof. Somdatta Goswami</a></em></span>
    <span><em>Johns Hopkins University</em></span>
  </div>
</div>

- **Non-Overlapping Domain Decomposition:** Used FEM to solve the outer subdomain and a neural operator to predict stress fields in the inner subdomain, coupling the two through a shared interface.
- **GPU-accelerated Data Generation:** Generated paired training data by sampling interface displacement fields with Gaussian random fields and computing the corresponding subdomain stress fields using JAX-FEM.
- **Neural Operator Training:** Trained Transolver models in JAX on the paired data to map interface displacement fields to subdomain stress fields, using a separate model with independently trained weights for each stress component.
- **Iterative Interface Coupling:** Assembled interface reaction forces from neural-operator stress predictions and applied them to the outer FEM subdomain. The FEM solve updated interface displacements, which were returned to the neural operator for the next iteration. Used IQN-ILS to accelerate convergence of the interface coupling between FEM and Transolver.

**Ongoing 3D Composite Extension:** We are extending the hybrid solver to a 100-fiber composite with non-overlapping fiber and matrix subdomains. FEM solves the matrix subdomain. Each neural operator takes a fiber’s interface displacement field as input and predicts one stress component. The same operator is reused for that component across all 100 fibers. The two solvers exchange interface forces and displacements iteratively. We apply periodic boundary conditions to eliminate fiber-end effects.<br>
See the [*fiber–matrix coupling workflow*](#fiber-coupling-workflow).

<details class="project-figures project-figures--nested" id="fem-neural-operator-figures">
  <summary aria-controls="fem-neural-operator-figure-content" aria-describedby="fem-neural-operator"><span class="project-figures__show">Show figures</span><span class="project-figures__hide">Hide figures</span><span class="project-figures__count"></span></summary>
  <div class="project-figures__body" id="fem-neural-operator-figure-content">
<details class="project-figures project-figures--group" id="fem-neural-operator-plate-figures">
  <summary aria-controls="fem-neural-operator-plate-figures-content" aria-describedby="fem-neural-operator"><span class="project-figures__label">2D Plate</span><span class="project-figures__count"></span></summary>
  <div class="project-figures__body" id="fem-neural-operator-plate-figures-content" style="--research-figure-start:0">
<div class="research-gallery research-gallery--single research-gallery--overview">
  <figure class="research-card research-card--overview" id="plate-workflow-overview">
    <a href="/files/research/plate_workflow_overview.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/plate_workflow_overview.display-640.webp 640w, /images/research/plate_workflow_overview.display-1280.webp 1280w, /images/research/plate_workflow_overview.display-1920.webp 1920w, /images/research/plate_workflow_overview.webp 3200w" sizes="(max-width: 1048px) calc(100vw - 48px), 1000px" /><img src="/images/research/plate_workflow_overview.png" alt="A plate, its subdomain mesh, eight input features and finite element reference fields for the two displacement components." loading="lazy" decoding="async" width="3200" height="1407" style="background-image:url('data:image/webp;base64,UklGRkYDAABXRUJQVlA4IDoDAABQEwCdASp4ADUAPt1iqlAopSOiqRVbeRAbiUX33v99NkkshX5zgjfPVWUHGvu4NazLwCNiMtSPKiQx2MZA5bd38Q4eOmtKYZgvXSZqEJfYeqsQbSw292zSQuA+ZZf2yAQcXcZNP6naD1esMu8Qwth5fA3rqXdF47mhWAIAQeOrMIqFaMTLQWxMdi5/tnfDtHK53DHWaX9Y5ygglrcTksR8tZUAAP75dPTKliTavnBBjUS1AF1gChOt0h0N0wLTVTYtKKqm6j2v23wEl1tHNR1ZIiJX1dNy5EozMe1Sua+l5JaWE0G33B75Aak3SIgFUgBpQhp0UPFH8scJhcXBfmTQS14IHK3M0iNs5/hFwiVJfnpvpAVQWL3AstlxEUhrIDQq8YaEzy3VFa0gWB2UzY+uPA1qimnhuexengOQisH04p9bqc6GUIaSqZIKlYwPgkwX6fGfDZGglhHiPrsBMUQTL8vU/VK6tXr/a6yazMYTHrLQDF9c3pjngKfqA3julNTESaIxhqZoJ4SJFWEwrfIMdrQM3JIaPV3xnYkXOwuGKW8EXf8195IbDv50Kw4kJhaVZyU3tprrQRALViZtLOV9YeiSgNazk1YD05lbM7tKqM6CM4WDtoeO0c3Mzy2Ml+HGseFtM8HFK/0RcqcTpwfgNIH+dRYbpUv3y21cQbd0tcuq9iPwDD7y1REkOOcYeHrvIH0eULs04cPIfWPWDzCLcj5e/asyiE5Hlue9d234sFfn2mF43wBxSLtfxSH6Xxz0bOZJExy0wOu07xETRoSiv0GQENH4c4wdrvV+GfBM59ANqBI50TbH9sgAtodknS4ZfisS/S4umMcd7ZzwExIiCgJAmySu7aHGfuLdLpFjymcmZ7/NfVwOKpzcp3ZkWv/M8/vGm2jxGl6BCet4p0ayq/Vp3CZucngxCcXe8iKdHyk60ffjBjHdP/h8UIy+HuumAZNyHsNFVv4Q4XuQwPnAznilCyUkSvu3Vf7gQijcC0Te5jwj3GlVz0xe1YRX1kbSnVVrOCWEJPNRJJzhcCo8vy/fn6BF8Q3nKtJBcBFvs4RodvYZW5qYfzG2YItCW2Vgj0sy0URD5AAA');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>2D Plate Displacement Prediction Workflow</strong><br>
      Separate Transolver models use eight features per node to predict horizontal and vertical displacements.
    </figcaption>
  </figure>
</div>

<div class="research-gallery research-gallery--plate">
  <figure class="research-card" id="plate-grf-geometry">
    <a href="/files/research/grf_hole_extraction_preview.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/grf_hole_extraction_preview.display-640.webp 640w, /images/research/grf_hole_extraction_preview.display-1280.webp 1280w, /images/research/grf_hole_extraction_preview.display-1920.webp 1920w, /images/research/grf_hole_extraction_preview.webp 2400w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/grf_hole_extraction_preview.png" alt="Four panels show the random field, the threshold plane, the extracted contour and its position on the plate." loading="lazy" decoding="async" width="2400" height="1715" style="background-image:url('data:image/webp;base64,UklGRpIDAABXRUJQVlA4IIYDAABQFgCdASp4AFYAPt1mqlCopSOiqBK7iRAbiUAac0gBwbzoY+Ezt2Lse9ADpdX6A5y7RZjUOURlrtP4cvAi+a6/P3aSfsatuz//bsmULk15U/5UOfMjgZt0xjEa9vq15Z4K05wnXTIanBFmjHgmEntLhEX9O5Btwhxwi5QxlTw8rjdGBfQJUHhJGRPFMLSNySm2tq0+1At/tXagChstSjl5HXh2gRYZndyAVBvcH+WoKrU+UH0XcQuQycpgAP72ULcZuAh11GyZfX2zqrFH/v7SQL4wvkAXhhyAc7t3zgWTuVs9sesWjSAM92fwmBZJzEe/025UvMJ9CBVBaf1lIGRl0PpYzsbY2pXFUw59Cnufqv1AzUaKm0y5AbMWbzDT7iAyeDwrUbZu3i5WIR8CMxeRxnYzv+iVxzurHn/lxJQKWnLcvxHNlXyoXSQWAa+S8KAbsbYi+XQV/PVd7zfQeqESWrP6R8FffpZiqI723UtsnPdE9sMGUyEYA2hub0pNibtHlG5cp2C/hubkBkRghQFK44LWgEhSyzGQibw6MB2gmqxd0TsujHhOsQOZkjNaMk5pYxusxgBpkBFhSfTVvV9tcmAArxYADrPxgi9mY5p+bIlimUGJ7WGWdNJVox2rS2ewjaHrpagSNNEzoOBaJ7Jyn4m6JZQ943hGPkV9OuccQeTBWmJeZe4IOpZAuH27ZCuxmUCvtocMeXt70aXIVcZsd70LqUffk6XVYluu1DyVlAi2RLUpKZ4pO3JF9ooEsELNBdE/lstLHel4kpnaiJGpfaw5F+8GH9SdZPmngZWyHwDaEBloIQBiYJNYCWPlm1bWdELAs0WipNdx2dfVL7GDnU21gdkWxzQajX6OAcuTZm79Ae66MPiVhfWvWEVbHY9z/4SzDDqk2m5yoV8P9iVYAVPoEvCNKpIKvn/TE6w4Qg59zW6ClvIfHdLo5mUDCFHvpy2ntdfoYXMiWhByQ6ZJkz580YWmOLxU/VGuBMgsQro9og4lKPb4IwbuYzn91NOK3TXNBAhDizXpDOnUQUCdt4s9hglDDEJBZQbB++5BHuHwsNj+xpfLy8wkxRSwPcEjz1kc6cTU22168dv37k+SozIW/LO7WNUSwt9TDbZloCkvcdTMnFtMXLxmmub+3uEIuNtxiRTumqdlYm8Jnz36759ygACuEc2ltwiDl0vGryOsAAAAAA==');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>GRF-Based Subdomain Selection</strong><br>
      A level contour of a windowed Gaussian random field (GRF) defines the inner subdomain.
    </figcaption>
  </figure>

  <figure class="research-card" id="plate-domain-decomposition">
    <a href="/files/research/plate_domain_split.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/plate_domain_split.display-640.webp 640w, /images/research/plate_domain_split.display-1280.webp 1280w, /images/research/plate_domain_split.display-1920.webp 1920w, /images/research/plate_domain_split.webp 3200w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/plate_domain_split.png" alt="The full triangular mesh separates into an outer mesh with an opening and a matching inner mesh." loading="lazy" decoding="async" width="3200" height="2596" style="background-image:url('data:image/webp;base64,UklGRgwCAABXRUJQVlA4IAACAAAwEQCdASpvAFoAPt1iqlEopSOipJK9URAbiWcvQS4A0FiPyZRN1d215iyckoaLlFPgr+enk+z+4ma6oe9jNXrhhyPHzkbZ99lwB97LyB6kTnacKcW4lqJ9eu6cZnl7io9ZVXTh3BPDhwDW8LsyoI3Ux51/k9dVIVObdHgdBZqYYcOc9bAt5PD9azYZDjsYxnq/wAD+9lDzetkLbVlgr4VrhIINZGyVaXx9roru4tAvnkOa19EjKN8nb8ELkhtLuCVcqfsufBA2P/dQ9fbo2vkFhY+gBqWue0DrUTxv8C3mCVvnadDfWBmxj4f/O29n2p+ry0LA2vjvdpggDvUajDy+YBrtQ0n8c/RZeF1O4sHB+Z3/FgEq2TvxaW48KI+AXIqvtzkewKjeSBJYP7k1OVRlHC4QUaMAnSX1ISgH/FJL8KCvM06x0iepoBrfMVAbk4lEAHxgre5Kk/kxKriAloCkCnOyU5FiGgTyTZSGlblggyRNYc7vX4pNB73GJLo64gh80gsUXJJJStJeGngUjmd12a3kB2dBzUqfJ1zIC0icHJWhiCzJGIjOzAbMoy9+Xd5JPr1AFc0dWp9Ec6hiTbrZJeUjKWN89V1JU5PVcDFZXqdt/ebsJSJwbXCRY8GAgrtfriD9djSptPzQgG2sygXUJdMU+iTEqYQbL8dGwAAAAA==');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Non-Overlapping Domain Decomposition</strong><br>
      The outer FEM mesh and inner subdomain mesh share 32 vertices along the orange interface.
    </figcaption>
  </figure>

  <figure class="research-card" id="plate-mesh-orders">
    <a href="/files/research/plate_mesh_orders.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/plate_mesh_orders.display-640.webp 640w, /images/research/plate_mesh_orders.display-1280.webp 1280w, /images/research/plate_mesh_orders.display-1920.webp 1920w, /images/research/plate_mesh_orders.webp 3200w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/plate_mesh_orders.png" alt="The same 200 triangles have 117 vertices in P1. In P2, 316 yellow mid-edge nodes bring the total to 433." loading="lazy" decoding="async" width="3200" height="2009" style="background-image:url('data:image/webp;base64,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');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Linear and Quadratic Meshes</strong><br>
      Each yellow node lies halfway between two vertices of a triangular element.
    </figcaption>
  </figure>

  <figure class="research-card" id="plate-boundary-conditions">
    <a href="/files/research/plate_boundary_displacements.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/plate_boundary_displacements.display-640.webp 640w, /images/research/plate_boundary_displacements.display-1280.webp 1280w, /images/research/plate_boundary_displacements.display-1920.webp 1920w, /images/research/plate_boundary_displacements.webp 2400w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/plate_boundary_displacements.png" alt="Yellow circles and square markers on the subdomain correspond to positions on the blue and green displacement curves." loading="lazy" decoding="async" width="2400" height="949" style="background-image:url('data:image/webp;base64,UklGRpoBAABXRUJQVlA4II4BAABwCwCdASp4AC8APt1cpUyopSOiMrN8yRAbiWcA1BgN5Y02BcT+ENyBqmf1L0CRMco92B5QPK9mBdpDS0jUzPUNjzEN4EAad0An+16nzHQG8NY6AjCNXq4vVzxSN0ZsbXybo5ZIAP70nYIBRv3Vp9OSQ+SJ3P7Fqf58ENX8pITIGtLRZCe1byD350g7+5CUv+Eq/ISWb8FwDShY9vWAmlPuUyFMgHKc4xWW7dzRjxDGVrwcL5AhJUQuApkn0E1ROXH7hIwrfY4XDFAHD4RLc4dXaJpnbr82rsJxdV8q20nrDoWNRmqRvweTsi9SbHOgQSSD5dGkut5EXLGI4MfUZThRQgwMcjuy6Fn7EIVf144EbBL339A6/z0jjcDIYbGbjlfRkeDtQ1fAAPEW6RWFMmDRlwIWBAi1Qj88W/LECHmGGeHo10jI2rR1hKpUR4sxwQqDl0WvBJIHhlRuVpl7oyliV+XL9nKTtRwwHzY9Fn1Xe/jB0otfHJSrjoCzV9k9C9OWxMX8YRehyDcjUgAAAA==');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Interface Displacements</strong><br>
      The markers match points on the interface to the horizontal and vertical displacement curves.
    </figcaption>
  </figure>

  <figure class="research-card" id="plate-pointcloud-inputs">
    <a href="/files/research/plate_pointcloud_inputs.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/plate_pointcloud_inputs.display-640.webp 640w, /images/research/plate_pointcloud_inputs.display-1280.webp 1280w, /images/research/plate_pointcloud_inputs.display-1920.webp 1920w, /images/research/plate_pointcloud_inputs.webp 3200w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/plate_pointcloud_inputs.png" alt="The eight input columns encode position, horizontal and vertical boundary conditions, Young’s modulus and Poisson’s ratio." loading="lazy" decoding="async" width="3200" height="2000" style="background-image:url('data:image/webp;base64,UklGRpQEAABXRUJQVlA4IIgEAAAQFgCdASp4AEsAPt1iqFEopSOipzqq0RAbiWMAzqXCt3m/dtp3mL6sc/WaxVIDwF1VJ45EO9H+CI7rJN9NmCyj1ceKa3N7xpVDV/gHPWZKCq5muELSQRm67Jz7ph3tG8w6We4esz8NvSnmwzJ47g1Jf2qjDpRnZa2MPuH/8TNgafa6rHCKQyKgXgsOiF9XEyVfAAogdHE2ouXOCzlei/ev/cSnqtrDcW9C/+DzfBy4GWwVqRqlinyVEAD++hVaXBWTw38FhQOHotF5oxFRGuGG8fqaSfhM360nAWK4UEUf64cEmdrFA5VUn6JJUfVRTYY0ZNV5TC+DOVEYIbSeBwjkRiFUEjlSZUb5dcO08q/bGZBsBtMVDocS6KUyn4wsuRzaKJ7dTiHIKHgO5GN1VN5tj18Dc2PaAHcuko2hq+m0KOAfcZ4yyssB16Pu/p7DxpxHmL19I1c4ZXW8fCAgQqUOY0s3FFpU9nqR2UI1hgkTfwBldRQrANmSCdhgMqzz/6/KIFkJg3boLv5a3/AgDXIeFI7+88kbagBRPSpMeVP61MXvHq10PUqnABeq1PZnwZvue9qnec2vbbFhemDGmTzmwHrDIozxDB7YUgr0GYAI12ia4t/KgTXXlHxTMhAHi/d2LqCP2glUUVP4/sz+7y2eGgMHSzhQw7WUEug4aKdfhEmQSShOglPCIIbtiwg3e2QU52Jaw/jp3QCsl9vzN2W4Wxx2NzzT7+pGrCbSTTKTROiqfzumA4PpLheqXTEIF9rtXEwBi0kmwatvGCNvrzVoSsf8rZXKb9r0sgVdjJjnN5XW0jmfqv4ITVmaA7aL+QkA5DrQ421Wlk3KOsnxinlab7KXSpfXvX0SQYwgJtsgmJ0pPwL2SpRSh6ibVQPi6pdlQL2yX265YvwNrLQYplwDMKYcW9C0qKH6J0Z/qa8blOJoHi393vK6cLTyLkcsoD5Nc3t5HsE/kqZAl5DDs1F5LyWncDp3/wa90Hk1livLpnbizHz8Ipu9Gza//nY+f5H7l7gK0t+JphWWv9PUWxlChvbFD7gEJVcAjWigS5CAVjvL+6MWxeS97KsYUiIqdp0EShg9dapVMOZAbNHRufRrXPpU+TIAZ1wk7mgYhx0EX+ECa95squ8CDrLh+NLAemu8qVzkKcOFAczSLD5DKNaVc7nwy2An3cJI/iSHBxYYx9QA16XT8gQAQz9zzCGpzWUtJuny22pONyek4Ol7UPXkGrRO3qufljso+E4HgLGNAusOOYM1MORd0ELugTIfjcxMJaXtWzpQUWr6OS33/bfQxk2VuJIEJphS02Pq0OJXcuEe3+abe/lJDhWCLyVVZq3NPheX3Sm2TSNJcjGJuF/GeS+GAYsSW60Pmze58+Tjgb4f8DF34/UpPpR1/857kOWU3JC38Mrmv2xJq4MpHHBHl2APD5lC+7+f+Mp2yCySsiEA/zpD5qDfojeBcfKmE00jFr0BkVzlSDugge0eRzselco7Hlf/d1ffa6XoAnFNOvs03ZdmFucZHYBPzhL9oxjFkkEgKLgAAA==');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Point-Cloud Inputs</strong><br>
      Each node carries two coordinates, a constraint flag and displacement for each direction, and two material properties.
    </figcaption>
  </figure>

  <figure class="research-card" id="plate-displacement-prediction">
    <a href="/files/research/prediction.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/prediction.display-640.webp 640w, /images/research/prediction.display-1280.webp 1280w, /images/research/prediction.display-1920.webp 1920w, /images/research/prediction.webp 2400w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/prediction.png" alt="Finite element reference, Transolver prediction and signed error for horizontal and vertical displacements." loading="lazy" decoding="async" width="2400" height="1422" style="background-image:url('data:image/webp;base64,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');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Displacement Prediction and Error</strong><br>
      A separate test case compares both predicted displacement components with the finite element solution.
    </figcaption>
  </figure>
</div>

  </div>
</details>

<details class="project-figures project-figures--group" id="fem-neural-operator-cylinder-figures">
  <summary aria-controls="fem-neural-operator-cylinder-figures-content" aria-describedby="fem-neural-operator"><span class="project-figures__label">Cylinder</span><span class="project-figures__count"></span></summary>
  <div class="project-figures__body" id="fem-neural-operator-cylinder-figures-content" style="--research-figure-start:7">
<div class="research-gallery research-gallery--single research-gallery--overview">
  <figure class="research-card research-card--overview" id="cylinder-workflow-overview">
    <a href="/files/research/cylinder_workflow_overview_v2.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/cylinder_workflow_overview_v2.display-640.webp 640w, /images/research/cylinder_workflow_overview_v2.display-1280.webp 1280w, /images/research/cylinder_workflow_overview_v2.display-1920.webp 1920w, /images/research/cylinder_workflow_overview_v2.webp 3200w" sizes="(max-width: 1048px) calc(100vw - 48px), 1000px" /><img src="/images/research/cylinder_workflow_overview_v2.png" alt="Cylinder FEM–neural operator coupling workflow: interface displacements, three frozen Transolvers, Gauss-point stresses, force assembly, and IQN-ILS acceleration." loading="lazy" decoding="async" width="3200" height="1362" style="background-image:url('data:image/webp;base64,UklGRigCAABXRUJQVlA4IBwCAAAwEACdASp4ADMAPt1gqE+opSOiKRccgRAbiWUA03mgNtebvcwGH1IVQwdpQZDU5tAaUW/R5Das8iDfJ5ECIK+yKEwFjjg/FecwRir7dfliy0Yf2mPs+6WThytOqYWo8Ik+7O32vqj9rxx6yfG187pYzcOV1H3MEZd0+epNKBnhSee/aIoemDEvWwAA/vcG5MOQfHncw4cWTZpGVumCSOQhw+mHCtRmaWwepJgo7VwPSwKtzuopOdo97IC8sRGuUxJU698Pa62noJd+w7tVCh9YJ3rywnoCc9thX6MI1hVo9XmnaGofeCPQCvuVPGaAiEfH+/JvgFrQbkjzNINdQuRDuLTzx3wd2cOux0bRs/PF+wzQkfl87D5FzBh+0v2znnYrdXMTO3ZqXoXO6ZhRf+E3CdftGgjFfbFo4HwjzBad4rSozL8/VNtnua80vq8S02C/jeDD19iGvX76bIDNYkPjzNZHwAwQuqYfCy7OO2uztLKtvzddGMMemTp9EePicPIu7mPBgCPlBjqUVlIxJYfnxJRpzL0MHTahAPQVNWKcY8nwhRyxDEeiM2q7+lX70J4dcR+tKd4JR8Ijh4Z6nTLTeHfoqsrrWWj8he69CQ39aEzrXCnOnTYIi+mH2lfITJqlyuxDQiviZMrv8zggrUdNK2KGMlb30eIXbUyP0LxXt64lyAvjKImodaLmeeJb8QSqe5XM/F6BLm4AAAA=');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Cylinder FEM–NO Coupling Workflow</strong><br>
      Interface displacements are mapped to Gauss-point stresses; assembled reaction forces are returned to FEM through IQN-ILS acceleration.
    </figcaption>
  </figure>
</div>

<div class="research-gallery research-gallery--prototype">
  <figure class="research-card">
    <a href="/files/research/cylinder_subdomain_supports_1234.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/cylinder_subdomain_supports_1234.display-640.webp 640w, /images/research/cylinder_subdomain_supports_1234.display-1280.webp 1280w, /images/research/cylinder_subdomain_supports_1234.display-1600.webp 1600w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/cylinder_subdomain_supports_1234.png" alt="Cylinder model showing the FEM subdomain in gray, neural-operator subdomain in green, shared interface in blue, and supports along the straight edges." loading="lazy" decoding="async" width="1600" height="1600" style="background-image:url('data:image/webp;base64,UklGRtQCAABXRUJQVlA4IMgCAADQEQCdASpaAFoAPt1kq1KopKOio5QMARAbiWUAVBd26zHrn9+MqKHEyFFe7fB/BqmhTbBBb0fQUo5C9KVtce5HKRIZzIrtRlHfuo5GKN62wW/XSD5t0ndQwMURkra+iO06BC7WMmqk8NJe8vako7eNuzK99TTtjoK1e4YIWhApJs0O+qXZCGNfgVzh8NF2ADYxpffJZu+gAP738fO1ESeAWkDDPr7Ymx0ssVZfL9sMbufqlhceWmgN53ctetGisfLJDr4UGJKVAc/VXZh5gNlqOhIuUUGGpo5r/06J6A8aFZdAxzvI74WGs76VPNPtySJHDTGo4oR4m4s+Ezvc5fOr32qw/U6I+Xm3YwOKrdIK/NTNCt85LNmPx8IVqLywRRDWs6Gz65J8l/TLZZaKobtfFvwzsILU7A9gyQvPX+FWtAUfrB5m2vfJLhONTGTkUeLkszzYIhatbPfhEE/WqY2atL/OoN3Qcrm0QdBCh4LGoJ5Sf5mkBDH9FoVkm7srdYGs0LGpZwUGkdQ0+81bcaQaUhrUXMLZTL/7wXXs4HQgzMeIHV+e1LetxcXnZWpPAJKuq/n/70LeQCBCW6t1krsq5/6H8Ggg7BhTKIS6vg/wOD0DpPQFwnl7wjtnN4dy3hzcGrTFEtHp0L+z3+WxHpV2Ig4XqtN5ynqcgHMfuD5RbFTXzoOIOVnOdtMPPqjK3A5WhRYYsDnT24iZflNAbN7TEMnAL3eTIPUlAtJM1k2M8GJfFoZJukUiNEBI2QkekBW1sWaGftlPWH1jE0Ox/67tupagWvGLMV5k+MJLcO0FwPhSqygpo2E75tr3X7UAaqww3N7SytoOWRaQbzm5ROOqXqPyZsBzISJTwvt/BMgzBauhi+JG1ddCvuU2n8Bhb/04W9rMN2iw5ac+Cc2xAWUnkXVnCke6LIcFezRDBvdWoCMYXpBaAAAA');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Non-Overlapping Domain Decomposition</strong><br>
      The FEM subdomain (gray) and neural-operator subdomain (green) are connected through a shared interface (blue).
    </figcaption>
  </figure>

  <figure class="research-card" id="cylinder-quad4-mesh">
    <a href="/files/research/cylinder_quad4_current_mesh.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/cylinder_quad4_current_mesh.display-640.webp 640w, /images/research/cylinder_quad4_current_mesh.display-1280.webp 1280w, /images/research/cylinder_quad4_current_mesh.display-1920.webp 1920w, /images/research/cylinder_quad4_current_mesh.webp 3200w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/cylinder_quad4_current_mesh.png" alt="Cylinder QUAD4 meshes showing the full domain, outer FEM subdomain, and inner neural-operator subdomain, with 107 shared interface points." loading="lazy" decoding="async" width="3200" height="925" style="background-image:url('data:image/webp;base64,UklGRjwBAABXRUJQVlA4IDABAADwCgCdASp4ACMAPt1iqE4opaOiLrRqcRAbiWkADqKocWHIVq0SU6nr9KbqSgr+Yd9ARsMpMepKYLJxnKrXEutUd69yycAyDQtTBoDNMObP/4AiiFdlJ+sJss87jS7tdLAA/voQhvIE8jfaIoW+gKSuk3+6KpUEH5wc6+ay18MzCRB6I0AcgI7f4VN9lmV0aMl1HUXbNfFgwNE9obWdhO25BZ8FSkOF/fkvHQXBx6mIfNZknJFam7uViep3sKY7elE5XugXZJaIaFFtDXuvuy/yBilaNQLnebfjpY5CRQ+swS5tz9YI9yO+CysRC+7yUO4VMY8cfy+41tiJ8x7rd3q/wBKPM1FjgNA49LCnsVenX7WMdsWOiFoPtTcRAdx2bA/et/ptjdrfwGUtHv8AAAAA');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Cylinder QUAD4 Meshes</strong><br>
      Full-domain, FEM, and neural-operator meshes with a shared interface of 107 points.
    </figcaption>
  </figure>

  <figure class="research-card">
    <a href="/files/research/cylinder_boundary_conditions.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/cylinder_boundary_conditions.display-640.webp 640w, /images/research/cylinder_boundary_conditions.display-1280.webp 1280w, /images/research/cylinder_boundary_conditions.display-1540.webp 1540w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/cylinder_boundary_conditions.png" alt="Neural-operator cylinder subdomain with prescribed displacement functions on the inner and outer arcs, zero horizontal displacement on the left edge, and zero vertical displacement on the bottom edge." loading="lazy" decoding="async" width="1540" height="1600" style="background-image:url('data:image/webp;base64,UklGRnYCAABXRUJQVlA4IGoCAADQDwCdASpXAFoAPt1qrlGopaQjpXK6aRAbiWcA1o23uXqyWViwI0rk8x4K/44gGMgippewvgeUXqRxAwjJaYERUas0Y+MoFT0OnCkajsxL0jerXC5DV43Mmy9o/qpZyQvBpKor6ZSp8OZKjpTT/V2NpVN4jiuTiTs5yMPUvKLE2wVJtCqpPtgA/vSgvMYBn8OngV71Cg6hwx0DbYDgZo5iY5UEwWu2N/kMwFW7AijSF5ZjlM4IUZ3wQOmlS8GARse7RyCN2/2VsZlNVfIKlJ8icQRApYwioNMBhEPO5uhDjgUOrUq57NLnGts2x5+RWrahSAOAUx2iIAaX0vFwjhcKcIELdHMAtp28JG+C+a5z4iebgCusAjc6JSZiA/1SDnMLqq+MyizDXd/+5SloI1D3a8DFysx3XmFttCPrOv5WJZRvfK8//hi/yyy1HjnLqjr9efaWQXfVJY0hLcdK6lpqmIKVtFhQMGHbMvralYn6kBsGKU+Pt1pZTa8YDpMObP7S+zp6KGI76c/E8sIylwlPeViHEOsoaRodW5qYv3k0BT0eBsuqyenJufjjVJAb8hkFmIhceSJ0FmMWjV0Ursu0Av8ZyEn0dcLpgoeMIWABdOUK0SA7mq4V+nt8hJ0WNK62dUS15YdTi73jWTQxODmlZZaUbcJSgTdeEw2iCfnU7cHeIyr07eu0XGQnIuqMPG1EZdXl9tfZ0mxeDA7S5Rtqb+Z/HV72NlTo3DnlM2U6/qPMPR0foIdKu/AxFOsxE7sP0ppK5fdaGgUGpPLm0Jfc5Fjw90JhI0110+6ACsIT1hkNonVKswAAAAA=');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>GRF-Sampled Boundary Displacements</strong><br>
      Sampled displacement fields on the inner and outer arcs using Gaussian random fields (GRFs). Set horizontal displacement to zero on the left edge and vertical displacement to zero on the bottom edge.
    </figcaption>
  </figure>

  <figure class="research-card" id="cylinder-pointcloud-inputs">
    <a href="/files/research/cylinder_pointcloud_inputs.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/cylinder_pointcloud_inputs.display-640.webp 640w, /images/research/cylinder_pointcloud_inputs.display-1280.webp 1280w, /images/research/cylinder_pointcloud_inputs.display-1920.webp 1920w, /images/research/cylinder_pointcloud_inputs.webp 3200w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/cylinder_pointcloud_inputs.png" alt="Cylinder Point-Cloud Inputs: finite element mesh, nodal point cloud, input matrix, and nodal features. Nodal point cloud with 8 input features: coordinates, displacement boundary conditions, and material properties." loading="lazy" decoding="async" width="3200" height="1357" style="background-image:url('data:image/webp;base64,UklGRjYBAABXRUJQVlA4ICoBAABQDACdASp4ADMAPt1oqU6opqOmKRcb0RAbiWkA0QgId/9MJOF7/yu7wGJMuzFKE/dO58d+0ilLs1/jlbHs0TSnOZ3dQsbO5kkPlBw9gdMhVfupS0qJP88U0y/KJAbmzfub7T+XDwfkgPYrgAD+9NEzU9DCe9UcqKArYjnAzbM4kXBicXTLdgNXwpTDfTnOe98nERx2M6idFYG/xeKl5q05vU074tgdS2dW8+MqxI04hgENcLPak2cF8RoC5sf3sA83X00kI+ifsiDX9veTzODVS1wJG36cATzZgmh2FVH1xuinKspTWMS/3d8ooIdm7R3vGb39dmMeIAESobeJTP4BeT7k0ijB/LZEF3vBazJKDVDiEhi/CVYkionn3xWqcun+b0Y30En7AAAA');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Cylinder Point-Cloud Inputs</strong><br>
      Nodal point cloud with 8 input features: coordinates, displacement boundary conditions, and material properties.
    </figcaption>
  </figure>

  <figure class="research-card">
    <a href="/files/research/sweep_001_sigma_xx_continuous.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/sweep_001_sigma_xx_continuous.display-640.webp 640w, /images/research/sweep_001_sigma_xx_continuous.display-1280.webp 1280w, /images/research/sweep_001_sigma_xx_continuous.display-1920.webp 1920w, /images/research/sweep_001_sigma_xx_continuous.webp 3543w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/sweep_001_sigma_xx_continuous.png" alt="Predicted sigma xx stress field, FEM reference, and absolute error map; relative L2 error 0.6262 percent." loading="lazy" decoding="async" width="3543" height="1239" style="background-image:url('data:image/webp;base64,UklGRh4DAABXRUJQVlA4IBIDAACwEQCdASp4ACoAPtFapkyoJaOiMBVeqQAaCWoAx9hCLvujxy4Tm3eu2/ed1/2PJQYPCnAgBgak9nFgka7ujCmyuckaY4y6cidAP4hRoMQz30QekpwQvghcQcj3r3OM3WjCOC0EnWj4yb3nbE9ELnH0IDfRs6IKHCvw1uva5yxItS9ncCD9fTs+wxyf8cJa2M06cV+Wl/wA/vqki1KANUIw6CSQXBK24qinihsBySlwfzkb7XRphFqZ99vjYHpMBTFDVSMg0NB8l4UMNIM8G/ObfLCwMsPP0hl5AL69HtpfF8Mk+/AAgLzQdfHiNNRtYhQoXcPNeqpd1mI+H2sNCxjgOVvtaoCRLfmfKR9pYtI0kKV6oZPJpbcuZ3JMuVCGK1IpLWUvtvDccyk0fugSEk3f5rJlIZiVOIZCWOUxY5o79/N1r3zNLTGGnm/v3hRX/d4BUW/d1EnpYKodvKDV4kdkcvRKGnfe7MvGQlA8UpfxixmQOjkV/MBSMLFkLI8rAlHxFnmve47kW9rmWOfQBARhO6+akuV3KUQVukHIF9JLqK7iY7MWEwepe2dcOPZJJQtunll+zYgufCHfviQPvFBKC85ru5lGyj8tXnlh3+91dHjW78nA1/f1eBANiNBBeUA+y6sxhbxVd8vjqZgPojkHHKTmZliwmWgMd3C/lDPAwCmcMRQZIW+7H9raptbHVdkD7nKkVOGfB59Q63nieHh6YUUyG63s/Hdjdae3PzT4oc+87T/jaE1I+PJUZnT0LehZRDgMI3XYu2wkN2OgSv6Gh4/jwYGImX8Ua6oEMMMF87JnV9HWzgTzBrTXMk0b+eQrwEpXho7abJ1U4STpwVOYplhH97FqWCqHjFCTMuVzRH9ao/lw6jJjX3mavcg/k5/Be5W8QHEuD5KB74ukdVAD/YEcGz+QI3Ge1JzWPbhrbxjhOvMd4chB0BziLMe8NLCcUfrZN2C487ffRjaZCG+Gnjxohs/GQCSafdRiMrjfmcGW311C88xxZ+H1mrv7teUd6w6tZGpSqidSE3vGxJMoAAA=');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>&sigma;<sub>xx</sub> Stress Prediction and Error</strong><br>
      Compared the predicted &sigma;<sub>xx</sub> stress field with the FEM reference. The relative L<sup>2</sup> error is 0.6262%, and the absolute error map shows the spatial error distribution.
    </figcaption>
  </figure>

  <figure class="research-card" id="cylinder-coupling-results">
    <a href="/files/research/cylinder_coupled_stress_comparison.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/cylinder_coupled_stress_comparison.display-640.webp 640w, /images/research/cylinder_coupled_stress_comparison.display-1280.webp 1280w, /images/research/cylinder_coupled_stress_comparison.display-1920.webp 1920w, /images/research/cylinder_coupled_stress_comparison.webp 2200w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/cylinder_coupled_stress_comparison.png" alt="Cylinder coupling results in nine panels: rows show sigma xx, sigma yy, and tau xy in MPa; columns compare the monolithic FEM reference, coupled FE-NO solution, and absolute error. Dashed arcs mark the coupling interface." loading="lazy" decoding="async" width="2200" height="1841" style="background-image:url('data:image/webp;base64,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');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Coupled Finite Element–Neural Operator Results</strong><br>
      Compared the &sigma;<sub>xx</sub>, &sigma;<sub>yy</sub>, and &tau;<sub>xy</sub> components of the coupled finite element–neural operator solution with the full FEM reference and plotted the absolute error for each component.
    </figcaption>
  </figure>
</div>

  </div>
</details>

<details class="project-figures project-figures--group" id="fem-neural-operator-bracket-figures">
  <summary aria-controls="fem-neural-operator-bracket-figures-content" aria-describedby="fem-neural-operator"><span class="project-figures__label">Bracket</span><span class="project-figures__count"></span></summary>
  <div class="project-figures__body" id="fem-neural-operator-bracket-figures-content" style="--research-figure-start:14">
<div class="research-gallery research-gallery--single research-gallery--overview">
  <figure class="research-card" id="bracket-coupling-workflow">
    <a href="/files/research/bracket_workflow_overview.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/bracket_workflow_overview.display-640.webp 640w, /images/research/bracket_workflow_overview.display-1280.webp 1280w, /images/research/bracket_workflow_overview.display-1920.webp 1920w, /images/research/bracket_workflow_overview.webp 3200w" sizes="(max-width: 1048px) calc(100vw - 48px), 1000px" /><img src="/images/research/bracket_workflow_overview.png" alt="Interface displacements are mapped to six Gauss-point stress components; assembled interface reaction forces are returned to FEM through IQN-ILS acceleration." loading="lazy" decoding="async" width="3200" height="1624" style="background-image:url('data:image/webp;base64,UklGRoACAABXRUJQVlA4IHQCAABwEgCdASp4AD0APt1eqVCopKOiqhM8ARAbiWUfjImrqEHPtqco+Wv7ez2asEmNgiRtZrbmvezncuPRUvMX9HzmlincbfHIjjVc8v+hdaUsuU4Ty/O7MU9Dku5LvFcioIsYE+G8mnDPBO7UUm7PPRSp+p+5naFTMdgopUMOBt5hC3t3MY0s9QkqJGpEExQC3q+b9APFkYEWjdnloIAA/voRCCtABZF4qh872WkU7URUNCdMX1cO7f5EL4P3/ZLA4YBNnodSLVq1Jphm3LDbZ8yS7GNwnSNdp6AGm3FX1VbGtyS68FJu9+2ly88GmVTkstPVQr3ZBDG3AL9CvourBQCR1xYOsa15Fh6XpYSmKN3CweuHa4tHmpVmg4BVfPUGMT8Nqkc8kpRv2f44c4rk8i4sCNwQOwCk2er+bOYu26DUE40SrSYYz8BigxiXC2lpWK1pIi/o4d79TzZ0dZpzOAo/4O8dFbzXz7GNhzs/BB0tPhTT3eg8TJiZyy4L4XX7ZnGoH5fDeNaaOzPWPzqeCfp7T8EunStObNliPMg10Hyz3eyuhJoJHcDGJ4KXzTdrJdbWAA891RVAE+8BqNugTre0uIxgxpEVdfqIL8NUffRox61dCOMPBCA4+SY0tLa7oYNd9UqKC/XPh/ZPLW1ADjKEe++HOLWLOqOkTE95DuK4LoCKDcUHTe8hL0D+2KMAot7pitdJjCAa0X3Iuap/Tr2q66n7d1/4moPIFQ+XAdKzKUlT+qn9LK98FQ371xxhkqEEUYXfwzk/9+IzBcqAbu50KmtqGRCoJunxcKfsJRpPAM+aukiYdPHcupUV0nga8J9ZQAAA');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Bracket FEM–NO Coupling Workflow</strong><br>
      Interface displacements are mapped to six Gauss-point stress components; assembled interface reaction forces are returned to FEM through IQN-ILS acceleration.
    </figcaption>
  </figure>
</div>

<div class="research-gallery research-gallery--prototype research-gallery--bracket">
  <figure class="research-card" id="bracket-full-mesh">
    <a href="/files/research/bracket_hex8_full_mesh.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/bracket_hex8_full_mesh.display-640.webp 640w, /images/research/bracket_hex8_full_mesh.display-1280.webp 1280w, /images/research/bracket_hex8_full_mesh.display-1920.webp 1920w, /images/research/bracket_hex8_full_mesh.webp 2592w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/bracket_hex8_full_mesh.png" alt="Complete bracket mesh showing the FEM region, annular neural-operator subdomain, and shared interface." loading="lazy" decoding="async" width="2592" height="2496" style="background-image:url('data:image/webp;base64,UklGRmACAABXRUJQVlA4IFQCAAAQFACdASp4AHQAPqlUo00mJSOiIxgKMMAVCWkADqCWhzFQehp3/DDKo1/Ckz4d5/8HZEMoZU4Zhn2Btn6QXQnLgUk+t3lXWADCh7OcrQC+hOLkrwrrUrz6qtfCDbmgCgUonvpk3Ne9pWGjc03oyCMX+2kgvgP5ANi+iRGr+ZGfSZ4OIXQSq8DzkO0uJxMYFjAU/km1fRQdXezYm0lmtQK9RI+Up+XChpAAAP74pEPO0A16Iz142VGQlFHO+r7FSMPS6czQmpsMDF9svF7tlfoz3ekoo/w1X0sD8BOrBOc3+JnZ8vHra6JkAABroAVNFlqMCKmGbhRzhX2wKMpfu+9UdA4oy/c08Ez0Mq3G2a69YWVXSLXP/3d5+u1wYTGJUQAEQKL5ftRilOKuEGbEzxxMcV9whzJ7J83x9BzI88aIhnZzsYmx+8QSdgUqeG2MlUKwXzfDX4bRlbNpGCHxv0e11hZQxoYfv5jSnqGF6767GukK3EKZ+f9/cNlYVVLWYuSUVa4qTx52lMBgX9bA2Jnh40WiMjgBlpRaRxvjJZjxSOc/JitCz1lhqLu9cMmARt1lUBxRM8Rd2y4VguThO+/UFJV9VeH1nDIOpZGiIg69L/THOoo6cpP9OueVUiyGxe7Q7HVCKAbI6QZNaontdYj218YK4che6NdxGyQxlm3XiUFfRipOwIKd/f7kBL+SETjLRjS3gnC9V2MJdjzvX7xEybPjyP87TJ+r3i+/LgsHdZxRiaECAYPdN5obk2f/rQd9Ukjifof3K4BZxZCtUb04QAAAAA==');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Bracket Domain Decomposition</strong><br>
      The bracket mesh is divided into FEM and neural-operator subdomains with a shared interface.
    </figcaption>
  </figure>

  <figure class="research-card" id="bracket-inner-mesh">
    <a href="/files/research/bracket_hex8_inner_mesh.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/bracket_hex8_inner_mesh.display-640.webp 640w, /images/research/bracket_hex8_inner_mesh.display-1280.webp 1280w, /images/research/bracket_hex8_inner_mesh.display-1920.webp 1920w, /images/research/bracket_hex8_inner_mesh.webp 2592w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/bracket_hex8_inner_mesh.png" alt="Annular neural-operator subdomain mesh with 5,760 HEX8 elements and the interface marked in red." loading="lazy" decoding="async" width="2592" height="2496" style="background-image:url('data:image/webp;base64,UklGRsgCAABXRUJQVlA4ILwCAAAwFACdASp4AHQAPqlSokwmJSMiJhlaUMAVCWcAV//VDn/zxTllQ7OSCrjnmvAouxudnahyRL4mBcjaCtP+MAkUHa5zr3hSnq2WoQ4M2HtjtDfOLbSYwmOSx0fi21biQw/cwSWNOxM5PePu3wLp9L3JK7Y7IpB3EL6BLNwFrHgn8Sgp1YrZN3Pp5hWLlkvsPTAOMj1InlgwU5tzrHFM5T2EeVcfx0Fj/+MoAAD++PSQ6zxwtpPFFtCwn7XgFnV1ug/sWCE04mwRfQw0CRB6sN3V1O0O3HhDn6Zqbwvk36jSCvzqswa++gQfd3x97O2eriq6cSqo+ntzxqmAnAs/+xQCDtwEUSqEGRXoGAxOhYAu9JHUypdI8/j38SnzOT8hfZdQRldYBI1kbXMLbh1v1sb3SZ1o1zT42Ec5eyjhZp+DVHJWmZYC2qcxJ0+fZ0RAnLeXpDeZKPLRNtr/x7fxJyO9Ydb6IeJ/wT7cey9WJ5zZwMsjTN55lySQvYzaeuXgLkskz4gpG9HDUrm8g4fANMymOVoatvVqtKGaure46PPm6ygysSCnI1vG2pQ+IeBS0FCUgv7FocWlwpIOKBi7a3QOwEGAu9K3ZPJjM4WEeRF4AhYMEzQhGrDXok6MeQSVAgI/Hr6vRTnMWx9X5WSAxsO8kv23WxZO2dsE681anm0c9GGlyBxl6Rmglz2TdiwCXWM1tg1zyzt0reTlAgch0IvWEBjgoL5hnjz0HAEQbeLB94muLw5rztQAPYuVkHAdRwnRO7s/hWLqQyxgtloAABa37RUjT96RBNtucNoU/ngDUG30le61tPCWA2FQTH7PIQsPvy2jMxzdoOKIik6CI0A34Q/QSiDrNJaMAJVxnMIGnHFD1LSuKGkQtIdRTij5s1wLZit+mbD4znRG6z/8ETqK70eHP+vCj4AAAAAA');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Bracket Inner Subdomain Mesh</strong><br>
      Inner neural-operator subdomain with 5,760 HEX8 elements.
    </figcaption>
  </figure>

  <figure class="research-card" id="bracket-pointcloud-inputs">
    <a href="/files/research/bracket_pointcloud_inputs.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/bracket_pointcloud_inputs.display-640.webp 640w, /images/research/bracket_pointcloud_inputs.display-1280.webp 1280w, /images/research/bracket_pointcloud_inputs.display-1920.webp 1920w, /images/research/bracket_pointcloud_inputs.webp 3200w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) calc((100vw - 144px) / 3), 400px" /><img src="/images/research/bracket_pointcloud_inputs.png" alt="Bracket Point-Cloud Inputs: finite element mesh, nodal point cloud, input matrix, and nodal features. Nodal point cloud with 13 input features: coordinates, displacement and traction boundary conditions, and material properties." loading="lazy" decoding="async" width="3200" height="1357" style="background-image:url('data:image/webp;base64,UklGRl4BAABXRUJQVlA4IFIBAACwCwCdASp4ADMAPt1gqU4opaQiKRxr0RAbiWcA0cG8gLNrxBL1mGykQDJ5qveZqjf0aDgh47C+RVzEq5+wmqzRMdJQL4lyWRw0khiQRhgLttn+P8I59bIhgorHE14mAyTBVhWL6AAA/vTQq6csvQ4gRxs+GZ3rcRsa0z0Y2+UkmH3EPKvcZUc7INr8NL0jo9y4/XVkUI+OhGdmoz5ldlTzJykpa86gQc3hUEiUnmkDNJTQQdTQBe0KKUXfuO6jLAC1LMwhimcxNsHKIswieLE30+ecJFvKAIwiQwnhF/NG1Y6BYhZ/pp0jL4T0rZpskyLZP9adMuDrNm0E1eRjpkQpQ1hmd82lX4UeHKzJ6gu8t9JFyb13D+2xObdgdFl+nR7ipKGJOtTbIHIsmhj2o7VSy+MB6/k/l/T122xmy3bujfgycWXeTZ0fxoKCxturDAAAAA==');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Bracket Point-Cloud Inputs</strong><br>
      Nodal point cloud with 13 input features: coordinates, displacement and traction boundary conditions, and material properties.
    </figcaption>
  </figure>

</div>

<div class="research-gallery research-gallery--prototype research-gallery--bracket">
  <figure class="research-card" id="bracket-outer-mesh">
    <a href="/files/research/bracket_grf_stress_comparison_v1.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/bracket_grf_stress_comparison_v1.display-640.webp 640w, /images/research/bracket_grf_stress_comparison_v1.display-1280.webp 1280w, /images/research/bracket_grf_stress_comparison_v1.display-1920.webp 1920w, /images/research/bracket_grf_stress_comparison_v1.webp 2800w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) calc((100vw - 144px) / 3), 400px" /><img src="/images/research/bracket_grf_stress_comparison_v1.png" alt="Bracket subdomain sigma xx stress comparison showing ground truth, prediction, and absolute error for a Gaussian random field displacement input." loading="lazy" decoding="async" width="2800" height="1048" style="background-image:url('data:image/webp;base64,UklGRgYCAABXRUJQVlA4IPoBAAAwDQCdASp4AC0APt1gqk+opSOiKVkq0RAbiU1Ya05lkWt22d2q7zIC6oFBrUzZ1nSPKFURjFPdzO2HKCedy0fh1J8AipCzJlsvDlVmZrmlPlJrV6YgLnT979f2+ibHQ0FFE055vmIkGTGnXna4lxTQgAAA/vYzhq6bjSc70nIGYbRZqiksOxJpktwiehRvFVn1bwRy/4xGzb/GEUB69im9jnnMBhEN0PA40VwCdbJ8WSH9vi9SEgCzMpz83Wphrm6lrrjH1RU8ERZTjQlT7rYDfVM8nXc/cwrHAgx52KsDgzYxM1icTgz7T2artuuV1ha3pbbVzkvAg7+FYYXyegPMM+dPve61otdBpu3xiUMdqmkQj//f6vt5UXMjTrCQy0vlLYBBJfvBRU9lRCdI0W0giwdMxGxdzIPn0srn64bqzMPyz3yYMh+ka6DCeTF9vBDKeH19LYPb5+vFS62INYKjubonewFdpfflnIvEo7VZ+Ri9mt3u27/CvOEQsyl7+wGqI6IJ/12oNJxhTggNtOcsNxJc9R+GIwq3J9dSZbthqLZs+9hUxkfZgRXMgBWnd9Z8aPw6E2dHAuACZoN9fX3RZmjm0nxJASTSbgcvmdv5gkurcZ3pjathhwrI5aUJ8+SDaaVAIc4pMKKoAxH8UHR3i76QGqC2AAAAAA==');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Bracket Stress Prediction Comparison</strong><br>
      Ground-truth and predicted <i>σ</i><sub>xx</sub> stress fields in the bracket subdomain, with pointwise absolute error, for a GRF displacement input.
    </figcaption>
  </figure>

  <figure class="research-card" id="bracket-coupled-displacement-results">
    <a href="/files/research/bracket_coupled_displacement_comparison.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/bracket_coupled_displacement_comparison.display-640.webp 640w, /images/research/bracket_coupled_displacement_comparison.display-1280.webp 1280w, /images/research/bracket_coupled_displacement_comparison.display-1920.webp 1920w, /images/research/bracket_coupled_displacement_comparison.webp 3200w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) calc((100vw - 144px) / 3), 400px" /><img src="/images/research/bracket_coupled_displacement_comparison.png" alt="Bracket coupled displacement results: rows show u x, u y, and u z in the FEM subdomain; columns show the FEM reference, coupled FE-NO solution, and absolute error. The neural-operator subdomain is shown in grey." loading="lazy" decoding="async" width="3200" height="2587" style="background-image:url('data:image/webp;base64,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');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Bracket Coupled Displacement Results</strong><br>
      Displacements (<i>u</i><sub>x</sub>, <i>u</i><sub>y</sub>, <i>u</i><sub>z</sub>) in the FEM subdomain: FEM reference, coupled FE–NO solution, and absolute error.
    </figcaption>
  </figure>

  <figure class="research-card" id="bracket-coupled-stress-results">
    <a href="/files/research/bracket_coupled_stress_comparison.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/bracket_coupled_stress_comparison.display-640.webp 640w, /images/research/bracket_coupled_stress_comparison.display-1280.webp 1280w, /images/research/bracket_coupled_stress_comparison.display-1920.webp 1920w, /images/research/bracket_coupled_stress_comparison.webp 3200w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) calc((100vw - 144px) / 3), 400px" /><img src="/images/research/bracket_coupled_stress_comparison.png" alt="Bracket coupled stress results: rows show sigma xx, sigma yy, and tau xy on the lug head top layer; columns show the FEM reference, coupled FE-NO solution, and absolute error. Dashed circles mark the coupling interface." loading="lazy" decoding="async" width="3200" height="2765" style="background-image:url('data:image/webp;base64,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');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Bracket Coupled Stress Results</strong><br>
      Stresses (<i>σ</i><sub>xx</sub>, <i>σ</i><sub>yy</sub>, <i>τ</i><sub>xy</sub>) on the lug head’s top layer: FEM reference, coupled FE–NO solution, and absolute error.
    </figcaption>
  </figure>
</div>

  </div>
</details>

<details class="project-figures project-figures--group" id="fem-neural-operator-fiber-figures">
  <summary aria-controls="fem-neural-operator-fiber-figures-content" aria-describedby="fem-neural-operator"><span class="project-figures__label">Fiber-reinforced Composites &middot; Ongoing</span><span class="project-figures__count"></span></summary>
  <div class="project-figures__body" id="fem-neural-operator-fiber-figures-content" style="--research-figure-start:21">
<div class="research-gallery research-gallery--single research-gallery--overview">
  <figure class="research-card" id="fiber-coupling-workflow">
    <a href="/files/research/fiber100_workflow_overview_v3.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/fiber100_workflow_overview_v3.display-640.webp 640w, /images/research/fiber100_workflow_overview_v3.display-1280.webp 1280w, /images/research/fiber100_workflow_overview_v3.display-1920.webp 1920w, /images/research/fiber100_workflow_overview_v3.webp 3200w" sizes="(max-width: 1048px) calc(100vw - 48px), 1000px" /><img src="/images/research/fiber100_workflow_overview_v3.png" alt="Six stress-component operators are shared across 100 fiber subdomains; assembled interface reaction forces are returned to the FEM matrix through IQN-ILS acceleration." loading="lazy" decoding="async" width="3200" height="1593" style="background-image:url('data:image/webp;base64,UklGRiYCAABXRUJQVlA4IBoCAABQDwCdASp4ADwAPt1epU0opSMiMBYMeRAbiWcA0jnEZYlYpCIoZw02yNsSC+esIqP/OiaqHOmrTfiSatbzHlCGDSB683XKnxmZzH5zaWg3KfJpPXSr1+S8f/9zR+SNZf4JKc1wv0bsxZF/ZqLEKrHYd3AiU3Pw+PYYAy3w8oDcC91JGAD+9+ekQB1ziRxeadAnjKbmOtPXV5QEAH2KKWlPIWiQ7fTAzdHXdNwpEHC2OvSv/gyP4iVJFhgQzcFikp8F1QB/hqd606IqwVJpXaF8woQOPTLoIGreOXHlku0PiqNcAjdnhB7t/LZ2dEisWK2RwhV0rxIel1Z7b0EtbRdqV1rP0ycGeneP+uIa6VUko5pWgFBM2ODTYCuakaakW4Iq2GetMXvWAPJ13HEMcQeKpCF2GmmGANnZ2hYVx/BkgJm6lPJGZHnzHWtNDcCYP+RbSrxh0SW34GSvIgBzBedUIw8qQqv/Uo/lI9sZGFZ9V7prJ7CHwMCWitQWx0krs92sO2t6atwbqcvoSqjwq9BSA85EkTViOsoS9ipndxAKexjkBtRvKnSdZuRBzks/ZRdYF3nWCkYoNWvY9PeVIxWMWBxSPE9GfFEr1aZXr/DX3AWDyQIiZR/leeRNwgCY8ZwFelb04O90DP+ji2Zpp5ytMDggUmv0NH+VLw2pESfthMeVY1vpnipsSnBaXO+M1ujXpbssBLu9WzAA');background-size:contain;background-position:center;background-repeat:no-repeat;aspect-ratio:auto 3200 / 1593" /></picture>
    </a>
    <figcaption>
      <strong>Fiber–Matrix FEM–NO Coupling Workflow</strong><br>
      Six stress-component operators are shared across 100 fiber subdomains; assembled interface reaction forces are returned to the FEM matrix through IQN-ILS acceleration.
    </figcaption>
  </figure>
</div>

<div class="research-gallery research-gallery--prototype">
  <figure class="research-card" id="fiber-cube">
    <a href="/files/research/fiber100_unit_cell_v4.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/fiber100_unit_cell_v4.display-640.webp 640w, /images/research/fiber100_unit_cell_v4.display-1280.webp 1280w, /images/research/fiber100_unit_cell_v4.display-1920.webp 1920w, /images/research/fiber100_unit_cell_v4.webp 2400w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/fiber100_unit_cell_v4.png" alt="100-fiber composite in a 10 mm cubic matrix, with a close-up of a 1 × 1 × 1 mm region showing a fiber of radius 0.25 mm." loading="lazy" decoding="async" width="2400" height="1139" style="background-image:url('data:image/webp;base64,UklGRr4BAABXRUJQVlA4ILIBAAAwDgCdASp4ADkAPtVYpUyoJSOiMfVdsQAaiWkA1b5SyhIwwC5BANUx2o9nyl5o77bA9cn5dlFYXBcPszRLaYlq9Q0vJMQxjnESweinh2CQj6awOlNdF/b56L0u1+gVCr3xyMkFoiZ1Rs9AyIrCDQSUbXxSJQGHqSmuAAD+9Wsh4n0yava6TGjGsfWmQ9mrdkqDT3PY9LvBJYtUMC9KyeJEHzG9eDcyjU9JQogttMi3Ho6Aq+/yQAmzybV8YuhKTFQG7d8OGatvT54hbQHI/4DYcLtM1rgY6lm7Nog8sDpT4VrBgUjUQPnZU4VbIoPz+rZqO5jqjZ+fqywhXSEn1QBtLQpsASeIzlfXVVjeqhLQw87DKTl91aguIoqg/ikQeB4zHumHM1zZYhkZetK9N5E66WQ/+gmTA0jhsyKiAiZYyMvgRYcgAAStXsWmbdKRhjCW6pGNnqA2TdKHBcF9s4WuBhs/ZNizqsq85BipUB8FvnzkWE8Am1el3tLLtS1UUvQwKKs8g1Beo1OICEr9oIGXuOzFUcVk2JJBF2wMCBPZZdLLZ9kS9irtxeqa7aigAAAAAA==');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Composite Geometry and Fiber Detail</strong><br>
      100-fiber composite (10 mm cube), with a close-up of a 1 × 1 × 1 mm region showing a fiber of radius 0.25 mm.
    </figcaption>
  </figure>

  <figure class="research-card" id="fiber-composite">
    <a href="/files/research/composite_n100_mesh_overview.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/composite_n100_mesh_overview.display-640.webp 640w, /images/research/composite_n100_mesh_overview.display-1280.webp 1280w, /images/research/composite_n100_mesh_overview.display-1920.webp 1920w, /images/research/composite_n100_mesh_overview.webp 2400w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/composite_n100_mesh_overview.png" alt="Bottom cross-section of a three-dimensional finite element mesh for a 100-fiber reinforced composite, with a local fiber–matrix close-up. This is a cross-sectional view of a 3D model, not a 2D simulation or a prediction result." loading="lazy" decoding="async" width="2400" height="1362" style="background-image:url('data:image/webp;base64,UklGRugDAABXRUJQVlA4INwDAADwFQCdASp4AEQAPt1qq0+opiOiKBgK8RAbiWkzmR4VFQs3vEdtD3u7OcAY9LcQKsc+nlUfxJN4AtEhu5+iPDDh8JGs/Zp20a+r1n4NnrV0oCyV13a9GXQDhmdPTf7Vzl+Jtcaiz8TSn8RuIB4zQ1f+3ecndSZJiL3sdvS63Wex/4fqsTkfsmxGIFfqKmcuYRQOk8CGoyvJneo4R64as0kn/EmaFFWbsRSZvXYPQLffAjd7/M+OA6EQAP75aJR8zfTJt9adOsscKKTH4H23SevzzEG+FAMszDo+fT9eyeHONHcMgvm6n0s++A/lAGw6GYQr1Dn6+z3C309gyotF1wAubqFfnlvKtxMSe+YGNiFXecS8WsEqBa6Wfy4NLAnznVxnt+kGAvqwQHmceS2BvQBxMoVC5yFP8wM/Z5HFnXjuoBksQlNswPLr6l98kK6egP0HxiqKfW4Ax+gYGM0d+0X8/qRtWyZD3lhU2H6bP/JSvqvCs+vmrhZY5v4dSXyT91Wv7LtVOcgqyw3Zxh75M4E1adxQ/7ARx5mM46dMr6/cem0oG7lDgoifwto90F2U+oxQ3Ycr9VFYMjdudFYThvb/0WLX9tjxfuiK7NR5Y9pXvWszbHMH6LM7iv2Et3kqlkzjmwVtj3Q0/BEIHgGI+KBKx8PTgZjkkZr8A+ilwhA61nHkzdubiAKChZpFVq8A1FrgwG+25ZYTUCoDdRUG2bqBusupRXivyvZQThdGLHhRPSZaixTd3ANZc5OToBCyCIplSXiAB/vYBTtjUmGEkdFZYdsB2tRWIfUNvmN40pjPZm1Jz/8D1zeq/RwM0176ThVwT8lilGqgDJ230y4tvPTPyy8vU+hmE5c4G5JdfR1aHD6kgpm0NhHECAtD0ttP2dKdOENLfTsq6cjLjwIeVjOOWssEMa4eNOUBquuwnxcTNcxX9aFUsxEYdhmnks6BJiBJlcBZLlpGU6JM6vj8uXPGINekcniLOIzI1qEcKF0fpc6n9k3XfSyazpcZRz7AAJKPTpgaKABcbMqhx6nHvtQoJnyRb5imItg3hImso5oC8PlVDXqVdpzG7gVJ/gy1Mn6UGzOy1xNOCJAA+tVSvyOaeuarXjAwJoyN2bHVFV336A4sHIw1IbQLT2QWNsyypsIPN08jRs67tZa0G/ukr+DrRsZ6o2BQeDPLvSjyBcTHcy+gKRyNYjvfHZprOPR/SZVjHApHBc+7nKcselFzHsg/w50V3LaKiDMgNcN3UiBwwaExkftmdQYVAOqn1d36hrNcol3w403BqkhPz5YVS0gGTZC++O2CX2JAAAAA');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>3D Composite Mesh with 100 Fibers</strong><br>
      Cross-sectional view of the 3D composite mesh containing 100 fibers, with a close-up of the fiber–matrix interfaces.
    </figcaption>
  </figure>

  <figure class="research-card" id="fiber-boundary-conditions">
    <a href="/files/research/fiber100_xy_boundary_conditions.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/fiber100_xy_boundary_conditions.display-640.webp 640w, /images/research/fiber100_xy_boundary_conditions.display-1280.webp 1280w, /images/research/fiber100_xy_boundary_conditions.display-1920.webp 1920w, /images/research/fiber100_xy_boundary_conditions.webp 2400w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/fiber100_xy_boundary_conditions.png" alt="XY cross-section showing the FEM matrix, 100 neural-operator fiber subdomains, left and bottom displacement constraints, 0.01 mm right-face x-displacement, and a z-displacement constraint at the origin." loading="lazy" decoding="async" width="2400" height="2308" style="background-image:url('data:image/webp;base64,UklGRjwCAABXRUJQVlA4IDACAACQDwCdASpeAFoAPt1mrVAopaQipzQLIRAbiWdqKZQ7QizSxtfUstGI6Xnk1RyCEPiHLk5Qc5S3r9PrgiDuW2zZfcFELga4kEs0ldMX53buGe3mTY4s/7Tp+t1ZeJ9F8ZYqjY9++DTsWXJARhU0RKrOpf1ywh3wfbmn0SFwilZvFiRAuEAAAP71GBryRfr5M1RrAgHuqVyqC752mHZHzpc6+ImewkmydVRs/6y8cZFEElNLGbP3Gz+wsLjn7PE6W1ciWTBzqxAFJh9vJvhcm5M4ti0eIqxz4N3iEWpnGP8idpJKv973swpEOPjZKC2D1f05WaiTId/q6tWNgfztUNeQXtE0u81VfDChTuyNqVEQQymUP24FZcvKGKLwe+DesD9YkfyzyJInXzuylZ5xX8elxpf0mwZOT+/cs+E23HlNp7hmfqp+NhvVQI19UJLeoAkqJC32vBpQ6d+8gBYQkmfhgp2XUwpl2Hw5n9G9PXqrvD4Gj0y7Qv6H7N/aUW3syCs6cnr09CJyDiXET3vNdQS4r5B4uZZr1GokXtu3kiGmaWstina0bKs8Q4735Bj3bLAIUZkpMrVKI047yZh3I4Cz9pXFY/h977hB1dNfUVyjwGfAAUT+HuXPjQvENkJv0kkLyn5wXFuvN5QM6/N8EWp/j6YK/oj0IPXEa7EW4XSIRz4S34Pl9lPsQjL2UhcIEElrpLCZ8Uiq+XlZ9CoBcpowpX5/5W4LOqvvwOljgAAAAA==');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Fiber–Matrix Boundary Conditions</strong><br>
      FEM matrix and neural-operator fiber subdomains with a prescribed x-displacement of 0.01 mm on the right face.
    </figcaption>
  </figure>
</div>

<div class="research-gallery research-gallery--single">
  <figure class="research-card" id="fiber-pointcloud-inputs">
    <a href="/files/research/fiber100_pointcloud_inputs.pdf" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/fiber100_pointcloud_inputs.display-640.webp 640w, /images/research/fiber100_pointcloud_inputs.display-1280.webp 1280w, /images/research/fiber100_pointcloud_inputs.display-1920.webp 1920w, /images/research/fiber100_pointcloud_inputs.webp 3200w" sizes="(max-width: 1280px) calc(100vw - 48px), 1232px" /><img src="/images/research/fiber100_pointcloud_inputs.png" alt="Fiber Point-Cloud Inputs: finite element mesh, nodal point cloud, input matrix, and nodal features. Nodal point cloud with 9 input features per fiber: coordinates, displacement boundary conditions, and material properties." loading="lazy" decoding="async" width="3200" height="1357" style="background-image:url('data:image/webp;base64,UklGRo4BAABXRUJQVlA4IIIBAACwCwCdASp4ADMAPt1kqlAopSOiqBQMARAbiWkcLACSVzdw6W793CXBg2Fer/SRDS+uNecpno49fbWwmg1YqAJ47kx8bI4hkkWF8iNtlDrMtdC6Tw5aagHJtzsOsapqkoTWQQeHjAAA/vLXwc7YNfNxEDaiG/vzXhMAHqGpk63jXllLrEmOQeiYFeto4M6dzMZtrytCEYp7ElxgrfFFuZYUzwdrT7FiMTHVuYotKdVvLEQFW1XPZk/5p1BF1zQZz6uyhMrOeoBfHgXdXQGp29v3sIjAVMlLt2jS+EGMJ9makI1l0ftwC6fUqLlmdPwwljQZBM5gsCXjXaXuDCvYFDn8JeeehBsU2qAXZ0QWROVGh8QTVv4K5NNx+51tMdSNqSzaEWv+QstKC5kz+szskXiFNq3JwYMgoHJYVWqBVsL5hA3nqxndyTTbjtNjFarm8NMj+CeaXviqzmmodyIwGsqSeJ2Ij4AzWJx9lOLmo/cSOxsAD+tiOxAdgApdiehYAAAAAA==');background-size:contain;background-position:center;background-repeat:no-repeat;aspect-ratio:auto 3200 / 1357" /></picture>
    </a>
    <figcaption>
      <strong>Fiber Point-Cloud Inputs</strong><br>
      Nodal point cloud with 9 input features per fiber: coordinates, displacement boundary conditions, and material properties.
    </figcaption>
  </figure>
</div>

  </div>
</details>

  </div>
</details>

<div class="cv-project cv-project--battery">
  <div class="cv-project__header">
    <div class="cv-project__title" id="convlstm-battery">2. ConvLSTM Modeling of Chemo-Mechanical Fields in Battery Materials</div>
    <div class="cv-project__term">Jun. 2025 - Oct. 2025</div>
  </div>
  <div class="cv-project__meta">
    <span><em>Undergraduate Researcher<span class="cv-project__separator">|</span>Advisor: <a href="https://aero-mech.tongji.edu.cn/3a/6b/c26961a211563/page.htm" target="_blank" rel="noopener noreferrer">Prof. Ying Zhao</a></em></span>
    <span><em>Tongji University</em></span>
  </div>
</div>

- **Automated Simulation and Data Generation:** Generated polycrystalline NMC microstructures and automated MATLAB–COMSOL simulations to produce time-aligned image sequences of lithium concentration and von Mises stress, with 25 frames per field.
- **Conditional ConvLSTM Prediction:** Trained separate conditional ConvLSTM models in PyTorch for concentration and stress prediction, using five consecutive field images together with grain-orientation and C-rate maps to predict the next frame.
- **Training Strategy:** Used combined MSE–SSIM losses and scheduled sampling, gradually incorporating model-generated frames into training inputs to reduce the mismatch between training and autoregressive prediction.
- **Autoregressive Prediction and Evaluation:** Started with five consecutive COMSOL field images. At each step, appended the predicted image to the input window and dropped the oldest image. Used the updated window to predict the next image. Compared the lithium concentration and von Mises stress predictions with COMSOL reference sequences to track error accumulation.

<details class="project-figures" id="convlstm-battery-figures">
  <summary aria-controls="convlstm-battery-figure-content" aria-describedby="convlstm-battery"><span class="project-figures__show">Show figures</span><span class="project-figures__hide">Hide figures</span><span class="project-figures__count"></span></summary>
  <div class="project-figures__body" id="convlstm-battery-figure-content">
<div class="research-gallery research-gallery--workflow">
  <figure class="research-card" id="battery-concentration-workflow">
    <a class="research-card__media-frame" href="/images/research/convlstm_concentration_comsol_workflow.gif" target="_self" rel="noopener noreferrer" aria-label="Open the lithium concentration animation" data-no-prefetch>
      <img src="/images/research/convlstm_concentration_comsol_workflow.opening.webp" data-animation-src="/images/research/convlstm_concentration_comsol_workflow.display-motion-v2.avif" data-animation-compact="/images/research/convlstm_concentration_comsol_workflow.inline-960.avif" data-animation-compact-width="960" data-animation-preload="visible" data-animation-width="1280" data-animation-fallback="/images/research/convlstm_concentration_comsol_workflow.gif" alt="ConvLSTM lithium concentration workflow with input stacking, one-step prediction, scheduled sampling, and autoregressive feedback." loading="lazy" decoding="async" width="1440" height="810" />
    </a>
    <figcaption>
      <strong id="battery-concentration-workflow-title">Lithium Concentration Prediction Workflow</strong><br>
      Shows how ConvLSTM stacks five lithium concentration frames with grain orientation and C-rate maps to predict the next frame. Scheduled sampling selects the next training input, and autoregressive prediction feeds each output back into the sliding window. The rollout illustrates feedback using COMSOL frames.
    </figcaption>
  </figure>

  <figure class="research-card" id="battery-stress-workflow">
    <a class="research-card__media-frame" href="/images/research/convlstm_stress_workflow_web.gif" target="_self" rel="noopener noreferrer" aria-label="Open the von Mises stress animation" data-no-prefetch>
      <img src="/images/research/convlstm_stress_workflow_web.opening.webp" data-animation-src="/images/research/convlstm_stress_workflow_web.display-motion-v2.avif" data-animation-compact="/images/research/convlstm_stress_workflow_web.inline-960.avif" data-animation-compact-width="960" data-animation-preload="visible" data-animation-width="1280" data-animation-fallback="/images/research/convlstm_stress_workflow_web.gif" alt="ConvLSTM von Mises stress workflow with input stacking, one-step prediction, scheduled sampling, and autoregressive feedback." loading="lazy" decoding="async" width="1440" height="810" />
    </a>
    <figcaption>
      <strong id="battery-stress-workflow-title">von Mises Stress Prediction Workflow</strong><br>
      Shows how ConvLSTM stacks five von Mises stress frames with grain orientation and C-rate maps to predict the next frame. Scheduled sampling selects the next training input, and autoregressive prediction feeds each output back into the sliding window. COMSOL frames illustrate both the prediction and the feedback sequence.
    </figcaption>
  </figure>
</div>

<div class="research-gallery research-gallery--three">
  <figure class="research-card">
    <a href="/images/research/battery_concentration.gif" target="_self" rel="noopener noreferrer" data-no-prefetch>
      <img src="/images/research/battery_concentration.opening.webp" data-animation-src="/images/research/battery_concentration.display-motion.webp" data-animation-fallback="/images/research/battery_concentration.gif" alt="Animated concentration evolution from the COMSOL-based dataset." loading="lazy" decoding="async" width="640" height="480" style="background-image:url('data:image/webp;base64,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');background-size:contain;background-position:center;background-repeat:no-repeat" />
    </a>
    <figcaption>
      <strong>Lithium Concentration Evolution</strong><br>
      Simulated lithium concentration evolution in a polycrystalline NMC particle using MATLAB–COMSOL.
    </figcaption>
  </figure>

  <figure class="research-card">
    <a href="/images/research/battery_von_mises.gif" target="_self" rel="noopener noreferrer" data-no-prefetch>
      <img src="/images/research/battery_von_mises.opening.webp" data-animation-src="/images/research/battery_von_mises.display-motion.webp" data-animation-fallback="/images/research/battery_von_mises.gif" alt="Animated von Mises stress evolution under the same microstructure and loading condition." loading="lazy" decoding="async" width="640" height="480" style="background-image:url('data:image/webp;base64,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');background-size:contain;background-position:center;background-repeat:no-repeat" />
    </a>
    <figcaption>
      <strong>von Mises Stress Evolution</strong><br>
      Simulated von Mises stress evolution in the same particle under the same loading conditions.
    </figcaption>
  </figure>

  <figure class="research-card research-card--grain-orientation">
    <a href="/images/research/battery_orientation_input.png" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/battery_orientation_input.display-512.webp 512w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/battery_orientation_input.png" alt="Grain orientations relative to the global x-axis, folded into 0 to 90 degrees and encoded from violet to pink. Each orientation beta is the local radial angle alpha plus the deviation theta from the radial direction." loading="lazy" decoding="async" width="512" height="512" style="background-image:url('data:image/webp;base64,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');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Grain Orientation Map</strong><br>
      Encoded grain orientations relative to the global x-axis as a color map for the conditional ConvLSTM models.
    </figcaption>
  </figure>

  <figure class="research-card">
    <a href="/images/research/battery_convlstm_pipeline.png" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/battery_convlstm_pipeline.display-640.webp 640w, /images/research/battery_convlstm_pipeline.display-834.webp 834w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/battery_convlstm_pipeline.png" alt="ConvLSTM prediction pipeline with concentration, grain orientation, and C-rate inputs." loading="lazy" decoding="async" width="834" height="480" style="background-image:url('data:image/webp;base64,UklGRpQEAABXRUJQVlA4IIgEAACwGACdASp4AEUAPt1eqE4opSOiLnK8WRAbiWYAzMRsUClydt1ztHo53k/easBVs0c+/QB2gyyod/KJWa+ASNIPRfHU4zvLA2sMrtL6HYz8dr32UIHoWl9RvyKBmDerAitnb2t28K64+MLQ30viBGo4eZ3fLdluAI1cGAQSYLOC+aZV+mPnzR4D1xzpJ+C88aENxBaPkxzj90PNYPoqkBvfoaEYw2F++EN2eCZhxF6tNJyxn0/VyyPAZiUK8Jf9MDb0u249k5YL9PtJTkVAAAD+3L34vE5wuvWiRi3+Z+HO93DC7OAZW4YMK+jOqnnajNo0IcZKt2k+to1z/k4IwV+64gCuq97oA3nM/+h/nW/EJ4eyZpbwX3GDxhJGH/jE3Y7BpZIBO+O7HJNn1zHkvKhTnZGKHi8jMy6hhbJrGc01SGbq3QMpLvnd4JPZwjcHME+k/SZpQH6+C6JgMUeKGyVfsZhjoP2ZvTIgjmax2D25ZO5RKy6DnkIMtqybuz1fJn/cXKNF7+BUNi7rJ0aKlJ0zKEPqmLmRvzEfTR5sJnKBqZbMj+BIZ2YixeQG7Cv/0LcWZhQf2qrHZMfs+/IUAflzkAF+89i6zgIDkLKtFhGBqGtkcw7mAWSBLpRzDZrNyGA4Mdgz6wch13cg237DvABJN4gsK4fHX95wD7yzMAY2x0sbB2vsjfWSi51oaNcnE03X5IGtPqXSo9Lyk4hmq2wh2xXpIkz8zXQ5xHdQXrR+aEfDn6zHjo5ZLxNLFctv+NgCGtNBCTBDXoCyyL1sMJrKuiBoiCFFfpIz3ZXkyH73Plc159iQ06ekTgl+oO49fOV4M4cMvcWz1dLJVcKLOhcXBp1a7sL2mhOcFg2NdAFStk0ivr7oz9rSEscZ32QRF1f3N37klTGpn6rX/ksRbChjCOlGoVZgGRtsEil3wWkmcg9CL0q9GWQm/qzwk+ejsq8vPLW2zIUha/bZQxukHpG0DLz8YpwdAUfmp+BrfatP5O12ybIYN9O+5exC1TfGM9Iei92v/4G5k8AVtiIZeJgIkPZJLOzBN3hfH9h+m9AID+PgO6T3dPd8vEb5sgU47eV9YdB/OEo4wTYCiUn/qBx55a+Avp6bL/dBrS2lWjvb57b6vZJORS++SVFlBJJNbx84p2terbzwXxw0+OClp3gbAEwIApU1wZ2xDV1N81YEpfzHFIJmAlP/ywWod5WkcOwiDYKp+Wu9fOsD6Cyy4/BNksBz1LoCAAyhm9zt/Ar2IFhSEwI98sDo8ORjQZkXbgMmHAW6WCZzRV3Iihgk79fKch6eYLOMhi3HISbd9rfePe/P8turRrGZaLF8xOAnFXlIt9X6DO2qTrn7XQp8Dui+0PIgyrxC9YRIhUJMVBV3FDe0Nu+jT3BnB4cYULpDeTCiiheyHSbXsU4nfgbhBts4cLQVbIIabPVlwb/2jKNUI3uYpTDLolK0G8TbV1WASdHNukU4wUXRZFqiFxcR9ES/eGGZYa9ACax7SM/RT944dh2ltg0Ma1e9DoAsSsm2eTF4QUqgAAAAAA==');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Conditional ConvLSTM Prediction</strong><br>
      Used separate conditional ConvLSTM models to predict future concentration and stress image sequences from past image sequences, grain-orientation maps, and C-rate inputs.
    </figcaption>
  </figure>

  <figure class="research-card">
    <a href="/images/research/battery_convlstm_cell_clean.png" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/battery_convlstm_cell_clean.display-640.webp 640w, /images/research/battery_convlstm_cell_clean.display-715.webp 715w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/battery_convlstm_cell_clean.png" alt="Internal structure of the ConvLSTM cell used in the model." loading="lazy" decoding="async" width="715" height="513" style="background-image:url('data:image/webp;base64,UklGRm4EAABXRUJQVlA4IGIEAAAQFgCdASp4AFYAPt1qrFEopiQjpLSb4RAbiWUA1Z2bCAbe/n27JywFWzvrsd4Pw0UK3EyrQaV5Hn2Rgl2+Qg37qnUUQmyVOKKjQyaPshs3JHUw+FrI63DJdzdtmsVS8MvRtX5ugKcZBb+oZp5LUbAQXbW8e6VYoxfZKqXUtoEOD/2cmr6FIEu83+EPAYzgrglvcgFVJbjkhN5GPVy3LgecNDg94i5kPyITwAy1TVyp06yuUQ6qb+o1gAD+9W02Tews8vL9BZj09oMbA2RQBGQWmAUDeM/fLschEyReP39w4eYrvdVGm1Ul+Myq2PjnvYF/47jzvdTiONOZlkZRegLwHkoQXPFO2EQ6Gi2m+6cNQbiCPbBWRkdw3B2XGLoSWUhKNCYn1VsR5K8R/o1boFJ4VGYHJHGLwRurCKZ3kz0w6ElL1l2ksGyLBpBuKaVOICawR4MDpkL+nDkQYe4+0+BfcDugiB1RRsNxnaBH6Eg6PUGik3QaUbCaUDG/ubyWxsvJ47bEiHm4A/CyZTHZsNpgPIJTXJMwZp6Mw/E1W8qjl3cXPfhtGiefc3UnQw9dd/XXWjXXmc4dEOs25hkysYKfQXlgphP7wUzaxs4pXnKbUQYL3piMwkJKxnWRhvFwXtj8WatuiNdh4atkOUt2kmVIWOZhRz7GF7D1lX5LYILXmHtwdat9G4+XflmpNMZyHP7hMTuBV9LZy4A0xKbbIy2daUxXX0H1GjcPfPU6MNZpzBk2CCXdCQCbP3yI6Cn2CQFlkfopBJkRR9/vgp54OWiuu+sNDnQsYFuL9rH4aiXFZ9VoGj8LB74NGSwvPSH54DAgDueBQrx4eh8uD17ptNBCM94kB90pJMOFwt5MB7OTc7bIC2OvegRQZMFL9mFCnUjTGxMQ7ot8cjNwAOYo7NVs5bOpDwAaFIrnAOu490h+s5FirdB6iInHus9Kl5if97rjfa7EvC5iZKdHXjgVQiySh5Ca7x2LidrfAk1ktQsXteGWh8kBcOwd07P7Aw3Bk62kLUPNmUVDFSymObwL+zyxTb4Bwj6nzZP/EIJ8zcIrT6mIYF99oNzwqYD8rZcnG8osl6u8Q3WSDRAMD8ZiHAnu+kTQ2XsCRjkDxOstH6SSBaHxgSOl27Bd5XLU1aD+0lVSY2KVRWZ4aLClVz8vFmBFSaNGsECvo+uTmMqM5meJAFxNp5IE8cak9HkWMSavcGWht+rbuiH1k2dOovuXzXdgQqAV09DaAuTU9C3UGPtTzmni2fzUi6xyeRTuDqGD6js2nRxSRn6/HmEypyxSQOxyjVa433BS9XOmtLjo7DNsrb/BSdyYLAGWansLl7bNkxxWmCusHR8osFoQWMBf5/2A/YpjQUMpEjOr8TQtbL3om2TpIKr5DG16lcL13vpckB4MRgnolmr/gEiruF1czjkN9KJTcdSffOFuS/+Tz5CPdrwvc1I+aRFMWZwpfOTKSfkA5DzyjKzOc3IX8Tg1kAAAAAA=');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>ConvLSTM Cell Structure</strong><br>
      Used convolutional input, forget, and output gates to update the cell and hidden states across the image sequence.
    </figcaption>
  </figure>

  <figure class="research-card">
    <a href="/images/research/battery_scheduled_sampling.png" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/battery_scheduled_sampling.display-560.webp 560w" sizes="(max-width: 900px) calc(100vw - 48px), (max-width: 1280px) 50vw, 640px" /><img src="/images/research/battery_scheduled_sampling.png" alt="Scheduled sampling strategy for autoregressive sequence training." loading="lazy" decoding="async" width="560" height="419" style="background-image:url('data:image/webp;base64,UklGRhQFAABXRUJQVlA4IAgFAABQGACdASp4AFoAPt1iqlCopSOiphHNURAbiWUA0TMs5LTKOyTrNmMsuDlh6SzG36RWg3/BPwAO6PAS6LpSwZnHq8I0pgWiC+lleWQ0qeURkULjf1NQITiI8mtEWs69onhh2W/U3K7it+3GWl+xCH3bDfNb91iVYz0b9840qhb0I04VsTdGWaJUd4F+ddgETUSpZS6k78dL9pv6ZRHPIXAu3Vqao/5+dBa/MXy11Rwa4WRHlmvoSuZ4NlHRZBCiFI+BEEQBna9EZ3UAUAD+9lCZD9sn0GmAX9uW7yu+A3j4x5ktzX5pxhc2voEIfVpxupc0XYKhzw0/47zRqoe4RTinQgF2HHp97Hh2ieHZmdak0J0cN0xFPLzgaRYF9dNkiMkXaW5jPY7pVdWadkGxpY8MmjqmShTkYLxg6rvlB9O5lB/RveFcmjUShgDvpq0xgfW1gt+kxB3e/PyRixUvTJUm7B8lpI9LNiwWcAu2uXxm376SX0t03I1q/ig5z+QOjI43T/qSyWDTzgo+0Oon83BHAEBpukwrIpDMN1LpuKHHabig5CNohpNuOy1OuxPDJQQsDBfisZESgwfiNlBUtf6pIIHdiAW2eYwu6+Xjv5RYxw8LGcDITw5Xei4cF9ld/L70OjUJWxUevLO7wMZRV8+OEkZMBLjTM9ncQ2MfxqV9lFoal7/WgiYbR4J9QlYkZPoZvwpoh+O+CZ1j+/MTZQPCIgikbJ8V6jMBQTsB94AZbIwRdlbRf2Fo1rwQzx2Z+hltBaHGxr6PAhJNgIo/ouvRTZiEeC0rbexKuEBOyvf4cHKiBFV+Kr6+CdmzzIUWBySQxFR0Dx5/g5Ua1iSIy985N7C/z8wu/84JmM1OscBzYc88PcNH4+unZexA/mWkw6i98Kq5sZKTgMyYGmfijXRD+w2IjA22TpLv43h1IO+3EymO6r61Q3mt+YvE8a3ol7nbxKAnHAQsHj4K3NOWdSTsqrtUaj12UqLi2NyA13CEstS/h4ar9lda1fUfzX+Jg+bIhL1Bd0B6JvOadQi7bup7dKdgPB+5aMQLDRpUmRh7ILJ5kREiiFRX+zPOKF7ZN2vLQQmjUMdRH0TjjgnB300PbS7j3lhd/Qn8Pk1q/Crhmo7vnKhNXkIH4pSDWAbznGujYkgY1kYnXJWDkSjOwwk2Tg/vX0srXZyYH6kUCsPhNbBp6C+9wFPuKwnNjD3EvLw5ciAQZK8aFSSdMgrh7uPw+hMPKYcWBxPpjZyy/aDOkWjfWnFVJfpOB85p5np1E7Hl2QvSq2D4Ocs0RzoXazNPZIMMcPr5Nj3+gsVq1cyJ3kHJ0RA5+12LQTqLikCfGm3NnebcwNNv5NIxpSz26T9JBnZfNekTx+a/wHhZRFXwRBluhc63xO+c8t9hfail0/KS38Y0wIJSaqSiAAmiGok5Qp785aFNjiC+y0A8EfAz9oB6iVZpQ7MGeUA3YhgK+K75HFEBfw47FZLeGE0u24f8CPgZUhFykiG8RI/B08cTsvj2qi1AnlHba3pHAKZ6lA7h1yyzNqKBCb3HJLLOkqi1LbZLzpaAf/8axac7XPTHylWZDHNZjW2ljpLN9lbnNQ5cbikrx1HqHrAWAqwDvS5NkiMuCvbAA45arhHXWMA1sluJE9CDMQkMkV+Qn8lGMveCpt3KQkAmZpTT0OXiIAcCVWaRxE8eEp0zc2J9tQ4Di3r6YZGJQAAA');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Scheduled Sampling</strong><br>
      Selected reference or model-predicted frames as inputs during training to prepare the models for autoregressive prediction.
    </figcaption>
  </figure>

</div>

<div class="research-gallery research-gallery--single research-gallery--composite">
  <figure class="research-card" id="battery-prediction-summary">
    <a href="/images/research/battery_prediction_summary.png" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/battery_prediction_summary.display-640.webp 640w, /images/research/battery_prediction_summary.display-1280.webp 1280w, /images/research/battery_prediction_summary.display-1920.webp 1920w, /images/research/battery_prediction_summary.webp 2332w" sizes="(max-width: 1280px) calc(100vw - 48px), 1232px" /><img src="/images/research/battery_prediction_summary.png" alt="Prediction summary comparing ground truth, model prediction, and error heatmaps across multiple frames." loading="lazy" decoding="async" width="2332" height="1145" style="background-image:url('data:image/webp;base64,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');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>Autoregressive Concentration Sequence Prediction</strong><br>
      Compared autoregressive concentration predictions with COMSOL reference images and analyzed error accumulation across successive prediction steps using error maps.
    </figcaption>
  </figure>
</div>

  <button class="project-figures__collapse" type="button" hidden>Hide figures</button>
  </div>
</details>

<div class="cv-project">
  <div class="cv-project__header">
    <div class="cv-project__title" id="burgers-pinn">3. Physics-Informed Neural Networks for Shock Capturing</div>
    <div class="cv-project__term">Dec. 2025 - Mar. 2026</div>
  </div>
  <div class="cv-project__meta">
    <span><em>Undergraduate Researcher<span class="cv-project__separator">|</span>Advisor: <a href="https://aero-mech.tongji.edu.cn/50/cc/c22274a348364/page.htm" target="_blank" rel="noopener noreferrer">Prof. Xianyang (Tom) Chen</a></em></span>
    <span><em>Tongji University</em></span>
  </div>
</div>

- **Burgers Shock Problem:** Studied shock capturing for the one-dimensional inviscid Burgers equation with discontinuous initial conditions, using the analytical inviscid solution as a reference.
- **Standard PINN:** Used automatic differentiation in PyTorch to compute the PDE residual and trained a physics-informed neural network with residual, initial-condition, and boundary-condition losses, without precomputed solution labels.
- **Artificial-Viscosity PINN:** Added an artificial-viscosity term with a fixed coefficient to the PDE residual and trained a second PINN to examine its effect on the predicted shock profile, particularly the sharp transition near the shock.
- **Prediction Comparison:** Compared both PINNs against the analytical inviscid solution, assessing shock location, transition width, relative <i>L</i><sup>2</sup> error, and maximum pointwise error.

<details class="project-figures" id="burgers-pinn-figures">
  <summary aria-controls="burgers-pinn-figure-content" aria-describedby="burgers-pinn"><span class="project-figures__show">Show figures</span><span class="project-figures__hide">Hide figures</span><span class="project-figures__count"></span></summary>
  <div class="project-figures__body" id="burgers-pinn-figure-content">
<div class="research-gallery research-gallery--pinn">
  <figure class="research-card research-card--pinn-overview" id="pinn-framework">
    <a href="/files/research/pinn_shock_problem_framework_v8.pdf" target="_self" rel="noopener noreferrer">
      <img src="/images/research/pinn_shock_problem_framework_v8.svg" alt="Burgers Riemann problem setup for x in [-1, 1] and t in (0, 1], with analytical shock sketches and a PINN coordinate network. Automatic differentiation forms the inviscid PDE residual; initial-condition and boundary-condition evaluations separately connect to their full loss sums. The three weighted losses drive the training loop." loading="lazy" decoding="async" width="1728" height="922" style="background-image:url('data:image/webp;base64,UklGRm4DAABXRUJQVlA4IGIDAADQFACdASp4AEAAPt1kqU8opaQiKxLryRAbiWcAz+OdXDdja7t7qDMSnmPBp/EigAggDGWkYyyeHuODQL0IIz95knbS/sOtizLJdvzrDksiEnaB9Wn3T12daXwELhIBeFLb90q4GciAZp14AhlaEECRBb//uv7f+4DTACOAvb5TRF2IHa8DM6wS6Bs+H0EsbqD7DUgrotBNc08ba9oMEswGSXRCRv/KeKe2ESHCUQAAAP72BdJ3fAitkEruMT1zO7dUPfiX1FyFeX0mWhlae9haTmLjv3w0K+bt6y0uQT5dw0HPpJ2eEwuBW+XbD7AvMHorYxQLqT4cvhRphp7rri4Phcm+7e0fNtHB3DzCa/788w6oWd/lxiTyBdQvKo7QCyihd1dhtNpMDY585imllOg8O45S4wv17n8k5TLlyJw++QOLYmRj6SyCMs9n43Zjn1ROF2PGb7FE3reDSLfuUDUn1UWTTykIOpvQoM1XAfMWkll5tegzs9WheppY1lUcDd23gUlhYDioEb8bvaW7AV6mshKacG6h2lZl6D6E5BOHcrDx8ShjXvv3l4Hj8ObpUPOQvIxseFt64o7C7momURAJUtz9eN4ZNLL3U2vfgCyzMLLqnnZcDQAphERyU92y2O036hqQ4HzgyuHGPdyeGggwzoVwYUzHFo+hYrwiZ8hY6/3MwKiq+HQpDVPxky1mxOFgFI8e/eWctG/B5zYNxOMbIE860IwtOc/66Z8eUsUsJ+etGmcV+muPMmKX7ZbNeRnuloOXmIKXnDfEJktT1Ipb6KvqsQGrGXZDGoeaM6BLpCreQoM1tPrg2oxswOrZsHsF4+mj+HPx2pmMMavjZSI5JswsnPkA74ywg35hKpxyXZqqlFbDaGIicO57F/Vnrdu+S63B2VAsQCx/V4ldCQ//5gZe0LrtLQf50+WPXSlKBTpqmqf05VK/RbuzNnmGES4WhqcMI/WR662BINWMKGD1CG7jLl6TgO0JlG9vCyvjCcnG6lUwuxYPUl6YOzrfEjEhSqAVqM5ZANZ/KdoMh+Mx1WplzTKig3udLWV4AMjx5NQBQ1V9TTp5IhsFA6giGbxlC+Bqq+EtIeTYPsVGktY/VN/WSgApl05ej3hD2gan8+/s4UI6cEvjy5LWlAO9C4AAAA==');background-size:contain;background-position:center;background-repeat:no-repeat" />
    </a>
    <figcaption>
      <strong>Burgers Problem and PINN Training</strong><br>
      Defined the inviscid Burgers shock problem with initial and boundary conditions. Trained the PINN using PDE-residual, initial-condition, and boundary-condition losses.
    </figcaption>
  </figure>

  <figure class="research-card">
    <a href="/images/research/burgers_shock_motion.gif" target="_self" rel="noopener noreferrer" data-no-prefetch>
      <img src="/images/research/burgers_shock_motion.poster.webp" data-animation-src="/images/research/burgers_shock_motion.display-motion.webp" data-animation-fallback="/images/research/burgers_shock_motion.gif" alt="Animation of the exact entropy solution of the inviscid Burgers equation, with left state 1, right state 0, and shock position x_s(t) = t/2." loading="lazy" decoding="async" width="960" height="900" />
    </a>
    <figcaption>
      <strong>Analytical Shock Evolution</strong><br>
      Illustrated the analytical solution of the inviscid Burgers equation, with a discontinuity moving at a constant speed of 0.5.
    </figcaption>
  </figure>

  <figure class="research-card">
    <a href="/images/research/burgers_shock_trajectory.gif" target="_self" rel="noopener noreferrer" data-no-prefetch>
      <img src="/images/research/burgers_shock_trajectory.poster.webp" data-animation-src="/images/research/burgers_shock_trajectory.display-motion.webp" data-animation-fallback="/images/research/burgers_shock_trajectory.gif" alt="Animation of the analytical Burgers shock trajectory x_s(t) = 0.5t in the space-time plane." loading="lazy" decoding="async" width="960" height="900" />
    </a>
    <figcaption>
      <strong>Analytical Shock Trajectory</strong><br>
      Tracked the analytical shock position along x<sub>s</sub>(t) = 0.5t in the space–time plane.
    </figcaption>
  </figure>
</div>

<div class="research-gallery research-gallery--pinn research-gallery--pinn-comparison" id="pinn-prediction-comparison">
  <figure class="research-card" id="pinn-standard-workflow">
    <a class="research-card__media-frame" href="/images/research/burgers_standard_pinn_prediction.gif" target="_self" rel="noopener noreferrer" data-no-prefetch>
      <img src="/images/research/burgers_standard_pinn_prediction.poster.webp" data-animation-src="/images/research/burgers_standard_pinn_prediction.display-motion-50fps.avif" data-animation-compact="/images/research/burgers_standard_pinn_prediction.inline-800.avif" data-animation-compact-width="800" data-animation-width="1152" data-animation-fallback="/images/research/burgers_standard_pinn_prediction.display-motion.webp" alt="Vanilla PINN training workflow and predicted Burgers shock profile compared with the analytical inviscid solution." loading="lazy" decoding="async" width="1600" height="900" />
    </a>
    <figcaption>
      <strong>Vanilla PINN Workflow</strong><br>
      Used automatic differentiation to compute the inviscid PDE residual. Trained with PDE, initial-condition, and boundary-condition losses, then compared the predicted shock profile with the analytical solution.
    </figcaption>
  </figure>

  <figure class="research-card" id="pinn-artificial-viscosity-workflow">
    <a class="research-card__media-frame" href="/images/research/burgers_artificial_viscosity_pinn_prediction.gif" target="_self" rel="noopener noreferrer" data-no-prefetch>
      <img src="/images/research/burgers_artificial_viscosity_pinn_prediction.poster.webp" data-animation-src="/images/research/burgers_artificial_viscosity_pinn_prediction.display-motion-50fps.avif" data-animation-compact="/images/research/burgers_artificial_viscosity_pinn_prediction.inline-800.avif" data-animation-compact-width="800" data-animation-width="1152" data-animation-fallback="/images/research/burgers_artificial_viscosity_pinn_prediction.display-motion.webp" alt="Artificial viscosity PINN training workflow and predicted Burgers shock profile compared with the analytical inviscid solution." loading="lazy" decoding="async" width="1600" height="900" />
    </a>
    <figcaption>
      <strong>Artificial Viscosity PINN Workflow</strong><br>
      Added a fixed artificial-viscosity term to the PDE residual and compared the predicted shock profile with the analytical inviscid solution.
    </figcaption>
  </figure>
</div>

  <button class="project-figures__collapse" type="button" hidden>Hide figures</button>
  </div>
</details>

<div class="cv-project">
  <div class="cv-project__header">
    <div class="cv-project__title" id="mechanics-llm">4. Instruction Fine-Tuning for Mechanics of Materials</div>
    <div class="cv-project__term">Sep. 2024 - Apr. 2025</div>
  </div>
  <div class="cv-project__meta">
    <span><em>Undergraduate Researcher<span class="cv-project__separator">|</span>Advisor: <a href="https://aero-mech.tongji.edu.cn/3a/6b/c26961a211563/page.htm" target="_blank" rel="noopener noreferrer">Prof. Ying Zhao</a></em></span>
    <span><em>Tongji University</em></span>
  </div>
</div>

- **Instruction Dataset Construction:** Built instruction–response datasets from textbooks and technical literature, covering stress analysis, constitutive relations, and failure theories in mechanics of materials.
- **Instruction Fine-Tuning:** Fine-tuned Qwen2.5-7B using low-rank adaptation (LoRA) on Google Colab, adapting the data loading code to the instruction datasets for question answering and concept explanation in mechanics of materials.
- **Local Model Deployment:** Reduced numerical precision and adjusted checkpoint saving and loading procedures to enable local inference on hardware with limited GPU memory.
- **Public Release:** Published two instruction–response datasets, [Material-mechanics](https://huggingface.co/datasets/CYHcyh66/Material-mechanics) and [Material-mechanics-merge](https://huggingface.co/datasets/CYHcyh66/Material-mechanics-merge), together with the [fine-tuned model](https://huggingface.co/CYHcyh66/AI_Material_mechanics_assistant) and its [merged version](https://huggingface.co/CYHcyh66/AI_Material_mechanics_assistant_merged) on Hugging Face.

{% assign mechanics_llm = site.data.projects | where: 'id', 'mechanics-llm' | first %}
{% assign workflow_animation = mechanics_llm.preview | relative_url %}
{% assign workflow_poster = mechanics_llm.preview_poster | relative_url %}
{% assign workflow_original = mechanics_llm.preview_fallback | relative_url %}
<details class="project-figures" id="mechanics-llm-figures">
  <summary aria-controls="mechanics-llm-figure-content" aria-describedby="mechanics-llm"><span class="project-figures__show">Show figures</span><span class="project-figures__hide">Hide figures</span><span class="project-figures__count"></span></summary>
  <div class="project-figures__body" id="mechanics-llm-figure-content">
<div class="research-gallery research-gallery--single research-gallery--overview">
  <figure class="research-card" id="mechanics-llm-workflow">
    <a href="{{ workflow_original }}" target="_self" rel="noopener noreferrer" aria-label="Open the instruction fine-tuning animation" data-no-prefetch>
      <img src="{{ workflow_poster }}" data-animation-src="{{ workflow_animation }}" data-animation-compact="{{ mechanics_llm.card_motion | relative_url }}" data-animation-compact-width="864" data-animation-width="1440" data-animation-fallback="{{ workflow_original }}" alt="Animated instruction dataset preparation, LoRA fine-tuning, model release, and worked mechanics examples." loading="lazy" decoding="async" width="{{ mechanics_llm.preview_width }}" height="{{ mechanics_llm.preview_height }}" />
    </a>
    <figcaption>
      <strong>Instruction Fine-Tuning Workflow Animation</strong><br>
      Follows the mechanics instruction dataset from preparation through LoRA fine-tuning and model release, then shows worked examples in stress analysis and spring vibration.
    </figcaption>
  </figure>

  <figure class="research-card">
    <a href="/images/research/llm_finetuning_workflow_v2.png" target="_self" rel="noopener noreferrer">
      <picture><source type="image/webp" srcset="/images/research/llm_finetuning_workflow_v2.display-640.webp 640w, /images/research/llm_finetuning_workflow_v2.display-1280.webp 1280w, /images/research/llm_finetuning_workflow_v2.display-1920.webp 1920w, /images/research/llm_finetuning_workflow_v2.webp 2816w" sizes="(max-width: 1280px) calc(100vw - 48px), 1232px" /><img src="/images/research/llm_finetuning_workflow_v2.png" alt="Workflow diagram showing self-built mechanics dataset construction, Hugging Face dataset publication, Qwen2.5 7B LoRA fine-tuning on Google Colab, fine-tuned model publication, and the final AI teaching assistant." loading="lazy" decoding="async" width="2816" height="1536" style="background-image:url('data:image/webp;base64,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');background-size:contain;background-position:center;background-repeat:no-repeat" /></picture>
    </a>
    <figcaption>
      <strong>LLM Fine-Tuning and Release Workflow</strong><br>
      Built instruction–response datasets for mechanics of materials, fine-tuned Qwen2.5-7B using LoRA on Google Colab, and released the datasets and model checkpoints on Hugging Face.
    </figcaption>
  </figure>
</div>
  <button class="project-figures__collapse" type="button" hidden>Hide figures</button>
  </div>
</details>


Contact
======

<ul class="quick-links">
  <li><a href="mailto:2350083@tongji.edu.cn"><i class="fas fa-envelope quick-links__icon" aria-hidden="true"></i><span>Tongji Email</span></a></li>
  <li><a href="mailto:cyhcyh070126@gmail.com"><i class="far fa-envelope quick-links__icon" aria-hidden="true"></i><span>Gmail</span></a></li>
  <li><a href="https://github.com/cyhcyh070126-bot"><i class="fab fa-github quick-links__icon" aria-hidden="true"></i><span>GitHub</span></a></li>
  <li><a href="https://huggingface.co/CYHcyh66"><img class="quick-links__icon" src="{{ '/assets/icons/huggingface.svg' | relative_url }}" width="24" height="24" alt="" aria-hidden="true" /><span>Hugging Face</span></a></li>
  <li><a href="https://www.linkedin.com/in/yanghao-chen-830677399/"><i class="fab fa-linkedin quick-links__icon quick-links__icon--linkedin" aria-hidden="true"></i><span>LinkedIn</span></a></li>
</ul>

{% if site.publications.size > 0 %}

Publications
======

<ul>{% for post in site.publications reversed %}
  {% include archive-single-cv.html %}
{% endfor %}</ul>

{% endif %}
{% if site.talks.size > 0 %}

Talks
======

<ul>{% for post in site.talks reversed %}
  {% include archive-single-talk-cv.html  %}
{% endfor %}</ul>

{% endif %}
{% if site.teaching.size > 0 %}

Teaching
======

<ul>{% for post in site.teaching reversed %}
  {% include archive-single-cv.html %}
{% endfor %}</ul>

{% endif %}

