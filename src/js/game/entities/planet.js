import earthUrl from "../../../assets/planets/planet_earth_sprites.png"
import marsUrl from "../../../assets/planets/planet_mars_sprites.png"
import iceUrl from "../../../assets/planets/planet_ice_sprites.png"
import gasUrl from "../../../assets/planets/planet_gas_sprites.png"
import islandUrl from "../../../assets/planets/planet_island_sprites.png"
import { planetData } from "./planetData.js";
export { createPlanet } from "./planetData.js";

export const planetTypes = {
  earth:  { ...planetData.earth, spriteUrl: earthUrl },
  mars:   { ...planetData.mars, spriteUrl: marsUrl },
  ice:    { ...planetData.ice, spriteUrl: iceUrl },
  gas:    { ...planetData.gas, spriteUrl: gasUrl },
  island: { ...planetData.island, spriteUrl: islandUrl },
};
