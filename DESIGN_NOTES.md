# DESIGN_NOTES — Sun Infotech 3D store upgrade

## Part 1 (tasks 1 and 2: lighting, materials) — DONE
Changed: Room.jsx, Showroom.jsx, ShowroomFx.jsx, ColorLights.jsx, models/kit.js, models/screens.js. New: StoreGuide.jsx.

- Three layers: warm ambient (ambient + hemisphere), ONE key directional light (only shadow caster), emissive/baked accents (ceiling strips, zone pools, wall washes, neon).
- Real-time lights: before up to 13 (3 base + 4 zone spots + 2 strip points + 4 colour points), after 3. No new lights.
- Removed: MeshReflectorMaterial mirror floor (extra full-scene reflection pass), 4 zone spotlights, 6 point lights, 4 FloorGlows planes.
- Floor: baked AO (soft shadow under each zone unit + darker wall edges) and baked roughness map (polished cross-path, matte elsewhere), shared environment reflections.
- Walls: one shared baked gradient texture (darker at skirting/corners, soft ceiling falloff).
- StoreGuide.jsx: 1 floor decal (brand-green guide strip with chevrons from the entrance to all four zones + coloured zone pools) and 4 additive wall washes. 5 draw calls.
- Screens: MeshPhysicalMaterial with clearcoat 0.7 (off on tier 0), emissive display; laptop/desktop screens show seamless dashboard content that scrolls slowly on the high tier only (off with Reduce motion). Metals take the shared environment map (intensity 0.45 -> 0.7).

### Numbers (static count; runtime FPS and draw-call capture needs a GPU browser, not available in the build sandbox)
- Draw calls from this part: -1 (mirror floor) -4 (glows) +1 (guide) +4 (washes) = 0 net, plus one fewer reflection render pass on high tier.
- Per-frame JS added: one texture-offset loop every 2nd frame, high tier only.
- `npm run build` passes. `npm run predeploy` passes (with the VITE_* env vars set; without them check:env fails as it did before).

### Still to measure
Draw calls (renderer.info.render.calls) and FPS before/after, plus screenshots: run `npm run dev` on the previous and new zip and compare.

### Skipped for performance
None so far.

## Part 2 (tasks 3 and 4: product presentation, zone identity) — DONE
Changed: CarouselItem.jsx, ZoneCarousel.jsx, ZoneSign.jsx, StoreGuide.jsx, Showroom.jsx, roomConfig.js. New: Pedestals.jsx, models/LowModel.jsx, components/Minimap.jsx.

- Pedestals: one instanced dark puck + one instanced additive rim-glow per zone carousel (2 draws per zone, any product count). They follow the gliding products. Glow eases idle -> hover -> focus; dimmed in the store overview. Headphones on hooks get none.
- Turntable: slow spin (about 15 s per turn) only on the focused item and only while the camera is inside its own zone; others settle back to front. No spin with Reduce motion.
- LOD: each product has a detailed and a 2-3 mesh simple model (same shared materials/textures); swapped by visibility at 6 m / 7.2 m with hysteresis, checked every 8th frame; the focused item is always detailed.
- Signage: per-zone accent colour (cyan laptops, pink mobiles, amber accessories, green service), thicker accent bar, accent icon disc with dark icon for contrast, soft additive glow plane behind each board.
- Floor decals: one merged mesh + one atlas texture (1 draw): accent plates with icon and the owner-set zone label, facing the customer walking out from the hub. Hidden zones get none.
- Minimap: small SVG corner overlay (store view only), north up, zone blocks in accent colours, guide cross, player marker updated at about 12 fps without React renders. Decorative (aria-hidden).

### Draw call estimate for part 2 (static, not browser-measured)
+2 per carousel x 3 = +6 (pedestals), +1 (decals), +4 (sign halos), -(about 10 per far product via LOD). Net at store overview: lower than before; close-up near a zone: +11 against the previous build.

## Part 3 (tasks 5, 6, 7: atmosphere, navigation, characters) — DONE
Changed: CameraRig.jsx, Showroom.jsx, characters/Human.jsx, characters/Npcs.jsx, characters/Player.jsx, store/uiStore.js, components/SettingsMenu.jsx. New: Atmosphere.jsx, lib/footsteps.js.

- Atmosphere (high tier, desktop only): 90 additive dust points (1 draw) + one baked additive ceiling glow plane under the light strips (1 draw). No lights. Dust is frozen with Reduce motion. Ambient sound was already OFF by default and not persisted; unchanged.
- Camera blend: every zone enter/leave eases in over 480 ms (smoothstep ramp on the damping), then settles as before. No ramp with Reduce motion.
- Never clipping: the third-person spring arm (walls + furniture) is kept; added a ceiling/floor clamp (0.45 m to ceiling - 0.3 m) and a final safety clamp on every camera goal to the room box (+-6.8 m, 0.3 m to ceiling - 0.25 m) in store and zone views.
- Head bob: optional (Settings > Head bob, default OFF), first-person only, scales with walking speed, disabled (and the switch locked) with Reduce motion.
- Footsteps: optional (Settings > Footstep sound, default OFF), generated with WebAudio (no files), one soft step per ~0.7 m walked (0.95 m running), store view only.
- Characters: slightly broader shoulders, slimmer arms and hips, fuller hair cap, tidier head (same meshes, shared materials, no extra draw calls). New idle variation every 4-9 s (glance, weight shift, hand to chest; skipped with Reduce motion) and a new `wave` pose; the service-desk staff member waves for 2.4 s, then talks, when the customer arrives.

### Draw calls for part 3 (static estimate)
High tier: +2 (dust, ceiling glow). Other tiers and phones: +0. Characters: +0.

## Remaining parts
4: loading screen, quality toggle, final measurements.
