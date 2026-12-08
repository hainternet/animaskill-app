// Every brand pack the renderer knows. A brand's `pack` field picks one; unknown packs fall back to Orens.
import orens from './orens/index.jsx';
import pazsport from './pazsport/index.jsx';

export const PACKS = { orens, pazsport };
export const packOf = (id) => PACKS[id] || PACKS.orens;
