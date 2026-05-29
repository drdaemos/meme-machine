<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import PlayerHost from '$lib/components/PlayerHost.svelte';
  import { filesToQueueItems, revokeQueueObjectUrls } from '$lib/localMedia';
  import { clearPlaylistState, loadPlaylistState, savePlaylistState } from '$lib/persistence';
  import { shuffle } from '$lib/queue';
  import { parsePlaylistJson } from '$lib/schema';
  import type { QueueItem } from '$lib/types';

  const sampleJson = JSON.stringify(
    {
      version: 1,
      items: [
        {
          url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          title: 'YouTube example'
        },
        {
          url: 'https://media.giphy.com/media/ICOgUNjpvO0PC/giphy.gif',
          title: 'GIF example',
          durationSeconds: 6
        }
      ]
    },
    null,
    2
  );

  let queue = $state<QueueItem[]>([]);
  let errors = $state<string[]>([]);
  let currentIndex = $state(0);
  let autonext = $state(true);
  let playlistOpen = $state(false);
  let importMessage = $state('');
  let storageMessage = $state('');
  let restored = $state(false);

  const currentItem = $derived(queue[currentIndex]);
  const queueLabel = $derived(queue.length ? `${currentIndex + 1} / ${queue.length}` : '0 / 0');
  const unsupportedCount = $derived(queue.filter((item) => item.issue).length);
  const fallbackNeedsDuration = $derived(
    currentItem && !currentItem.canDetectEnd && !currentItem.durationSeconds && !currentItem.issue
  );

  onMount(async () => {
    try {
      const saved = await loadPlaylistState();

      if (saved?.queue.length) {
        queue = saved.queue;
        currentIndex = clampIndex(saved.currentIndex, saved.queue.length);
        autonext = saved.autonext;
        storageMessage = 'Restored saved queue.';
      }
    } catch (error) {
      storageMessage = storageErrorMessage(error, 'Could not restore saved queue.');
    } finally {
      restored = true;
    }
  });

  $effect(() => {
    if (!restored) return;

    const timeout = window.setTimeout(async () => {
      try {
        if (!queue.length) {
          await clearPlaylistState();
        } else {
          await savePlaylistState({ queue, currentIndex, autonext });
        }
        storageMessage = '';
      } catch (error) {
        storageMessage = storageErrorMessage(error, 'Could not save queue.');
      }
    }, 350);

    return () => window.clearTimeout(timeout);
  });

  onDestroy(() => {
    revokeQueueObjectUrls(queue);
  });

  async function handleJsonFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    appendQueue(await file.text());
    input.value = '';
  }

  async function handleMediaFiles(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    if (!files.length) return;

    const result = await filesToQueueItems(files);
    errors = result.errors;

    if (!result.items.length) {
      importMessage = 'No media files were added.';
      input.value = '';
      return;
    }

    const wasEmpty = queue.length === 0;
    queue = [...queue, ...result.items];
    if (wasEmpty) currentIndex = 0;
    importMessage = `Added ${result.items.length} media file${result.items.length === 1 ? '' : 's'}.`;
    input.value = '';
  }

  function appendQueue(source: string) {
    const result = parsePlaylistJson(source);
    errors = result.errors;

    if (!result.items.length) {
      importMessage = 'No items were added.';
      return;
    }

    const wasEmpty = queue.length === 0;
    queue = [...queue, ...shuffle(result.items)];
    if (wasEmpty) currentIndex = 0;
    importMessage = `Added ${result.items.length} item${result.items.length === 1 ? '' : 's'}.`;
  }

  function resetQueue() {
    revokeQueueObjectUrls(queue);
    queue = [];
    errors = [];
    currentIndex = 0;
    importMessage = 'Queue reset.';
    clearPlaylistState().catch((error) => {
      storageMessage = storageErrorMessage(error, 'Could not clear saved queue.');
    });
  }

  function goNext() {
    if (!queue.length) return;
    currentIndex = (currentIndex + 1) % queue.length;
  }

  function goPrev() {
    if (!queue.length) return;
    currentIndex = (currentIndex - 1 + queue.length) % queue.length;
  }

  function reshuffle() {
    if (!queue.length) return;
    queue = shuffle(queue);
    currentIndex = 0;
  }

  function handleEnded() {
    if (autonext) goNext();
  }

  function clampIndex(index: number, length: number) {
    if (!length) return 0;
    return Math.min(Math.max(index, 0), length - 1);
  }

  function storageErrorMessage(error: unknown, fallback: string) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      return 'Browser storage is full. Queue is still available for this session.';
    }

    return `${fallback} ${error instanceof Error ? error.message : ''}`.trim();
  }
</script>

<svelte:head>
  <title>Meme Machine</title>
  <meta
    name="description"
    content="Upload a JSON playlist and play a randomized queue of embeds."
  />
</svelte:head>

<main class="app-shell">
  <header class="app-header">
    <a class="brand" href="/" aria-label="Meme Machine home">
      <span>Meme</span>
      <strong>Machine</strong>
    </a>
    <button type="button" class="ghost-button" onclick={() => (playlistOpen = true)}>
      Playlist
      <span>{queue.length}</span>
    </button>
  </header>

  <section class="workspace" aria-label="Video player">
    <div class="stage-grid">
      <button
        type="button"
        class="nav-zone nav-zone-left"
        onclick={goPrev}
        disabled={!queue.length}
        aria-label="Previous video"
      >
        <span>Prev</span>
      </button>

      <div class="stage">
        <PlayerHost item={currentItem} autoplay={autonext} onEnded={handleEnded} />
      </div>

      <button
        type="button"
        class="nav-zone nav-zone-right"
        onclick={goNext}
        disabled={!queue.length}
        aria-label="Next video"
      >
        <span>Next</span>
      </button>
    </div>

    <div class="options-bar">
      <label class="toggle">
        <input type="checkbox" bind:checked={autonext} />
        Autonext
      </label>
      <button type="button" onclick={reshuffle} disabled={!queue.length}>Shuffle</button>
      <button type="button" onclick={() => (playlistOpen = true)}>Queue</button>
    </div>

    {#if fallbackNeedsDuration}
      <p class="status">
        Add <code>durationSeconds</code> for this item if it should advance automatically.
      </p>
    {/if}
  </section>

  {#if playlistOpen}
    <button
      type="button"
      class="drawer-backdrop"
      aria-label="Close playlist"
      onclick={() => (playlistOpen = false)}
    ></button>
  {/if}

  <aside
    class:open={playlistOpen}
    class="playlist-drawer"
    aria-hidden={!playlistOpen}
    aria-label="Playlist manager"
  >
    <div class="drawer-header">
      <div>
        <p class="eyebrow">playlist</p>
        <h2>Manage queue</h2>
      </div>
      <button type="button" class="icon-button" aria-label="Close playlist" onclick={() => (playlistOpen = false)}>
        x
      </button>
    </div>

    <div class="drawer-actions">
      <label class="file-button">
        Add playlist
        <input type="file" accept="application/json,.json" onchange={handleJsonFile} />
      </label>
      <label class="file-button secondary-file-button">
        Add media
        <input
          type="file"
          accept="image/gif,image/webp,image/avif,image/png,image/jpeg,video/mp4,video/webm,video/ogg,video/quicktime,.gif,.webp,.avif,.png,.jpg,.jpeg,.mp4,.webm,.ogg,.ogv,.mov,.m4v"
          multiple
          onchange={handleMediaFiles}
        />
      </label>
      <button type="button" class="danger-button" onclick={resetQueue} disabled={!queue.length}>Reset</button>
    </div>

    <div class="drawer-stats">
      <span>{queue.length} items</span>
      <span>{queueLabel}</span>
      <span>{unsupportedCount} unsupported</span>
    </div>

    {#if currentItem}
      <div class="drawer-current">
        <p>{currentItem.provider}</p>
        <h3>{currentItem.title ?? currentItem.provider}</h3>
      </div>
    {/if}

    {#if importMessage}
      <p class="status" aria-live="polite">{importMessage}</p>
    {/if}

    {#if storageMessage}
      <p class="status" aria-live="polite">{storageMessage}</p>
    {/if}

    {#if errors.length}
      <div class="errors" aria-live="polite">
        {#each errors as error}
          <p>{error}</p>
        {/each}
      </div>
    {/if}

    <div class="queue-list">
      {#if queue.length}
        {#each queue as item, index (item.id)}
          <button
            type="button"
            class:active={index === currentIndex}
            onclick={() => (currentIndex = index)}
          >
            <span>{index + 1}</span>
            <strong>{item.title ?? item.provider}</strong>
            <small>{item.provider}{item.issue ? ' - unsupported' : ''}</small>
          </button>
        {/each}
      {:else}
        <p class="empty-copy">Append a playlist JSON file or add local media to start.</p>
      {/if}
    </div>

    <details class="format-details">
      <summary>Playlist JSON format</summary>
      <pre>{sampleJson}</pre>
    </details>
  </aside>
</main>
