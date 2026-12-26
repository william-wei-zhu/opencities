import { BUDAPEST, BUDAPEST_GROUND, budapestGround, clayOver } from "../budapest.mjs";
import { atlasHeights, URBAN_ATLAS } from "../copernicus.mjs";

// Budapest. Castle Hill and Gellért Hill are real, and the world's usual heights put rooftops on the flat streets of Pest.
export default { box: BUDAPEST, ground: budapestGround, groundSource: BUDAPEST_GROUND, clay: clayOver, roofs: atlasHeights("BUDAPEST"), source: URBAN_ATLAS };
