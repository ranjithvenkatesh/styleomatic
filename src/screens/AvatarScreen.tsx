import { useEffect, useState } from 'react'
import { accountsReady } from '../account.ts'
import { AccountDialog } from '../components/AccountDialog.tsx'
import { Avatar } from '../components/Avatar.tsx'
import { Choice } from '../components/Choice.tsx'
import { LanguageChoice } from '../components/LanguageChoice.tsx'
import { LayerDrawing } from '../components/Layers.tsx'
import { useBundles } from '../drawings.ts'
import { layersOf, wornIn } from '../domain/outfit.ts'
import type { AvatarChoice, Catalogue, Outfit } from '../domain/types.ts'
import { go } from '../route.ts'
import { randomAvatar, type Studio } from '../studio.ts'
import { nameOf, text } from '../text.ts'

/** The outfit is left out here: this screen is about the avatar. */
export function AvatarScreen({ catalogue, studio }: { catalogue: Catalogue; studio: Studio }) {
  const [avatar, setAvatar] = useState<AvatarChoice>(() => studio.avatar ?? randomAvatar(catalogue))
  const [signingIn, setSigningIn] = useState(false)
  const [canSignIn, setCanSignIn] = useState(false)
  const first = !studio.avatar
  useEffect(() => {
    if (first) void accountsReady().then(setCanSignIn)
  }, [first])
  const hair = wornIn(catalogue, studio.outfit, 'hair')
  const set = (part: Partial<AvatarChoice>) => setAvatar((a) => ({ ...a, ...part }))

  return (
    <main className="screen avatar-screen">
      <div className="stage">
        <Avatar catalogue={catalogue} outfit={hair} avatar={avatar} />
      </div>
      <div className="panel">
        <h1>{text.avatar.title}</h1>
        <p>{text.avatar.intro}</p>
        {/* Only on the first visit. Later it is in the settings. */}
        {first && <LanguageChoice />}
        <Choice
          name="shape"
          className="cards"
          legend={text.avatar.shape}
          value={avatar.shape}
          onChange={(shape) => set({ shape })}
          options={catalogue.shapes.map((s) => ({
            value: s.id,
            label: nameOf(s),
            content: <Avatar catalogue={catalogue} outfit={hair} avatar={{ ...avatar, shape: s.id }} label="" />,
          }))}
        />
        <Choice
          name="skin"
          legend={text.avatar.skin}
          value={avatar.skin}
          onChange={(skin) => set({ skin })}
          options={catalogue.skins.map((s) => ({ value: s.id, label: nameOf(s), swatch: s.value }))}
        />
        <Choice
          name="face"
          className="cards faces"
          legend={text.avatar.face}
          value={avatar.face}
          onChange={(face) => set({ face })}
          options={catalogue.faces.map((f) => ({
            value: f.id,
            label: nameOf(f),
            content: <Face catalogue={catalogue} outfit={hair} avatar={{ ...avatar, face: f.id }} />,
          }))}
        />
        <button
          type="button"
          className="primary"
          onClick={() => {
            studio.setAvatar(avatar)
            go(first || !studio.hasDraft ? 'start' : 'edit')
          }}
        >
          {text.avatar.done}
        </button>
        {canSignIn && first && !studio.account && (
          <button type="button" className="quiet" onClick={() => setSigningIn(true)}>
            {text.account.have}
          </button>
        )}
        {first && (
          <button type="button" className="quiet" onClick={() => go('settings')}>
            {text.avatar.restore}
          </button>
        )}
      </div>
      {signingIn && <AccountDialog start="signIn" onSignedIn={(session) => void studio.signIn(session)} onClose={() => setSigningIn(false)} />}
    </main>
  )
}

/** Head and face only, on body shape a. */
function Face({ catalogue, outfit, avatar }: { catalogue: Catalogue; outfit: Outfit; avatar: AvatarChoice }) {
  const layers = layersOf(catalogue, outfit, { ...avatar, shape: 'a' }, 'front')
  useBundles(layers.map((l) => l.bundle))
  return (
    <svg viewBox="130 34 140 150" aria-hidden="true">
      {layers.map((l) => (
        <LayerDrawing key={l.drawing + l.bundle} layer={l} />
      ))}
    </svg>
  )
}
