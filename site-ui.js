---
permalink: /assets/js/site-ui.js
layout: null
sitemap: false
---
{% comment %}One deferred request, built from the tested sources by Jekyll.{% endcomment %}
{% include_relative assets/js/site-speed.js %}
{% include_relative assets/js/command-palette.js %}
{% include_relative assets/js/site-controls.js %}
{% include_relative assets/js/page-navigation.js %}
{% include_relative assets/js/home-network.js %}
(() => {
{% include_relative slides/prefetch.js %}
})();
