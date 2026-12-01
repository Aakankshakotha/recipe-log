import { Layers } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { useNav } from '../nav'
import { coverPhoto, useRecipeStats } from '../lib/derived'
import { DishImage, Empty } from './ui'
import { JournalView } from './JournalView'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

interface Props {
  openId: string | null
  setOpenId: (id: string | null) => void
}

/** Collections: recipes grouped by tag ("weeknight", "baking"…). Tap one to see the recipes in it. */
export function CollectionsView({ openId, setOpenId }: Props) {
  const { data } = useStore()
  const nav = useNav()
  const stats = useRecipeStats()
  const [selected, setSelected] = useState<string | null>(null)

  const groups = useMemo(() => {
    const map = new Map<string, typeof data.recipes>()
    for (const r of data.recipes) for (const tag of r.tags) map.set(tag, [...(map.get(tag) ?? []), r])
    return [...map].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
  }, [data])

  if (selected) {
    return (
      <>
        {!openId && (
          <button className="ghost small back" onClick={() => setSelected(null)}>
            ‹ All collections
          </button>
        )}
        <JournalView title={cap(selected)} tag={selected} openId={openId} setOpenId={setOpenId} />
      </>
    )
  }

  return (
    <section>
      <header className="page-head">
        <h1 className="page-title">Collections</h1>
      </header>
      {groups.length === 0 ? (
        <Empty icon={<Layers size={28} />} title="No collections yet">
          <p className="muted">Add tags like “weeknight” or “baking” when you log or edit a recipe, and they’ll group here.</p>
          <div className="row-actions center">
            <button onClick={nav.logRecipe}>Log a recipe</button>
          </div>
        </Empty>
      ) : (
        <ul className="grid journal-grid">
          {groups.map(([name, recipes]) => {
            const cover = recipes.find((r) => coverPhoto(r, stats.get(r.id))) ?? recipes[0]
            const mostCooked = [...recipes]
              .filter((r) => stats.has(r.id))
              .sort((a, b) => stats.get(b.id)!.timesCooked - stats.get(a.id)!.timesCooked)[0]
            return (
              <li key={name}>
                <button className="card recipe-card journal-card" onClick={() => setSelected(name)}>
                  <div className="journal-photo">
                    <DishImage photoId={coverPhoto(cover, stats.get(cover.id))} name={cover.name} category={cover.category} className="recipe-photo" />
                  </div>
                  <div className="recipe-card-body">
                    <strong className="journal-title">{cap(name)}</strong>
                    <span className="muted small">
                      {recipes.length} recipe{recipes.length === 1 ? '' : 's'}
                    </span>
                    {mostCooked && <span className="muted small">Most cooked: {mostCooked.name}</span>}
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
