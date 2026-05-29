<script lang="ts">
  import type { QueueItem } from '$lib/types';

  interface Props {
    item: QueueItem;
  }

  let { item }: Props = $props();
</script>

<div class="player-shell aspect-{item.aspect}">
  <iframe
    title={item.title ?? `${item.provider} embed`}
    src={item.embedUrl}
    allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
  ></iframe>
</div>
