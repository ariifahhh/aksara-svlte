<script lang="ts">
  import '@fontsource-variable/inter';
  import '@fontsource/cinzel/latin-500.css';
  import '@fontsource/cinzel/latin-600.css';
  import '@fontsource/cinzel/latin-700.css';
  import '@fontsource/cormorant-garamond/latin-400.css';
  import '@fontsource/cormorant-garamond/latin-400-italic.css';
  import '@fontsource/cormorant-garamond/latin-500.css';
  import '../app.css';
  import '../refinement.css';
  import '../themes.css';
  let { children } = $props();
</script>

{@render children()}
