import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,compileScript,compileTemplate} from 'vue/compiler-sfc'
import {compile} from '@tailwindcss/node'
import {fileURLToPath} from 'node:url'

const filename='HubCalendar.vue'
const source=readFileSync(new URL('../app/components/HubCalendar.vue',import.meta.url),'utf8')
const {descriptor,errors}=parse(source,{filename})

test('calendar Nuxt UI controls compile with script bindings and no native controls',()=>{
  assert.deepEqual(errors,[])
  const script=compileScript(descriptor,{id:'calendar-controls'})
  const template=compileTemplate({source:descriptor.template!.content,filename,id:'calendar-controls',compilerOptions:{bindingMetadata:script.bindings}})
  assert.deepEqual(template.errors,[])
  assert.doesNotMatch(descriptor.template!.content,/<(?:button|input)\b/)
  assert.match(source,/<UCheckbox[^>]+:model-value="!hidden.includes\(calendar.id\)"/)
  assert.match(source,/@update:model-value="toggle\(calendar.id\)"/)
})

test('calendar keeps navigation, selection, editor guards and accessible states',()=>{
  for(const binding of ['@click="goToday"','@click="navigate(-1)"','@click="navigate(1)"','@click="changeView(view[0])"','@click="refresh"',':disabled="busy||!calendars.length"',':inert="showEditor"',':aria-busy="busy"',':aria-pressed="mode===view[0]"',':data-selected="day===selectedDay"','@click.stop="selectedDay=day;selected=event"','@click="selected=event"','@click="editEvent(selected.id)"','aria-label="Fechar confirmação"'])assert.ok(source.includes(binding),binding)
  assert.match(source,/<Teleport to="body"><CalendarEventEditor/)
  assert.match(source,/max-\[760px\]:grid-cols-1/)
  assert.match(source,/motion-reduce:transition-none/)
  assert.match(source,/\[:root\[data-reduced-motion=true\]_&\]:transition-none/)
})

test('calendar navigation keeps directional motion and visible view states',()=>{
  assert.match(source,/slideDirection\.value=direction/)
  assert.match(source,/translate-x-6 opacity-0/)
  assert.match(source,/-translate-x-6 opacity-0/)
  assert.match(source,/hover:bg-\(--soft\)!/)
  assert.match(source,/bg-\(--soft\)! text-\(--blue\)! font-semibold!/)
  assert.doesNotMatch(source,/<main :key=/)
  assert.doesNotMatch(source,/<Transition mode="out-in"/)
  assert.match(source,/\[grid-area:1\/1\]/)
  assert.match(source,/max-\[760px\]:grid-cols-1/)
})

test('date numbers are presentational and the whole day supports keyboard selection',()=>{
  assert.match(source,/<section v-for="day in days"/)
  assert.match(source,/@keydown.enter.self.prevent="selectedDay=day;selected=null"/)
  assert.match(source,/@keydown.space.self.prevent="selectedDay=day;selected=null"/)
  assert.match(source,/pointer-events-none mb-1 flex min-w-0/)
  assert.match(source,/tabular-nums leading-none/)
  assert.doesNotMatch(source,/\[&>span\]:size-\[26px\]/)
})

test('empty days keep whole-card hover, selected and current-date highlights',()=>{
  assert.match(source,/calendar-day relative/)
  assert.match(source,/:data-today="day===today\(\)"/)
  assert.match(source,/:aria-current="day===today\(\)\?'date':undefined"/)
  assert.ok(source.includes('hover:shadow-[inset_0_0_0_1px_var(--line)]'))
  assert.ok(source.includes('data-[selected=true]:shadow-[inset_0_0_0_2px_var(--blue)]'))
  assert.ok(source.includes('data-[today=true]:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--calendar-today)_50%,transparent)]'))
  assert.ok(source.includes('rounded-full bg-(--calendar-today) text-(--surface) font-extrabold'))
})

test('Tailwind generates whole-day highlights without layout-changing borders',async()=>{
  const compiler=await compile('@import "tailwindcss";',{base:fileURLToPath(new URL('..',import.meta.url)),onDependency:()=>{}})
  const css=compiler.build([
    'hover:shadow-[inset_0_0_0_1px_var(--line)]',
    'data-[selected=true]:shadow-[inset_0_0_0_2px_var(--blue)]',
    'data-[today=true]:bg-[color-mix(in_srgb,var(--calendar-today)_8%,var(--surface))]',
  ])
  assert.match(css,/inset 0 0 0 2px var\(--tw-shadow-color, var\(--blue\)\)/)
  assert.match(css,/data-selected/)
  assert.match(css,/data-today/)
  assert.match(css,/color-mix\(in srgb,\s*var\(--calendar-today\) 8%,\s*var\(--surface\)\)/)
})

test('today uses a neutral theme token and a text label, not an event category color',()=>{
  const theme=readFileSync(new URL('../app/assets/ui.css',import.meta.url),'utf8')
  assert.match(theme,/--calendar-today:\s*var\(--ink\)/)
  assert.match(source,/<span v-if="day===today\(\)"[^>]*>HOJE<\/span>/)
})

