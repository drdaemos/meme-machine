<script lang="ts">
  import type { QueueItem } from '$lib/types';

  interface Props {
    item: QueueItem;
  }

  let { item }: Props = $props();
</script>

<div class="player-shell aspect-wide unsupported">
  <div>
    <strong>Unsupported media</strong>
    <p>{item.issue ?? 'This URL cannot be embedded yet.'}</p>
    <a href={item.url} target="_blank" rel="noreferrer">Open source</a>
  </div>
</div>
