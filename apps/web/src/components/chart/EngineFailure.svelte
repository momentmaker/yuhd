<script lang="ts">
/**
 * What failed, in plain words, and the state's one Ember action. With an empty message only its alert is drawn, empty,
 * so a parent that keeps this mounted has a live region on the page before the failure's words arrive.
 */
type Props = { title: string; message: string; keeps: boolean; onretry: () => void };
let { title, message, keeps, onretry }: Props = $props();

const uid = $props.id();
const failed = $derived(message !== '');
</script>

<section class="failed" class:idle={!failed} aria-labelledby={failed ? `${uid}-title` : undefined}>
  {#if failed}<h2 id="{uid}-title" class="failed-title" data-thread-part>{title}</h2>{/if}
  <p class="failed-why" role="alert" data-thread-part>
    {#if failed}
      {message}
      {keeps ? 'Your birth details are kept on this device.' : 'Your birth details are still here for this visit.'}
    {/if}
  </p>
  {#if failed}
    <button class="go" type="button" data-thread-part onclick={onretry}>
      Try again
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M4 10h11M11 5.5 15.5 10 11 14.5" fill="none" stroke="currentColor" stroke-width="1.8" />
      </svg>
    </button>
  {/if}
</section>

<style>
  .failed {
    max-width: 760px;
    padding: 40px var(--gutter) 80px;
  }

  .failed.idle {
    padding: 0;
  }

  .failed-title {
    margin: 0;
    font-size: clamp(32px, 3.6vw, 48px);
    font-weight: 300;
    line-height: 1.05;
  }

  .failed-why {
    max-width: 52ch;
    margin: 14px 0 26px;
    color: var(--ink-2);
  }

  .idle .failed-why {
    margin: 0;
  }
</style>
