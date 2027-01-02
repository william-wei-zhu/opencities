import type { StationBoard } from './station-board.js';
import type { TransitSystem } from './transit.js';
/** Project an explicit Transit Design Kit nameplate onto a horizontal platform board. */
export declare function stationBoardFromTDK(spec: unknown): {
    system: TransitSystem;
    sign: StationBoard;
};
