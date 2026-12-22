<script lang="ts">
/** The question page's figure (the comps' decision 2): the question itself, in the words it was asked. */
type Props = { text: string };
let { text }: Props = $props();
</script>

<figure class="question">
  <blockquote data-gather-box>{text}</blockquote>
  <figcaption>you asked, in your own words</figcaption>
</figure>

<style>
  .question {
    margin: 0 0 30px;
  }

  blockquote {
    margin: 0 0 14px;
    font: italic 300 clamp(30px, 3.4vw, 46px) / 1.15 var(--face);
    color: var(--ink);
    text-wrap: balance;
    overflow-wrap: anywhere;
  }

  figcaption {
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    color: var(--ink-3);
    text-transform: lowercase;
  }
</style>
