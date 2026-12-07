<script lang="ts">
	import { audio } from '#lib/state/audio.svelte';
</script>

<div class="sr-only" role="status" aria-live="polite" aria-atomic="true">{audio.announcement}</div>
