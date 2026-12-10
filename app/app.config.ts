export default defineAppConfig({
  ui: {
    colors: { primary: 'blue', neutral: 'slate' },
    button: {
      compoundVariants: [
        {color:'primary',variant:'solid',class:'bg-primary! text-inverted! border-transparent! shadow-sm hover:brightness-105'},
        {color:'primary',variant:'soft',class:'bg-[var(--soft)]! text-primary! border-transparent! shadow-none!'},
        {color:'neutral',variant:'ghost',class:'bg-transparent text-[var(--muted)] border-transparent shadow-none hover:bg-[var(--soft)] hover:text-[var(--ink)]'},
        {color:'neutral',variant:'outline',class:'bg-[var(--surface)]! text-[var(--ink)]! border-[var(--line)]! ring-0! shadow-none! hover:bg-[var(--soft)]!'},
      ],
      slots: { base: 'hub-ui-button cursor-pointer min-h-11 justify-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-[background-color,color,box-shadow,transform] duration-200 active:scale-[0.97] disabled:active:scale-100 motion-reduce:transition-none motion-reduce:transform-none', leadingIcon: 'size-5 shrink-0', trailingIcon: 'size-5 shrink-0' },
    },
    switch: { slots: {
      container: 'flex! h-11! shrink-0! items-center!',
      base: 'relative! inline-flex! h-[30px]! min-h-[30px]! w-14! min-w-14! shrink-0! items-center! justify-start! rounded-full! border-0! p-0! ring-0! shadow-none! cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-200 data-[state=checked]:bg-primary! data-[state=unchecked]:bg-[var(--muted)]! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none',
      thumb: 'block! size-6! shrink-0! rounded-full! bg-white! shadow-sm! transition-transform duration-200 data-[state=checked]:translate-x-[29px]! data-[state=unchecked]:translate-x-[3px]! motion-reduce:transition-none',
      label: 'text-sm font-semibold text-[var(--ink)]',
      description: 'text-sm leading-relaxed text-[var(--muted)]',
    } },
    checkbox: { slots: { base: 'size-5! min-h-5! min-w-5! rounded-md! p-0! data-[state=checked]:bg-primary! data-[state=checked]:text-white!', label:'text-sm text-[var(--ink)]' } },
    input: { slots: { base: 'min-h-11 rounded-xl text-base sm:text-sm' } },
    select: { slots: { base: 'min-h-11 rounded-xl text-base sm:text-sm',content:'rounded-xl border border-default bg-elevated shadow-xl',item:'min-h-11 rounded-lg' } },
    dropdownMenu: { slots: { content:'z-[450] max-w-[calc(100vw-24px)] rounded-xl border border-default bg-elevated p-1.5 shadow-xl',item:'min-h-11 gap-2 rounded-lg px-3 text-sm' } },
    tooltip: { slots: { content:'z-[460] rounded-lg border border-default bg-elevated px-3 py-2 text-xs text-highlighted shadow-lg' } },
    modal: { slots: {
      overlay:'bg-black/45 backdrop-blur-sm',
      content:'w-[calc(100vw-24px)] max-w-2xl max-h-[90dvh] overflow-hidden rounded-2xl bg-[var(--surface)] text-[var(--ink)] shadow-2xl ring-1 ring-[var(--line)]',
      header:'min-w-0 gap-3 px-5 py-4 sm:px-6 sm:py-5',
      body:'min-w-0 overflow-x-hidden px-5 py-4 sm:px-6',
      footer:'flex flex-wrap items-center justify-end gap-2 px-5 py-4 sm:px-6',
      title:'text-xl font-semibold tracking-tight text-[var(--ink)]',
      description:'mt-1 text-sm leading-relaxed text-[var(--muted)]',
    } },
  },
})
