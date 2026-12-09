/* Remembers the list scroll position (and how many cards were shown) per history entry, so Back from a
   product page lands on the same spot. Memory only: a full reload starts at the top. */
const mem = new Map()

export const saveScroll = (key, value) => {
  mem.set(key, value)
  if (mem.size > 30) mem.delete(mem.keys().next().value)
}
export const readScroll = (key) => mem.get(key) || null
