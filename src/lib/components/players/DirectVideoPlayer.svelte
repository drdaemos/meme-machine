<script lang="ts">
  import type { QueueItem } from '$lib/types';

  interface Props {
    item: QueueItem;
    autoplay: boolean;
    onEnded: () => void;
  }

  let { item, autoplay, onEnded }: Props = $props();
</script>

<div class="player-shell aspect-fill">
  <!-- svelte-ignore a11y_media_has_caption -->
  <video
    src={item.mediaUrl}
    controls
    playsinline
    autoplay={autoplay}
    onended={onEnded}
  ></video>
</div>
