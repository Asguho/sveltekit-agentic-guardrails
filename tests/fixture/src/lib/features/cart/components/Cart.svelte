<script lang="ts">
  import { onMount } from "svelte";
  import { checkout } from "#lib/features/checkout/index.ts";
  import { loadCart } from "../queries/db";
  // explains something
  let count = $state(0);
  $effect(() => {
    count = 1;
  });
  onMount(() => {});
  class Store {}
</script>

<!-- markup comment -->
<p>{count}{checkout}{loadCart}{Store}</p>
