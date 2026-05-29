<script lang="ts">
  import type { QueueItem } from '$lib/types';

  interface Props {
    item: QueueItem;
  }

  let { item }: Props = $props();
</script>

<div class="player-shell aspect-{item.aspect}">
  <img src={item.mediaUrl} alt={item.title ?? 'Uploaded media'} />
</div>
