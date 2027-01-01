import type { SceneId } from '../../domain/content'
import type { GuidePhoto } from '../../domain/guide'

const files = import.meta.glob<string>('../../../photos/*.webp', { eager: true, query: '?url', import: 'default' })
export const urlOf = (id: SceneId | GuidePhoto) => files[`../../../photos/${id}.webp`]!
/** 연결이 느려도 시험을 오래 붙잡지 않는다. */
const WAIT = 8000
/** 시험이 시작된 뒤 사진이 늦게 뜨지 않게 미리 받는다. 못 받으면 화면에서 알린다. */
export function loadPhotos(ids: readonly SceneId[]): Promise<unknown> {
  const all = Promise.all(ids.map((id) => { const image = new Image(); image.src = urlOf(id); return image.decode().catch(() => undefined) }))
  return Promise.race([all, new Promise((done) => window.setTimeout(done, WAIT))])
}
