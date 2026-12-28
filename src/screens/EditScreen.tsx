import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Avatar } from '../components/Avatar.tsx'
import { Choice } from '../components/Choice.tsx'
import { Dialog } from '../components/Dialog.tsx'
import { Icon, IconButton } from '../components/Icon.tsx'
import { ItemThumb } from '../components/ItemThumb.tsx'
import { SaveButton } from '../components/SaveButton.tsx'
import { loadBundle } from '../drawings.ts'
import { findItem, itemsIn } from '../domain/catalogue.ts'
import { applyFilter, filteredColour, isActive, type Filter } from '../domain/filter.ts'
import { colourOf, emptySlot, hiddenSlots, isFull, putOn, recolour, step, takeOff, wornIn } from '../domain/outfit.ts'
import { shuffle } from '../domain/shuffle.ts'
import {
  FAMILIES, OCCASIONS, SEASONS, SLOTS, type AvatarChoice, type Catalogue, type Item, type Slot, type View,
} from '../domain/types.ts'
import { go } from '../route.ts'
import type { Studio } from '../studio.ts'
import { text } from '../text.ts'

const SWIPE = 40

export function EditScreen({ catalogue, studio, avatar }: { catalogue: Catalogue; studio: Studio; avatar: AvatarChoice }) {
  const { outfit, locked } = studio
  const [slot, setSlot] = useState<Slot>('top')
  const [chosen, setChosen] = useState<string>()
  const [view, setView] = useState<View>('front')
  const [filter, setFilter] = useState<Filter>({})
  const [filterOpen, setFilterOpen] = useState(false)
  const swipeStart = useRef<number | undefined>(undefined)

  useEffect(() => {
    // Fetch the rest quietly, so later swaps need no network.
    const timer = setTimeout(() => {
      for (const item of catalogue.items) loadBundle(item.id).catch(() => {})
    }, 800)
    return () => clearTimeout(timer)
  }, [catalogue])

  const all = itemsIn(catalogue, slot)
  const items = applyFilter(all, filter)
  const worn = wornIn(catalogue, outfit, slot)
  // Colours are shown for the piece tapped last, or for the one put on last.
  const active = worn.find((w) => w.item === chosen) ?? worn.at(-1)
  const activeItem = active && findItem(catalogue, active.item)

  const tap = (item: Item) => {
    const current = worn.find((w) => w.item === item.id)
    if (current) {
      // First tap selects the piece for recolouring, the next one takes it off.
      if (active?.item === item.id && slot !== 'hair') studio.wear((o) => takeOff(catalogue, o, item.id))
      setChosen(item.id)
      return
    }
    if (isFull(catalogue, outfit, item)) return studio.setMessage(text.editor.full)
    setChosen(item.id)
    studio.wear((o) => putOn(catalogue, o, item, filteredColour(item, filter)?.id))
  }

  const release = (e: PointerEvent) => {
    const from = swipeStart.current
    swipeStart.current = undefined
    if (from === undefined || Math.abs(e.clientX - from) < SWIPE) return
    setChosen(undefined)
    studio.wear((o) => step(catalogue, o, items, slot, e.clientX < from ? 1 : -1))
  }

  return (
    <main className="screen edit-screen">
      <header className="bar">
        <IconButton name="plus" label={text.editor.newLook} onClick={() => go('start')} />
        <h1 className="visually-hidden">{text.editor.title}</h1>
        <SaveButton studio={studio} />
        <button type="button" className="primary" onClick={() => go('preview')}>
          {text.editor.checkOut}
        </button>
      </header>

      <div
        className="stage swipe"
        title={text.editor.swipeHint}
        onPointerDown={(e) => {
          swipeStart.current = e.clientX
        }}
        onPointerUp={release}
        onPointerCancel={() => {
          swipeStart.current = undefined
        }}
      >
        <Avatar catalogue={catalogue} outfit={outfit} avatar={avatar} view={view} />
      </div>
      <div className="tools">
        <IconButton name="undo" label={text.editor.undo} disabled={!studio.canUndo} onClick={studio.undo} />
        <IconButton name="redo" label={text.editor.redo} disabled={!studio.canRedo} onClick={studio.redo} />
        <IconButton
          name="shuffle"
          label={text.editor.shuffle}
          onClick={() => {
            setChosen(undefined)
            studio.wear((o) => shuffle(catalogue, o, locked))
          }}
        />
        <IconButton name="turn" label={text.editor.turn} onClick={() => setView(view === 'front' ? 'back' : 'front')} />
        <IconButton name="person" label={text.avatar.change} onClick={() => go('avatar')} />
      </div>

      <div className="panel">
        <nav className="slots" aria-label={text.editor.slots}>
          {SLOTS.map((s) => (
            <button
              type="button"
              key={s}
              aria-pressed={s === slot}
              onClick={() => {
                setSlot(s)
                setChosen(undefined)
              }}
            >
              {text.slots[s]}
              {locked.has(s) && (
                <span role="img" aria-label={text.editor.locked(text.slots[s])}>
                  <Icon name="locked" />
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="row">
          <button type="button" aria-label={text.editor.lock(text.slots[slot])} aria-pressed={locked.has(slot)} onClick={() => studio.toggleLock(slot)}>
            <Icon name={locked.has(slot) ? 'locked' : 'unlocked'} />
            {locked.has(slot) ? text.editor.lockedShort : text.editor.lockShort}
          </button>
          <button type="button" aria-pressed={isActive(filter)} aria-haspopup="dialog" onClick={() => setFilterOpen(true)}>
            <Icon name="filter" />
            {isActive(filter) ? text.filter.active : text.filter.open}
          </button>
        </div>

        {hiddenSlots(catalogue, outfit).has(slot) && <p className="hint">{text.editor.hairHidden}</p>}

        {items.length === 0 ? (
          <div className="empty">
            <p>{text.filter.empty}</p>
            <button type="button" onClick={() => setFilter({})}>
              {text.filter.clear}
            </button>
          </div>
        ) : (
          <ul className="items" aria-label={text.editor.items(text.slots[slot])}>
            {slot !== 'hair' && (
              <li>
                <button type="button" className="item" aria-pressed={worn.length === 0} onClick={() => studio.wear((o) => emptySlot(catalogue, o, slot))}>
                  <Icon name="none" />
                  <span>{text.editor.none}</span>
                </button>
              </li>
            )}
            {items.map((item) => {
              const on = worn.find((w) => w.item === item.id)
              return (
                <li key={item.id}>
                  <button type="button" className="item" data-item={item.id} aria-pressed={Boolean(on)} onClick={() => tap(item)}>
                    <ItemThumb item={item} colour={colourOf(item, on?.colour ?? filteredColour(item, filter)?.id)} />
                    <span>{item.name}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {active && activeItem && (
          <Choice
            name="colour"
            className="chips colours"
            legend={text.editor.colours(activeItem.name)}
            value={active.colour}
            onChange={(colour) => studio.wear((o) => recolour(o, active.item, colour))}
            options={activeItem.colours.map((c) => ({ value: c.id, label: c.name, swatch: c.roles.main! }))}
          />
        )}
      </div>

      {filterOpen && <FilterDialog filter={filter} onChange={setFilter} onClose={() => setFilterOpen(false)} />}
    </main>
  )
}

function FilterDialog({ filter, onChange, onClose }: { filter: Filter; onChange: (f: Filter) => void; onClose: () => void }) {
  const row = <K extends keyof Filter>(key: K, legend: string, values: readonly NonNullable<Filter[K]>[], names: Record<NonNullable<Filter[K]>, string>) => (
    <Choice
      name={`filter-${key}`}
      legend={legend}
      value={(filter[key] ?? '') as string}
      onChange={(v) => {
        const { [key]: _, ...rest } = filter
        onChange(v ? { ...rest, [key]: v } : rest)
      }}
      options={[{ value: '', label: text.filter.all }, ...values.map((v) => ({ value: v as string, label: names[v] }))]}
    />
  )
  return (
    <Dialog title={text.filter.open} onClose={onClose}>
      <div className="form">
        {row('family', text.filter.colour, FAMILIES, text.families)}
        {row('season', text.filter.season, SEASONS, text.seasons)}
        {row('occasion', text.filter.occasion, OCCASIONS, text.occasions)}
        <button type="button" className="primary" onClick={onClose}>
          {text.close}
        </button>
        <button type="button" className="quiet" onClick={() => onChange({})} disabled={!isActive(filter)}>
          {text.filter.clear}
        </button>
      </div>
    </Dialog>
  )
}
