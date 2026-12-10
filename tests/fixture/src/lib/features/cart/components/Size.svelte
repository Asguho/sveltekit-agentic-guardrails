<script lang="ts">
  let element = $state<HTMLElement>();
  const observe = (target: HTMLElement): Array<unknown> => [
    new ResizeObserver(() => target),
    new window.ResizeObserver(() => target),
    new globalThis.ResizeObserver(() => target),
  ];
</script>

<div bind:this={element}>{element === undefined ? "" : observe(element).length}</div>
