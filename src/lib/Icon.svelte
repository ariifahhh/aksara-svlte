<script lang="ts">
  let { name = 'arrow', size = 20 } = $props<{ name?: string; size?: number }>();
</script>
<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  {#if name === 'arrow'}<path d="M4 12h15M13 5l7 7-7 7"/>
  {:else if name === 'diagonal'}<path d="M6 18 18 6M6 6h12v12"/>
  {:else if name === 'search'}<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>
  {:else if name === 'close'}<path d="m6 6 12 12M6 18 18 6"/>
  {:else if name === 'copy'}<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>
  {:else if name === 'check'}<path d="m5 12 4 4L19 6"/>
  {:else if name === 'pause'}<path d="M8 5v14M16 5v14"/>
  {:else if name === 'play'}<path d="m8 4 12 8-12 8Z"/>
  {:else if name === 'chevron'}<path d="m6 9 6 6 6-6"/>
  {:else if name === 'settings'}<path d="M10 2h4l.5 3a7 7 0 0 1 1.5.9l2.9-1.1 2 3.4-2.3 1.9a7 7 0 0 1 0 1.8l2.3 1.9-2 3.4-2.9-1.1a7 7 0 0 1-1.5.9l-.5 3h-4l-.5-3a7 7 0 0 1-1.5-.9l-2.9 1.1-2-3.4 2.3-1.9a7 7 0 0 1 0-1.8L3.1 8.2l2-3.4L8 5.9A7 7 0 0 1 9.5 5Z" transform="translate(0 1)"/><circle cx="12" cy="12" r="3"/>
  {:else if name === 'tune'}<path d="M4 7h7M15 7h5M4 17h3M11 17h9"/><circle cx="13" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>
  {:else if name === 'book'}<path d="M12 5v15M3 4c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2Z"/>
  {:else if name === 'model'}<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 1v4m6-4v4M9 19v4m6-4v4M1 9h4m-4 6h4m14-6h4m-4 6h4"/><rect x="9" y="9" width="6" height="6" rx="1"/>
  {:else if name === 'rag'}<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>
  {:else if name === 'send'}<path d="M21 3 3 10.5l6.5 2.5L12 20.5 21 3ZM9.5 13 21 3"/>
  {:else if name === 'bulb'}<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>
  {:else if name === 'doc'}<path d="M6 3h8l4 4v14H6Z M14 3v4h4M9 12h6M9 16h6"/>
  {:else if name === 'code'}<path d="m8 8-4 4 4 4m8-8 4 4-4 4m-3-10-2 12"/>
  {:else if name === 'chat'}<path d="M4 5h16v11H9l-5 4Z"/><path d="M9 10h.01M15 10h.01"/>
  {:else if name === 'status'}<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>
  {:else if name === 'star'}<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z"/>
  {:else if name === 'starfill'}<path fill="currentColor" d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z"/>
  {:else if name === 'share'}<path d="M12 15V3m0 0L7 8m5-5 5 5M5 12v8h14v-8"/>
  {:else if name === 'mic'}<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>
  {:else if name === 'speaker'}<path d="M4 9h4l5-4v14l-5-4H4Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>
  {:else if name === 'download'}<path d="M12 3v12m0 0-5-5m5 5 5-5M4 20h16"/>
  {:else if name === 'print'}<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7Z"/>
  {:else if name === 'link'}<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>
  {:else if name === 'thumbup'}<path d="M7 11v9H4v-9ZM7 11l4-7c1.5 0 2.5 1.2 2.2 2.7L12.8 9H19a2 2 0 0 1 2 2.4l-1.3 6.2A2 2 0 0 1 17.8 19H7"/>
  {:else if name === 'thumbdown'}<path d="M7 13V4H4v9ZM7 13l4 7c1.5 0 2.5-1.2 2.2-2.7L12.8 15H19a2 2 0 0 0 2-2.4l-1.3-6.2A2 2 0 0 0 17.8 5H7"/>
  {:else if name === 'type'}<path d="M3 19 8.5 5 14 19M5.2 14h6.6M15 19l3-8 3 8M16.1 17h3.8"/>
  {/if}
</svg>
