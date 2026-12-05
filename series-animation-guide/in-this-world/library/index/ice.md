# Pack ice (story 10 "Feeding the Gods", Episode 2)

Files: `sets/mountains.js`, `sets/ice_town.js`, registry `registry/ice.js`. 1 unit = 1 m, everything is closed-form in `t`, no Math.random. People are R6 only (`people/r6.js`, villagers are winter-dressed R6 with coat, beanie, scarf, mittens as child meshes). Screenshots are 900x1200 in `screenshots/ice_*.jpg`. Day stage presets: `DAY.snow` + `GRADE.sunny`; night `NIGHT.moon` + `GRADE.moon`.

| Asset | Function / options | What animates | Screenshot ids |
|---|---|---|---|
| Mountain range | `makeMountainRange({seed,size,res,baseY,peaks:'ring'\|'range'\|'valley'\|[{x,z,R,H}],snowLine,treeLine,lush,waterY,pines,mood})` -> `{group,heightAt,normalAt,localH}`; `lush:true` adds rivers, lake, meadows | static | ice_mountains_day, ice_mountains_night |
| Icy village on the peak | `buildIceVillage({mood:'normal'\|'horror',seed,people})` -> `{group,update,heightAt,anchors,people,crew}`: plateau (r about 49 m, cliff beyond), 2 stepped ice pits (ladder, hoist, sleds), 3 collector benches, 15 painted houses + meeting hall, red-gate shrine over the drop hole at (16,0,-6), prayer flags, snowmen | diggers swing pickaxes, collectors chip and turn balls, droppers walk the chute and drop a ball into the hole, kids and chatters, chimney smoke, banners, flags, bells. Horror: everyone stands still looking up, flags dark and limp, hole glows red | ice_village_hero, _pit, _benches, _shrine, ice_village_horror |
| Bunker hatch | `makeBunkerHatch({open,mood})` -> `{group,parts,set(open),update}`: concrete slab, snow banks, hazard band, steel ring, green hinged lid, red wheel, lamp, steam pipe | steam, lamp; `set(open)` swings lid | ice_bunker_hatch, ice_bunker_open (hero peers down) |
| Machinery hall | `buildMachineryHall({mood,jam,jamAt,seed})` -> `{group,update,anchors,dims}`: 64 x 18 x 10 m hall, conveyor (flat + incline), toothed crusher, heat mat, steam vents, catwalk, caged lamps | belt scrolls, ice balls fall from the ceiling shaft and tumble into the hopper, rollers turn, mat glows, vents steam; `jam:1` wedges the crusher (bar, balls queue, warning lamp). Horror: red alarm light | ice_hall_wide, _crusher, _mat, _jam (R6 hero, pose reach, face scared), _horror |
| Steam sea | `makeSteamSea({y,radius,color,opacity,layers,puffs,holeR,lift,thick})` | drifting cloud sheets and sprite puffs; `lift` clears a hole to see below | ice_steam_sea (R6 hero at the rim from behind, peaks poking through) |
| World below | `makeWorldBelow({seed,mood,baseY,rainbow,rainbowAt})`: lush range at y -900, rivers, lake, pines, cottages, rainbow, low clouds | clouds static | ice_world_below (steam lifted, hero peers down, face smile) |
| Cliff swarm | `makeCreatureSwarm({count,seed,from,to,spread,scale,eye,t0})` | dark many-legged bodies with red eyes crawl up from below the rim | ice_cliff_swarm |

Hero rig used in the registry: `makeR6(R6_PRESETS.hero)` with poses `idle`, `reach`; faces `neutral`, `scared`, `smile`.

Known limits: the world below is a stylised low-poly panorama (cottages are tiny at that distance; rainbow is soft); swarm creatures are blobs with spiky legs, readable as a silhouette only; the horror village shot shows the people small and distant; peaks in the steam sea are low-poly cones; the hall has no ceiling shaft view from inside the crusher.
